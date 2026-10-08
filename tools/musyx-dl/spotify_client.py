import re
import json
import requests
import unicodedata
from typing import Dict, Any, Optional
from logger import log_exception


def clean_text(text: Optional[str]) -> str:
    """Normalizes unicode characters (NFKC) and trims whitespace."""
    return unicodedata.normalize("NFKC", str(text)).strip() if text else ""


def upgrade_cover(url: Optional[str]) -> Optional[str]:
    """Upgrades Spotify CDN thumbnail from 300px (1e02) to 640px HD (b273)."""
    return url.replace("1e02", "b273") if url else None


def extract_cover_art(entity: Dict[str, Any]) -> Optional[str]:
    """Extracts cover art URL across track, album, and playlist entity structures."""
    images = entity.get("visualIdentity", {}).get("image", [])
    if images and isinstance(images, list) and isinstance(images[0], dict) and images[0].get("url"):
        return upgrade_cover(images[0].get("url"))
    sources = entity.get("coverArt", {}).get("sources", [])
    if sources and isinstance(sources, list) and isinstance(sources[0], dict) and sources[0].get("url"):
        return upgrade_cover(sources[0].get("url"))
    raw_images = entity.get("images", [])
    if raw_images and isinstance(raw_images, list) and isinstance(raw_images[0], dict) and raw_images[0].get("url"):
        return upgrade_cover(raw_images[0].get("url"))
    return None


class SpotifyClient:
    """
    Lightweight, keyless Spotify metadata client.
    Extracts complete track, album, and playlist metadata with zero third-party SDK bloat.
    """
    def __init__(self, client_id: Optional[str] = None, client_secret: Optional[str] = None):
        self.session = requests.Session()
        self.session.headers.update({
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        })
        self.api_token = None
        if client_id and client_secret:
            try:
                auth_resp = self.session.post(
                    "https://accounts.spotify.com/api/token",
                    data={"grant_type": "client_credentials"},
                    auth=(client_id.strip(), client_secret.strip()),
                    timeout=5
                )
                if auth_resp.status_code == 200:
                    self.api_token = auth_resp.json().get("access_token")
            except Exception as auth_err:
                log_exception("Spotify API token fetch warning", auth_err)

    @staticmethod
    def parse_url(url: str) -> Dict[str, str]:
        clean_url = url.split("?")[0].strip()
        match = re.search(r"spotify\.com/(track|album|playlist)/([a-zA-Z0-9]+)", clean_url)
        if not match:
            raise ValueError("Invalid Spotify URL. Please paste a valid track, album, or playlist link.")
        return {"type": match.group(1), "id": match.group(2), "url": clean_url}

    def fetch_info(self, url: str) -> Dict[str, Any]:
        parsed = self.parse_url(url)
        item_type = parsed["type"]
        item_id = parsed["id"]

        embed_url = f"https://open.spotify.com/embed/{item_type}/{item_id}"
        resp = self.session.get(embed_url, timeout=10)

        if resp.status_code == 404 or "Page not found" in resp.text:
            raise ValueError(f"Spotify {item_type} not found (404). Please ensure the playlist or track is public.")

        match = re.search(r'<script id="__NEXT_DATA__" type="application/json">([^<]+)</script>', resp.text)
        if match:
            try:
                data = json.loads(match.group(1))
                entity = data.get("props", {}).get("pageProps", {}).get("state", {}).get("data", {}).get("entity", {})
                if entity:
                    if item_type == "track":
                        return self._parse_track(entity, item_id)
                    elif item_type == "album":
                        return self._parse_album(entity)
                    elif item_type == "playlist":
                        return self._parse_playlist(entity)
            except Exception as parse_err:
                log_exception("Spotify embed JSON parse error", parse_err)

        if item_type == "track":
            return self._fetch_oembed_track(url, item_id)

        raise ValueError(f"Unable to extract tracklist from this Spotify {item_type}. Ensure the link is public.")

    def _parse_track(self, entity: Dict[str, Any], track_id: str) -> Dict[str, Any]:
        title = clean_text(entity.get("title") or entity.get("name"))
        artists = clean_text(", ".join([a.get("name") for a in entity.get("artists", []) if a.get("name")]) or "Unknown Artist")
        duration_ms = entity.get("duration", 0)
        cover_art = extract_cover_art(entity)
        release_date = (entity.get("releaseDate") or {}).get("isoString", "")
        release_year = release_date.split("-")[0] if release_date else ""

        track_obj = {
            "id": track_id,
            "title": title,
            "artist": artists,
            "album": clean_text((entity.get("album") or {}).get("name") or "Single"),
            "duration_ms": duration_ms,
            "cover_art": cover_art,
            "release_year": release_year
        }
        return {
            "title": f"{artists} - {title}",
            "type": "track",
            "cover_art": cover_art,
            "tracks": [track_obj]
        }

    def _parse_album(self, entity: Dict[str, Any]) -> Dict[str, Any]:
        album_name = clean_text(entity.get("name") or "Spotify Album")
        cover_art = extract_cover_art(entity)
        release_date = (entity.get("releaseDate") or {}).get("isoString", "")
        release_year = release_date.split("-")[0] if release_date else ""

        tracks = []
        for t in entity.get("trackList", []):
            t_title = clean_text(t.get("title") or t.get("name"))
            t_artists = clean_text(t.get("subtitle") or ", ".join([a.get("name") for a in t.get("artists", []) if a.get("name")]) or "Unknown Artist")
            t_id = t.get("uri", "").split(":")[-1] or str(len(tracks))
            tracks.append({
                "id": t_id,
                "title": t_title,
                "artist": t_artists,
                "album": album_name,
                "duration_ms": t.get("duration", 0),
                "cover_art": cover_art,
                "release_year": release_year
            })

        return {
            "title": album_name,
            "type": "album",
            "cover_art": cover_art,
            "tracks": tracks
        }

    def _parse_playlist(self, entity: Dict[str, Any]) -> Dict[str, Any]:
        playlist_name = clean_text(entity.get("name") or "Spotify Playlist")
        cover_art = extract_cover_art(entity)

        tracks = []
        for t in entity.get("trackList", []):
            t_title = clean_text(t.get("title") or t.get("name"))
            t_artists = clean_text(t.get("subtitle") or ", ".join([a.get("name") for a in t.get("artists", []) if a.get("name")]) or "Unknown Artist")
            t_id = t.get("uri", "").split(":")[-1] or str(len(tracks))
            alb = t.get("album")
            alb_name = clean_text(alb.get("name") if isinstance(alb, dict) else "Single")
            tracks.append({
                "id": t_id,
                "title": t_title,
                "artist": t_artists,
                "album": alb_name,
                "duration_ms": t.get("duration", 0),
                "cover_art": cover_art,
                "release_year": ""
            })

        return {
            "title": playlist_name,
            "type": "playlist",
            "cover_art": cover_art,
            "tracks": tracks
        }

    def _fetch_oembed_track(self, url: str, track_id: str) -> Dict[str, Any]:
        o_resp = self.session.get(f"https://open.spotify.com/oembed?url={url}", timeout=5)
        if o_resp.status_code == 200:
            data = o_resp.json()
            title_text = data.get("title", "")
            cover_art = upgrade_cover(data.get("thumbnail_url"))
            track_name, artist_name = (title_text.rsplit(" by ", 1) if " by " in title_text else (title_text, "Unknown Artist"))

            return {
                "title": f"{artist_name} - {track_name}",
                "type": "track",
                "cover_art": cover_art,
                "tracks": [{
                    "id": track_id,
                    "title": clean_text(track_name),
                    "artist": clean_text(artist_name),
                    "album": "Single",
                    "duration_ms": 0,
                    "cover_art": cover_art,
                    "release_year": ""
                }]
            }
        raise ValueError("Failed to fetch track metadata from Spotify.")

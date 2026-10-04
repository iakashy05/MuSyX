import re
import json
import requests
import unicodedata
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
from concurrent.futures import ThreadPoolExecutor
from typing import List, Dict, Any, Optional
from logger import log_exception

try:
    import spotipy
    from spotipy.oauth2 import SpotifyClientCredentials
    HAS_SPOTIPY = True
except ImportError:
    HAS_SPOTIPY = False


def clean_text(text: Optional[str]) -> str:
    """Normalizes unicode characters (e.g. non-breaking spaces \xa0) and trims whitespace."""
    if not text:
        return ""
    return unicodedata.normalize("NFKC", str(text)).strip()


def create_retry_session(retries=3, backoff_factor=0.5):
    """Creates a requests session with automatic retries on network/DNS errors."""
    session = requests.Session()
    retry = Retry(
        total=retries,
        read=retries,
        connect=retries,
        backoff_factor=backoff_factor,
        status_forcelist=[500, 502, 503, 504],
    )
    adapter = HTTPAdapter(max_retries=retry)
    session.mount('http://', adapter)
    session.mount('https://', adapter)
    return session


class SpotifyClient:
    def __init__(self, client_id: Optional[str] = None, client_secret: Optional[str] = None):
        self.client_id = client_id
        self.client_secret = client_secret
        self.sp = None
        self.session = create_retry_session()
        
        if HAS_SPOTIPY and client_id and client_secret:
            try:
                auth_manager = SpotifyClientCredentials(
                    client_id=client_id,
                    client_secret=client_secret
                )
                self.sp = spotipy.Spotify(auth_manager=auth_manager)
            except Exception as e:
                log_exception("Failed to initialize Spotipy credentials", e)

    @staticmethod
    def parse_url(url: str) -> Dict[str, str]:
        clean_url = url.split("?")[0].strip()
        patterns = {
            "track": r"spotify\.com/track/([a-zA-Z0-9]+)",
            "album": r"spotify\.com/album/([a-zA-Z0-9]+)",
            "playlist": r"spotify\.com/playlist/([a-zA-Z0-9]+)"
        }
        for item_type, pattern in patterns.items():
            match = re.search(pattern, clean_url)
            if match:
                return {"type": item_type, "id": match.group(1), "url": clean_url}
        
        raise ValueError("Invalid Spotify URL. Please paste a valid track, album, or playlist link.")

    def fetch_info(self, url: str) -> Dict[str, Any]:
        parsed = self.parse_url(url)
        item_type = parsed["type"]
        item_id = parsed["id"]

        if self.sp:
            try:
                if item_type == "track":
                    return self._fetch_track_spotipy(item_id)
                elif item_type == "album":
                    return self._fetch_album_spotipy(item_id)
                elif item_type == "playlist":
                    return self._fetch_playlist_spotipy(item_id)
            except Exception as e:
                log_exception(f"Spotipy API error for {url}", e)

        try:
            if item_type == "track":
                return self._fetch_track_web(url, item_id)
            elif item_type == "album":
                return self._fetch_album_web(url, item_id)
            elif item_type == "playlist":
                return self._fetch_playlist_web(url, item_id)
        except requests.exceptions.RequestException as net_err:
            log_exception(f"Network error fetching Spotify metadata for {url}", net_err)
            raise Exception("Unable to connect to Spotify. Please check your internet connection and try again.") from net_err

        raise ValueError(f"Unsupported Spotify link type: {item_type}")

    # Spotipy API Extractors
    def _fetch_track_spotipy(self, track_id: str) -> Dict[str, Any]:
        track = self.sp.track(track_id)
        artists = clean_text(", ".join([a["name"] for a in track["artists"]]))
        cover_art = track["album"]["images"][0]["url"] if track["album"]["images"] else None
        
        item = {
            "id": track["id"],
            "title": clean_text(track["name"]),
            "artist": artists,
            "album": clean_text(track["album"]["name"]),
            "duration_ms": track["duration_ms"],
            "cover_art": cover_art,
            "release_year": track["album"]["release_date"].split("-")[0] if track["album"].get("release_date") else ""
        }
        return {
            "title": f"{artists} - {clean_text(track['name'])}",
            "type": "track",
            "cover_art": cover_art,
            "tracks": [item]
        }

    def _fetch_album_spotipy(self, album_id: str) -> Dict[str, Any]:
        album = self.sp.album(album_id)
        artists = clean_text(", ".join([a["name"] for a in album["artists"]]))
        cover_art = album["images"][0]["url"] if album["images"] else None
        release_year = album["release_date"].split("-")[0] if album.get("release_date") else ""

        tracks = []
        for item in album["tracks"]["items"]:
            track_artists = clean_text(", ".join([a["name"] for a in item["artists"]]))
            tracks.append({
                "id": item["id"],
                "title": clean_text(item["name"]),
                "artist": track_artists,
                "album": clean_text(album["name"]),
                "duration_ms": item["duration_ms"],
                "cover_art": cover_art,
                "release_year": release_year
            })

        return {
            "title": f"{clean_text(album['name'])} - {artists}",
            "type": "album",
            "cover_art": cover_art,
            "tracks": tracks
        }

    def _fetch_playlist_spotipy(self, playlist_id: str) -> Dict[str, Any]:
        playlist = self.sp.playlist(playlist_id)
        cover_art = playlist["images"][0]["url"] if playlist["images"] else None
        
        tracks = []
        results = playlist["tracks"]
        while results:
            for item in results["items"]:
                track = item.get("track")
                if not track or not track.get("id"):
                    continue
                artists = clean_text(", ".join([a["name"] for a in track["artists"]]))
                t_cover = track["album"]["images"][0]["url"] if track["album"]["images"] else cover_art
                tracks.append({
                    "id": track["id"],
                    "title": clean_text(track["name"]),
                    "artist": artists,
                    "album": clean_text(track["album"]["name"]),
                    "duration_ms": track["duration_ms"],
                    "cover_art": t_cover,
                    "release_year": track["album"]["release_date"].split("-")[0] if track["album"].get("release_date") else ""
                })
            if results.get("next"):
                results = self.sp.next(results)
            else:
                break

        return {
            "title": playlist["name"],
            "type": "playlist",
            "cover_art": cover_art,
            "tracks": tracks
        }

    # Web Extractors
    def _fetch_track_web(self, url: str, track_id: str) -> Dict[str, Any]:
        headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"}
        embed_url = f"https://open.spotify.com/embed/track/{track_id}"
        
        track_name = ""
        artist_name = "Unknown Artist"
        album_name = "Single"
        release_year = ""
        duration_ms = 0
        cover_art = None

        # 1. Try Spotify embed page NEXT_DATA JSON extraction (100% accurate)
        try:
            resp = self.session.get(embed_url, headers=headers, timeout=10)
            if resp.status_code == 200:
                json_match = re.search(r'<script id="__NEXT_DATA__" type="application/json">([^<]+)</script>', resp.text)
                if json_match:
                    data = json.loads(json_match.group(1))
                    entity = data.get("props", {}).get("pageProps", {}).get("state", {}).get("data", {}).get("entity", {})
                    if entity:
                        track_name = entity.get("title") or entity.get("name", "")
                        artist_list = [a.get("name") for a in entity.get("artists", []) if a.get("name")]
                        if artist_list:
                            artist_name = ", ".join(artist_list)
                        duration_ms = entity.get("duration", 0)
                        
                        images = entity.get("visualIdentity", {}).get("image", [])
                        if images:
                            cover_art = images[0].get("url")
                        
                        release_date = entity.get("releaseDate", {}).get("isoString", "")
                        if release_date:
                            release_year = release_date.split("-")[0]
        except Exception as embed_err:
            log_exception(f"Embed track parsing warning for {track_id}", embed_err)

        # 2. Fallback to open graph description & oEmbed if embed JSON was empty
        if not track_name or artist_name == "Unknown Artist":
            try:
                page_resp = self.session.get(url, headers=headers, timeout=10)
                if page_resp.status_code == 200:
                    html = page_resp.text
                    desc_match = re.search(r'<meta property="og:description" content="([^"]+)"', html)
                    if desc_match:
                        desc = desc_match.group(1).strip()
                        parts = [p.strip() for p in desc.split("·")]
                        if len(parts) >= 2:
                            if artist_name == "Unknown Artist":
                                artist_name = parts[0]
                            if not track_name:
                                track_name = parts[1]
                            album_name = parts[1]
                            if len(parts) >= 4 and not release_year:
                                release_year = parts[3]
            except Exception as page_err:
                log_exception(f"Page meta parsing notice for track {track_id}", page_err)

        # 3. Fallback to oEmbed if still missing title
        if not track_name:
            try:
                oembed_url = f"https://open.spotify.com/oembed?url={url}"
                o_resp = self.session.get(oembed_url, headers=headers, timeout=10)
                if o_resp.status_code == 200:
                    odata = o_resp.json()
                    title_text = odata.get("title", "")
                    if not cover_art:
                        cover_art = odata.get("thumbnail_url")
                    if " by " in title_text:
                        sp_parts = title_text.rsplit(" by ", 1)
                        track_name = sp_parts[0]
                        if artist_name == "Unknown Artist":
                            artist_name = sp_parts[1]
                    else:
                        track_name = title_text
            except Exception:
                pass

        if not track_name:
            track_name = "Spotify Track"

        track_name = clean_text(track_name)
        artist_name = clean_text(artist_name)
        album_name = clean_text(album_name)

        item = {
            "id": track_id,
            "title": track_name,
            "artist": artist_name,
            "album": album_name,
            "duration_ms": duration_ms,
            "cover_art": cover_art,
            "release_year": release_year
        }
        return {
            "title": f"{artist_name} - {track_name}",
            "type": "track",
            "cover_art": cover_art,
            "tracks": [item]
        }

    def _fetch_album_web(self, url: str, album_id: str) -> Dict[str, Any]:
        return self._scrape_playlist_or_album_web(url, album_id, "album")

    def _fetch_playlist_web(self, url: str, playlist_id: str) -> Dict[str, Any]:
        return self._scrape_playlist_or_album_web(url, playlist_id, "playlist")

    def _scrape_playlist_or_album_web(self, url: str, item_id: str, item_type: str) -> Dict[str, Any]:
        headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"}
        embed_url = f"https://open.spotify.com/embed/{item_type}/{item_id}"
        resp = self.session.get(embed_url, headers=headers, timeout=10)

        if "Page not found" in resp.text or '"status":404' in resp.text:
            raise Exception(
                f"Spotify {item_type} not found (404). If this is your playlist, please make sure it is set to 'Public' in Spotify, or add your Spotify Client ID & Secret in Settings."
            )

        if resp.status_code != 200:
            resp = self.session.get(url, headers=headers, timeout=10)
            if resp.status_code == 404:
                raise Exception(
                    f"Spotify {item_type} not found (404). If this is your playlist, please make sure it is set to 'Public' in Spotify, or add your Spotify Client ID & Secret in Settings."
                )

        title = "Spotify Collection"
        cover_art = None
        tracks = []

        if resp.status_code == 200:
            html = resp.text
            json_match = re.search(r'<script id="__NEXT_DATA__" type="application/json">([^<]+)</script>', html)
            if json_match:
                try:
                    data = json.loads(json_match.group(1))
                    entity = data.get("props", {}).get("pageProps", {}).get("state", {}).get("data", {}).get("entity", {})
                    title = clean_text(entity.get("name", title))
                    cover_art = entity.get("coverArt", {}).get("sources", [{}])[0].get("url")
                    
                    track_items = entity.get("trackList", []) or entity.get("tracks", {}).get("items", [])
                    for t in track_items:
                        tr = t.get("track", t)
                        if not tr:
                            continue
                        t_artists = clean_text(", ".join([a.get("name", "") for a in tr.get("artists", []) if a.get("name")]) if tr.get("artists") else tr.get("subtitle", "Unknown Artist"))
                        t_album = clean_text(title) if item_type == "album" else clean_text(tr.get("album", {}).get("name") or "Single")
                        t_cover = cover_art if item_type == "album" else None
                        tracks.append({
                            "id": tr.get("uri", "").split(":")[-1] or tr.get("id", ""),
                            "title": clean_text(tr.get("title") or tr.get("name")),
                            "artist": t_artists,
                            "album": t_album,
                            "duration_ms": tr.get("duration", 0),
                            "cover_art": t_cover,
                            "release_year": ""
                        })
                except Exception as e:
                    log_exception("Spotify __NEXT_DATA__ parse warning", e)

            if not tracks:
                resource_match = re.search(r'<script id="resource" type="application/json">([^<]+)</script>', html)
                if resource_match:
                    try:
                        rdata = json.loads(resource_match.group(1))
                        title = clean_text(rdata.get("name", title))
                        if rdata.get("images"):
                            cover_art = rdata["images"][0].get("url")
                        tlist = rdata.get("tracks", {}).get("items", [])
                        for item in tlist:
                            t = item.get("track", item)
                            t_artists = clean_text(", ".join([a["name"] for a in t.get("artists", []) if a.get("name")]))
                            t_album = clean_text(title) if item_type == "album" else clean_text(t.get("album", {}).get("name") or "Single")
                            t_cover = cover_art if item_type == "album" else None
                            tracks.append({
                                "id": t.get("id"),
                                "title": clean_text(t.get("name")),
                                "artist": t_artists,
                                "album": t_album,
                                "duration_ms": t.get("duration_ms", 0),
                                "cover_art": t_cover,
                                "release_year": ""
                            })
                    except Exception as e:
                        log_exception("Spotify resource JSON parse warning", e)

        if not tracks:
            raise Exception(f"Unable to extract tracklist from this Spotify {item_type}. Please check that the playlist is Public or add your Spotify Client ID & Secret in Settings.")

        # Enrich individual track cover art in parallel for playlists
        def resolve_track_cover(track):
            tid = track.get("id")
            if not tid:
                return
            try:
                o_url = f"https://open.spotify.com/oembed?url=https://open.spotify.com/track/{tid}"
                r = self.session.get(o_url, timeout=5)
                if r.status_code == 200:
                    t_cover = r.json().get("thumbnail_url")
                    if t_cover:
                        track["cover_art"] = t_cover.replace("1e02", "b273")
            except Exception:
                pass

        if item_type == "playlist":
            try:
                with ThreadPoolExecutor(max_workers=min(len(tracks), 10)) as executor:
                    list(executor.map(resolve_track_cover, tracks))
            except Exception as cover_err:
                log_exception("Batch cover resolution notice for playlist", cover_err)

        return {
            "title": title,
            "type": item_type,
            "cover_art": cover_art,
            "tracks": tracks
        }

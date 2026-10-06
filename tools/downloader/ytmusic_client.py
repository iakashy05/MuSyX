import re
import requests
from typing import List, Dict, Any, Optional
from ytmusicapi import YTMusic
from logger import log_exception


_ytm_instance: Optional[YTMusic] = None

def get_ytm() -> YTMusic:
    global _ytm_instance
    if _ytm_instance is None:
        _ytm_instance = YTMusic()
    return _ytm_instance


def upgrade_thumbnail(url: Optional[str]) -> Optional[str]:
    """Upgrades YouTube Music thumbnail URL to high resolution (544x544)."""
    if not url:
        return None
    if "=w" in url:
        base = url.split("=w")[0]
        return f"{base}=w544-h544-l90-rj"
    return url


def parse_duration_to_ms(duration_str: Optional[str]) -> int:
    """Parses a mm:ss or hh:mm:ss duration string into milliseconds."""
    if not duration_str:
        return 0
    parts = duration_str.strip().split(":")
    try:
        if len(parts) == 2:
            return (int(parts[0]) * 60 + int(parts[1])) * 1000
        elif len(parts) == 3:
            return (int(parts[0]) * 3600 + int(parts[1]) * 60 + int(parts[2])) * 1000
    except (ValueError, TypeError):
        pass
    return 0


def search_songs(query: str, limit: int = 15) -> List[Dict[str, Any]]:
    """
    Searches YouTube Music for songs matching query (OuterTune style).
    Returns list of songs with title, artists, album, duration, video_id, and high-res cover art.
    """
    if not query or not query.strip():
        return []

    try:
        ytm = get_ytm()
        raw_results = ytm.search(query.strip(), filter="songs")[:limit]
    except Exception as e:
        log_exception(f"YouTube Music search error for '{query}'", e)
        return []

    results = []
    for item in raw_results:
        video_id = item.get("videoId")
        if not video_id:
            continue

        title = item.get("title", "Unknown Title")
        artists = ", ".join([a["name"] for a in item.get("artists", []) if a.get("name")]) or "Unknown Artist"
        album_obj = item.get("album")
        album_name = album_obj.get("name") if (isinstance(album_obj, dict) and album_obj.get("name")) else ""
        
        duration_str = item.get("duration", "0:00")
        duration_ms = parse_duration_to_ms(duration_str)

        thumbs = item.get("thumbnails", [])
        cover_url = thumbs[-1]["url"] if thumbs else None
        cover_url = upgrade_thumbnail(cover_url)

        year = item.get("year", "")

        results.append({
            "id": video_id,
            "video_id": video_id,
            "title": title,
            "artist": artists,
            "album": album_name,
            "duration": duration_str,
            "duration_ms": duration_ms,
            "cover_art": cover_url,
            "year": str(year) if year else "",
            "source": "youtube_music"
        })

    return results


def enrich_track_metadata(title: str, artist: str) -> Optional[Dict[str, Any]]:
    """
    Finds verified album name and cover art using YouTube Music,
    falling back to Apple Music/iTunes if needed.
    """
    clean_title = re.sub(r'\(From [^)]+\)', '', title, flags=re.IGNORECASE).strip()
    query = f"{clean_title} {artist}".strip()

    # 1. Try YouTube Music InnerTube
    try:
        ytm = get_ytm()
        res = ytm.search(query, filter="songs")
        if res:
            first = res[0]
            album_obj = first.get("album")
            album_name = album_obj.get("name") if (isinstance(album_obj, dict) and album_obj.get("name")) else ""
            thumbs = first.get("thumbnails", [])
            cover_url = upgrade_thumbnail(thumbs[-1]["url"]) if thumbs else None
            video_id = first.get("videoId")
            
            artists = ", ".join([a["name"] for a in first.get("artists", []) if a.get("name")])

            if album_name:
                return {
                    "album": album_name,
                    "artist": artists or artist,
                    "cover_art": cover_url,
                    "video_id": video_id,
                    "source": "youtube_music"
                }
    except Exception as e:
        log_exception(f"ytmusic enrichment error for '{query}'", e)

    # 2. Fallback to iTunes Search API (no key needed)
    try:
        r = requests.get(
            "https://itunes.apple.com/search",
            params={"term": f"{title} {artist}", "entity": "song", "limit": 1},
            timeout=4
        )
        if r.status_code == 200:
            data = r.json()
            if data.get("results"):
                item = data["results"][0]
                coll = item.get("collectionName")
                art = item.get("artworkUrl100")
                if art:
                    art = art.replace("100x100bb", "600x600bb")
                if coll:
                    return {
                        "album": coll,
                        "artist": item.get("artistName", artist),
                        "cover_art": art,
                        "source": "itunes"
                    }
    except Exception as itunes_err:
        log_exception(f"iTunes enrichment error for '{title}'", itunes_err)

    return None

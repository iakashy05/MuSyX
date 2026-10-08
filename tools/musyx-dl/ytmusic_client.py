import re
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
    return f"{url.split('=w')[0]}=w544-h544-l90-rj" if (url and "=w" in url) else url


def parse_duration_to_ms(duration_str: Optional[str]) -> int:
    """Parses a mm:ss or hh:mm:ss duration string into milliseconds."""
    if not duration_str:
        return 0
    parts = duration_str.strip().split(":")
    try:
        if len(parts) == 2:
            return (int(parts[0]) * 60 + int(parts[1])) * 1000
        if len(parts) == 3:
            return (int(parts[0]) * 3600 + int(parts[1]) * 60 + int(parts[2])) * 1000
    except (ValueError, TypeError):
        pass
    return 0


def clean_search_title(title: str) -> str:
    """Strips noisy boilerplate from track titles for higher search accuracy."""
    cleaned = title
    cleaned = re.sub(r'\(From [^)]+\)', '', cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r'[-–]\s*(\d{4}\s+)?Remaster(ed)?(\s+\d{4})?', '', cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r'\((\d{4}\s+)?Remaster(ed)?(\s+\d{4})?\)', '', cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r'[\(\[]Deluxe(\s+Edition)?[\)\]]', '', cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r'[-–]\s*(Single|EP)$', '', cleaned, flags=re.IGNORECASE)
    return re.sub(r'\s+', ' ', cleaned).strip() or title


def search_songs(query: str, limit: int = 15) -> List[Dict[str, Any]]:
    """Searches YouTube Music for official studio songs matching query (OuterTune style)."""
    if not query or not query.strip():
        return []
    try:
        raw_results = get_ytm().search(query.strip(), filter="songs")[:limit]
    except Exception as e:
        log_exception(f"YouTube Music search error for '{query}'", e)
        return []

    results = []
    for item in raw_results:
        video_id = item.get("videoId")
        if not video_id:
            continue
        duration_str = item.get("duration") or "0:00"
        album_obj = item.get("album")
        thumbs = item.get("thumbnails", [])
        results.append({
            "id": video_id,
            "video_id": video_id,
            "title": item.get("title", "Unknown Title"),
            "artist": ", ".join([a["name"] for a in item.get("artists", []) if a.get("name")]) or "Unknown Artist",
            "album": album_obj.get("name") if (isinstance(album_obj, dict) and album_obj.get("name")) else "",
            "duration": duration_str,
            "duration_ms": parse_duration_to_ms(duration_str),
            "cover_art": upgrade_thumbnail(thumbs[-1]["url"]) if thumbs else None,
            "year": str(item.get("year", "")) if item.get("year") else "",
            "source": "youtube_music"
        })
    return results


def enrich_track_metadata(title: str, artist: str, duration_ms: Optional[int] = None) -> Optional[Dict[str, Any]]:
    """
    Finds verified album name, cover art, and exact videoId using YouTube Music.
    Uses multi-tier duration matching:
      Tier 1: Studio track within ±8s
      Tier 2: Studio track within ±18s
      Tier 3: YouTube video catalog fallback within ±20s (devotionals/long cuts)
    """
    query = f"{clean_search_title(title)} {artist}".strip()
    target_sec = round(duration_ms / 1000) if duration_ms else None

    try:
        ytm = get_ytm()
        song_candidates = ytm.search(query, filter="songs")[:8]
        best_song, min_song_diff = None, 999999

        for cand in song_candidates:
            dur = cand.get("duration_seconds") or (parse_duration_to_ms(cand.get("duration")) // 1000)
            if target_sec and dur:
                diff = abs(dur - target_sec)
                if diff <= 8:
                    best_song, min_song_diff = cand, diff
                    break
                if diff < min_song_diff:
                    min_song_diff, best_song = diff, cand
            elif not best_song:
                best_song = cand

        chosen = best_song if (best_song and (not target_sec or min_song_diff <= 18)) else None

        # Tier 3: If studio track duration gap is large (>18s), search video catalog
        if not chosen and target_sec:
            try:
                for vcand in ytm.search(query, filter="videos")[:12]:
                    vdur = vcand.get("duration_seconds") or (parse_duration_to_ms(vcand.get("duration")) // 1000)
                    if vdur and abs(vdur - target_sec) <= 20:
                        chosen = vcand
                        break
            except Exception:
                pass

        if not chosen:
            chosen = best_song or (song_candidates[0] if song_candidates else None)

        if chosen:
            album_obj = chosen.get("album")
            thumbs = chosen.get("thumbnails", [])
            return {
                "album": album_obj.get("name") if (isinstance(album_obj, dict) and album_obj.get("name")) else "",
                "artist": ", ".join([a["name"] for a in chosen.get("artists", []) if a.get("name")]) or artist,
                "cover_art": upgrade_thumbnail(thumbs[-1]["url"]) if thumbs else None,
                "video_id": chosen.get("videoId"),
                "source": "youtube_music"
            }
    except Exception as e:
        log_exception(f"ytmusic enrichment error for '{query}'", e)
    return None

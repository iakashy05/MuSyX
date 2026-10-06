import os
import re
import shutil
import requests
import yt_dlp
from typing import Dict, Any, Callable, Optional
from mutagen.mp4 import MP4, MP4Cover
from logger import log_exception

import unicodedata

try:
    import static_ffmpeg
    static_ffmpeg.add_paths()
except Exception as e:
    log_exception("static_ffmpeg path load notice", e)


class YtdlQuietLogger:
    def debug(self, msg):
        pass
    def info(self, msg):
        pass
    def warning(self, msg):
        pass
    def error(self, msg):
        log_exception(f"yt-dlp error: {msg}")


def sanitize_filename(name: str, max_len: int = 100) -> str:
    """Sanitizes strings for safe filesystem usage across Windows, macOS, Linux."""
    if not name:
        return "Unknown"
    # Normalize unicode (NFKC normalizes non-breaking spaces \xa0, full-width chars, etc.)
    name = unicodedata.normalize("NFKC", str(name))
    # Replace illegal filesystem characters: \ / * ? : " < > |
    name = re.sub(r'[\\/*?:"<>|]', "", name)
    # Collapse whitespace
    name = re.sub(r'\s+', " ", name)
    # Strip whitespace and trailing periods (illegal in Win32)
    name = name.strip(" .")
    # Windows reserved device names
    reserved = {"CON", "PRN", "AUX", "NUL"} | {f"COM{i}" for i in range(1, 10)} | {f"LPT{i}" for i in range(1, 10)}
    if name.upper() in reserved:
        name = f"{name}_"
    if len(name) > max_len:
        name = name[:max_len].strip(" .")
    return name or "Audio"


class YouTubeDownloader:
    def __init__(self, download_dir: str = "downloads"):
        self.download_dir = download_dir
        os.makedirs(self.download_dir, exist_ok=True)
        try:
            static_ffmpeg.add_paths()
        except Exception:
            pass

    def download_track(
        self,
        track_info: Dict[str, Any],
        progress_callback: Optional[Callable[[Dict[str, Any]], None]] = None,
        folder_name: Optional[str] = None
    ) -> Dict[str, Any]:
        artist = sanitize_filename(track_info.get("artist", "Unknown Artist"), max_len=60)
        title = sanitize_filename(track_info.get("title", "Unknown Title"), max_len=80)
        album = track_info.get("album", "Spotify Download")
        cover_art_url = track_info.get("cover_art")
        track_id = track_info.get("id", "track")

        # Destination directory (Subfolder if playlist folder_name is provided)
        target_dir = self.download_dir
        if folder_name:
            clean_folder = sanitize_filename(folder_name, max_len=60)
            target_dir = os.path.join(self.download_dir, clean_folder)
            os.makedirs(target_dir, exist_ok=True)

        # If direct video_id is present (from YouTube Music search), download directly by URL
        video_id = track_info.get("video_id") or track_info.get("videoId")
        if video_id:
            query = f"https://www.youtube.com/watch?v={video_id}"
        else:
            query = f"ytsearch1:{artist} - {title} audio"

        # If album is missing or generic "Single", attempt YouTube Music enrichment
        if not album or album.strip().lower() in ("single", "spotify download", "unknown album", "unknown"):
            try:
                from ytmusic_client import enrich_track_metadata
                enriched = enrich_track_metadata(title, artist)
                if enriched and enriched.get("album"):
                    album = enriched["album"]
                    if not cover_art_url and enriched.get("cover_art"):
                        cover_art_url = enriched["cover_art"]
            except Exception:
                pass
        
        # User requested filename format: songName - artistsName
        clean_filename = sanitize_filename(f"{title} - {artist}", max_len=120)
        output_template = os.path.join(target_dir, f"{clean_filename}.%(ext)s")
        final_m4a_path = os.path.join(target_dir, f"{clean_filename}.m4a")

        downloaded_filepath = None

        def pp_hook(d):
            nonlocal downloaded_filepath
            if d.get("status") == "finished":
                info_dict = d.get("info_dict", {})
                fp = info_dict.get("filepath") or d.get("filepath")
                if fp:
                    downloaded_filepath = fp

        def hook(d):
            nonlocal downloaded_filepath
            if d.get("filename"):
                downloaded_filepath = d.get("filename")
            if progress_callback and d.get("status") == "downloading":
                total_bytes = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
                downloaded_bytes = d.get("downloaded_bytes") or 0
                percent = (downloaded_bytes / total_bytes * 100) if total_bytes > 0 else 0
                speed = d.get("speed") or 0
                eta = d.get("eta") or 0
                
                progress_callback({
                    "track_id": track_id,
                    "status": "downloading",
                    "percentage": round(percent, 1),
                    "speed": speed,
                    "eta": eta
                })
            elif progress_callback and d.get("status") == "finished":
                progress_callback({
                    "track_id": track_id,
                    "status": "converting",
                    "percentage": 95.0,
                    "speed": 0,
                    "eta": 0
                })

        ffmpeg_bin = shutil.which("ffmpeg")
        ydl_opts = {
            "format": "bestaudio/best",
            "outtmpl": output_template,
            "postprocessors": [{
                "key": "FFmpegExtractAudio",
                "preferredcodec": "m4a",
                "preferredquality": "0",
            }],
            "postprocessor_hooks": [pp_hook],
            "js_runtimes": {"node": {}},
            "extractor_args": {
                "youtube": {
                    "player_client": ["web", "mweb", "ios", "android"],
                    "player_skip": ["webpage", "configs"]
                }
            },
            "progress_hooks": [hook],
            "quiet": True,
            "no_warnings": True,
            "noprogress": True,
            "logger": YtdlQuietLogger(),
            "windowsfilenames": True,
            "nocheckcertificate": True,
        }
        if ffmpeg_bin:
            ydl_opts["ffmpeg_location"] = os.path.dirname(ffmpeg_bin)

        if progress_callback:
            progress_callback({
                "track_id": track_id,
                "status": "searching",
                "percentage": 5.0,
                "speed": 0,
                "eta": 0
            })

        try:
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                extract_res = ydl.extract_info(query, download=True)
                if not downloaded_filepath and extract_res:
                    entry = extract_res.get("entries", [extract_res])[0] if isinstance(extract_res, dict) else extract_res
                    if isinstance(entry, dict) and entry.get("requested_downloads"):
                        downloaded_filepath = entry["requested_downloads"][0].get("filepath")
        except Exception as dl_err:
            log_exception(f"yt-dlp download failed for {title} - {artist}", dl_err)
            raise dl_err

        # Resolve the actual on-disk file
        actual_path = downloaded_filepath if (downloaded_filepath and os.path.exists(downloaded_filepath)) else None

        if not actual_path:
            if os.path.exists(final_m4a_path):
                actual_path = final_m4a_path
            else:
                for ext in [".m4a", ".mp4", ".webm", ".opus", ".mp3"]:
                    check_p = os.path.join(target_dir, f"{clean_filename}{ext}")
                    if os.path.exists(check_p):
                        actual_path = check_p
                        break

        # Fallback: scan target_dir for matching file
        if not actual_path and os.path.exists(target_dir):
            for fname in os.listdir(target_dir):
                if fname.lower().endswith((".m4a", ".mp4", ".webm", ".opus", ".mp3")):
                    if clean_filename.lower() in fname.lower() or title.lower() in fname.lower():
                        actual_path = os.path.join(target_dir, fname)
                        break

        if actual_path and os.path.exists(actual_path):
            if actual_path.endswith((".m4a", ".mp4")):
                self._embed_m4a_metadata(actual_path, title, artist, album, cover_art_url, track_id)

            if progress_callback:
                progress_callback({
                    "track_id": track_id,
                    "status": "completed",
                    "percentage": 100.0,
                    "file_path": actual_path,
                    "file_name": os.path.basename(actual_path)
                })

            return {
                "success": True,
                "file_path": actual_path,
                "file_name": os.path.basename(actual_path)
            }
        else:
            err_msg = f"Downloaded file missing for {title} - {artist}"
            log_exception(err_msg)
            raise Exception(err_msg)

    def _embed_m4a_metadata(
        self,
        file_path: str,
        title: str,
        artist: str,
        album: str,
        cover_art_url: Optional[str] = None,
        track_id: Optional[str] = None
    ):
        try:
            audio = MP4(file_path)
            audio["\xa9nam"] = title
            audio["\xa9ART"] = artist
            # Use specific album name, or track title if generic/single, so mobile players don't merge them into one album art cache
            effective_album = album if (album and album.strip() and album.strip().lower() not in ("single", "spotify download", "unknown album", "unknown")) else title
            audio["\xa9alb"] = effective_album
            audio["aART"] = artist

            # Resolve individual high-res track cover art from Spotify
            resolved_cover_url = None
            if track_id:
                try:
                    o_url = f"https://open.spotify.com/oembed?url=https://open.spotify.com/track/{track_id}"
                    o_resp = requests.get(o_url, timeout=5)
                    if o_resp.status_code == 200:
                        thumb = o_resp.json().get("thumbnail_url")
                        if thumb:
                            resolved_cover_url = thumb.replace("1e02", "b273")
                except Exception as thumb_err:
                    log_exception(f"oEmbed thumbnail fetch notice for {track_id}", thumb_err)

            if not resolved_cover_url and cover_art_url:
                resolved_cover_url = cover_art_url.replace("1e02", "b273")

            if resolved_cover_url:
                try:
                    img_resp = requests.get(resolved_cover_url, timeout=10)
                    if img_resp.status_code == 200:
                        img_data = img_resp.content
                        image_fmt = MP4Cover.FORMAT_JPEG
                        if resolved_cover_url.lower().endswith(".png"):
                            image_fmt = MP4Cover.FORMAT_PNG
                        audio["covr"] = [MP4Cover(img_data, imageformat=image_fmt)]
                except Exception as img_err:
                    log_exception(f"Cover image fetch failed for {title}", img_err)

            audio.save()
        except Exception as e:
            log_exception(f"Metadata embedding error for {file_path}", e)

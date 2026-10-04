import os
import sys
import asyncio
import json
from typing import List, Dict, Any, Optional

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect, BackgroundTasks, Request, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, HTMLResponse
from pydantic import BaseModel

from spotify_client import SpotifyClient
from downloader import YouTubeDownloader
from logger import log_exception

app = FastAPI(
    title="Spotify Music Downloader API",
    description="Python backend to parse Spotify links and download audio tracks via YouTube",
    version="1.0.0"
)

# Global Exception Handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    log_exception(f"Unhandled Exception on {request.method} {request.url.path}", exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Details logged."}
    )

# Enable CORS for mobile app and API clients
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(BASE_DIR)))

def get_desktop_dir() -> str:
    """Finds the user's Desktop directory across Windows (including OneDrive), macOS, Linux."""
    if os.name == "nt":
        try:
            import winreg
            key = winreg.OpenKey(
                winreg.HKEY_CURRENT_USER,
                r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders"
            )
            val, _ = winreg.QueryValueEx(key, "Desktop")
            winreg.CloseKey(key)
            desktop_path = os.path.expandvars(val)
            if os.path.exists(desktop_path):
                return desktop_path
        except Exception:
            pass

    home = os.path.expanduser("~")
    for candidate in [
        os.path.join(home, "OneDrive", "Desktop"),
        os.path.join(home, "Desktop")
    ]:
        if os.path.exists(candidate):
            return candidate

    return os.path.join(home, "Desktop")


DESKTOP_DIR = get_desktop_dir()
DEFAULT_MUSIC_DIR = os.path.join(DESKTOP_DIR, "Music")
os.makedirs(DEFAULT_MUSIC_DIR, exist_ok=True)

DOWNLOADS_DIR = DEFAULT_MUSIC_DIR


# Connection Manager for WebSockets
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in list(self.active_connections):
            try:
                await connection.send_json(message)
            except Exception as e:
                log_exception("WebSocket broadcast notice", e)

manager = ConnectionManager()
downloader = YouTubeDownloader(download_dir=DOWNLOADS_DIR)

class ParseRequest(BaseModel):
    url: str
    client_id: Optional[str] = None
    client_secret: Optional[str] = None

class DownloadRequest(BaseModel):
    tracks: List[Dict[str, Any]]
    collection_name: Optional[str] = None
    download_dir: Optional[str] = None

class SetDirRequest(BaseModel):
    directory: str


TEMPLATES_DIR = os.path.join(BASE_DIR, "templates")

@app.get("/", response_class=HTMLResponse)
def get_dashboard():
    index_path = os.path.join(TEMPLATES_DIR, "index.html")
    if os.path.exists(index_path):
        with open(index_path, "r", encoding="utf-8") as f:
            return HTMLResponse(content=f.read())
    return HTMLResponse("<h1>Music Downloader API is running</h1>")


@app.get("/api/health")
def health_check():
    return {
        "status": "online",
        "service": "spotify-music-downloader",
        "version": "1.0.0",
        "downloads_dir": DOWNLOADS_DIR,
        "desktop_dir": DESKTOP_DIR,
        "desktop_music_dir": DEFAULT_MUSIC_DIR
    }


@app.post("/api/set-download-dir")
def set_download_dir(req: SetDirRequest):
    global DOWNLOADS_DIR, downloader
    new_dir = os.path.abspath(req.directory.strip())
    os.makedirs(new_dir, exist_ok=True)
    DOWNLOADS_DIR = new_dir
    downloader = YouTubeDownloader(download_dir=DOWNLOADS_DIR)
    return {
        "success": True,
        "downloads_dir": DOWNLOADS_DIR,
        "desktop_dir": DESKTOP_DIR
    }


@app.post("/api/open-folder")
def open_folder(req: Optional[Dict[str, str]] = None):
    target = (req.get("path") if req else None) or DOWNLOADS_DIR
    if not os.path.exists(target):
        os.makedirs(target, exist_ok=True)
    if os.name == "nt":
        os.startfile(target)
    return {"success": True, "path": target}


@app.post("/api/reveal-file")
def reveal_file(req: Dict[str, Any]):
    filename = req.get("filename")
    folder = req.get("folder", "")
    target_dir = os.path.join(DOWNLOADS_DIR, folder) if folder else DOWNLOADS_DIR
    file_path = os.path.join(target_dir, filename)
    if os.path.exists(file_path):
        if os.name == "nt":
            import subprocess
            subprocess.Popen(["explorer.exe", f"/select,{os.path.abspath(file_path)}"])
        return {"success": True}
    raise HTTPException(status_code=404, detail="File not found on disk")


@app.post("/api/parse")
def parse_spotify_url(req: ParseRequest):
    try:
        sp_client = SpotifyClient(client_id=req.client_id, client_secret=req.client_secret)
        data = sp_client.fetch_info(req.url)
        return {"success": True, "data": data}
    except Exception as e:
        err_msg = str(e)
        if "NameResolutionError" in err_msg or "HTTPSConnectionPool" in err_msg or "getaddrinfo failed" in err_msg:
            err_msg = "Network connection issue: Could not reach open.spotify.com. Please check your internet connection and try again."
        log_exception(f"Spotify URL parse error for {req.url}", e)
        raise HTTPException(status_code=400, detail=err_msg)


@app.get("/api/search")
async def search_tracks(q: str):
    """Searches YouTube Music for tracks with full metadata and cover art."""
    if not q or not q.strip():
        return {"success": True, "results": []}
    from ytmusic_client import search_songs
    loop = asyncio.get_running_loop()
    try:
        results = await loop.run_in_executor(None, search_songs, q.strip())
        return {"success": True, "results": results}
    except Exception as e:
        log_exception(f"Search endpoint error for '{q}'", e)
        raise HTTPException(status_code=500, detail=str(e))


async def process_download_queue(tracks: List[Dict[str, Any]], folder_name: Optional[str] = None, custom_dir: Optional[str] = None):
    target_downloader = YouTubeDownloader(download_dir=custom_dir) if custom_dir else downloader
    loop = asyncio.get_running_loop()

    for index, track in enumerate(tracks):
        track_id = track.get("id", str(index))
        
        def progress_callback(data: Dict[str, Any]):
            asyncio.run_coroutine_threadsafe(manager.broadcast(data), loop)

        try:
            res = await loop.run_in_executor(None, target_downloader.download_track, track, progress_callback, folder_name)
        except Exception as e:
            log_exception(f"Download processing error for track_id {track_id}", e)
            await manager.broadcast({
                "track_id": track_id,
                "status": "error",
                "error": str(e)
            })


@app.post("/api/download")
async def start_download(req: DownloadRequest, background_tasks: BackgroundTasks):
    if not req.tracks:
        raise HTTPException(status_code=400, detail="No tracks provided for download.")

    target_dir = req.download_dir if req.download_dir and os.path.exists(req.download_dir) else DOWNLOADS_DIR
    background_tasks.add_task(process_download_queue, req.tracks, req.collection_name, target_dir)
    
    return {"success": True, "message": f"Queued {len(req.tracks)} tracks for download."}


@app.get("/api/files")
def list_downloaded_files():
    """Returns audio files grouped by folder and flat list."""
    flat_files = []
    folders = {}

    if os.path.exists(DOWNLOADS_DIR):
        for root, dirs, filenames in os.walk(DOWNLOADS_DIR):
            rel_folder = os.path.relpath(root, DOWNLOADS_DIR)
            folder_name = "" if rel_folder == "." else rel_folder

            for fname in filenames:
                if fname.lower().endswith((".m4a", ".mp3", ".webm")):
                    fpath = os.path.join(root, fname)
                    stat = os.stat(fpath)

                    file_item = {
                        "name": fname,
                        "folder": folder_name,
                        "size": stat.st_size,
                        "created_at": stat.st_mtime,
                        "download_url": f"/api/files/download/{fname}?folder={folder_name}" if folder_name else f"/api/files/download/{fname}"
                    }

                    flat_files.append(file_item)

                    if folder_name:
                        if folder_name not in folders:
                            folders[folder_name] = []
                        folders[folder_name].append(file_item)

    flat_files.sort(key=lambda x: x["created_at"], reverse=True)
    return {
        "success": True,
        "files": flat_files,
        "folders": [
            {
                "name": f_name,
                "count": len(f_items)
            }
            for f_name, f_items in folders.items()
        ]
    }


@app.get("/api/files/download/{filename}")
def download_file(filename: str, folder: Optional[str] = Query(None)):
    target_dir = os.path.join(DOWNLOADS_DIR, folder) if folder else DOWNLOADS_DIR
    file_path = os.path.join(target_dir, filename)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(file_path, filename=filename, media_type="audio/mp4")


@app.delete("/api/files/delete/{filename}")
def delete_file(filename: str, folder: Optional[str] = Query(None)):
    target_dir = os.path.join(DOWNLOADS_DIR, folder) if folder else DOWNLOADS_DIR
    file_path = os.path.join(target_dir, filename)
    if os.path.exists(file_path):
        os.remove(file_path)
        # Remove empty folder if empty
        if folder and os.path.exists(target_dir) and not os.listdir(target_dir):
            os.rmdir(target_dir)
        return {"success": True, "message": f"Deleted {filename}"}
    raise HTTPException(status_code=404, detail="File not found")


@app.websocket("/ws/progress")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)


if __name__ == "__main__":
    import uvicorn
    if hasattr(sys.stdout, "reconfigure"):
        try:
            sys.stdout.reconfigure(encoding="utf-8")
        except Exception:
            pass
    print("\n  \033[36m➜\033[0m  \033[1mDownloader API:\033[0m  \033[36mhttp://127.0.0.1:8000/\033[0m\n", flush=True)
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True, app_dir=BASE_DIR, log_level="warning")

import os
import logging
from logging.handlers import RotatingFileHandler

PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGS_DIR = os.path.join(PROJECT_DIR, "logs")
os.makedirs(LOGS_DIR, exist_ok=True)

ERROR_LOG_PATH = os.path.join(LOGS_DIR, "error.log")

# Configure logger
logger = logging.getLogger("spotify_downloader")
logger.setLevel(logging.WARNING)

# File handler for error logs (1MB max size, keeping 5 backup files)
file_handler = RotatingFileHandler(ERROR_LOG_PATH, maxBytes=1_000_000, backupCount=5, encoding="utf-8")
file_handler.setLevel(logging.WARNING)

formatter = logging.Formatter("[%(asctime)s] [%(levelname)s] %(name)s: %(message)s", datefmt="%Y-%m-%d %H:%M:%S")
file_handler.setFormatter(formatter)

if not logger.handlers:
    logger.addHandler(file_handler)

def log_exception(msg: str, exc: Exception = None):
    """Logs warning or error exception with full traceback to logs/error.log."""
    if exc:
        logger.error(f"{msg}: {exc}", exc_info=True)
    else:
        logger.error(msg)

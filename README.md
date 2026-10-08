# MuSyX

<p align="center">
  <strong>A minimal, offline-first native Android music player crafted with React Native & shadcn-inspired dark aesthetics.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Android-3DDC84?style=flat-square&logo=android&logoColor=white" alt="Platform" />
  <img src="https://img.shields.io/badge/React%20Native-0.86-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React Native" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Design-Electric%20Blue-3B82F6?style=flat-square" alt="Theme" />
  <img src="https://img.shields.io/badge/License-MIT-gray?style=flat-square" alt="License" />
</p>

---

## ✨ Features

- **⚡ Instant Local Indexing** — Scans and catalogs on-device audio files (`.m4a`, `.mp3`, `.flac`, `.wav`) with automated ringtone & notification filtering ($< 15\text{s}$).
- **🎨 Midnight Blue & Dark shadcn UI** — Refined dark surfaces, vibrant electric blue accents, crisp contrast ratios, and `lucide-react-native` icons.
- **🎵 Real-time Audio Playback** — Gapless queue management, smart seek scrubbing, auto-advancing, shuffle, and repeat modes (`all` / `one` / `off`).
- **🎛️ Docked Mini-Player** — Bottom-docked player bar with live progress indicator, track info, and responsive controls.
- **💿 Full-Screen Player Modal** — Vinyl artwork visualizer, precision duration seeker, queue position counter, and playback toggles.
- **🔍 Fast Search & Multi-Sort** — Instant query filtering across titles and artists with ascending/descending sorting by title, artist, duration, or date added.
- **🔌 Decoupled Audio Driver** — Modular playback engine abstraction allowing seamless switching between Expo audio and bare `react-native-track-player`.

---

## 📁 Project Structure

```text
MusicPlayer/
├── app/                               # 📱 React Native / Expo Mobile App (Node environment)
│   ├── src/
│   │   ├── components/                # Modular UI & Domain components
│   │   │   ├── ui/                    # Base primitives (Button, Card, Badge, Slider)
│   │   │   ├── library/               # TrackListItem, SearchBar, SortBar, EmptyState
│   │   │   └── player/                # Docked MiniPlayer
│   │   ├── contexts/                  # PlayerContext & global playback state
│   │   ├── hooks/                     # Custom hooks (useAudioLibrary, usePlayer)
│   │   ├── screens/                   # LibraryScreen, PlayerModal
│   │   ├── services/                  # Media library scanner & audio driver
│   │   ├── theme/                     # Theme tokens & electric blue palette
│   │   ├── types/                     # TypeScript data contracts & models
│   │   └── utils/                     # Time formatters & filename parsers
│   ├── App.tsx                        # Root app component
│   ├── app.json                       # Native permissions & configuration
│   ├── package.json                   # Mobile dependencies
│   ├── tsconfig.json                  # Path aliases configured (@/* -> src/*)
│   └── node_modules/                  # The ONLY node_modules in workspace
│
├── tools/
│   └── musyx-dl/                      # 🐍 Python FastAPI Backend (Python environment only)
│       ├── templates/                 # Web UI template (index.html)
│       ├── downloader.py              # yt-dlp & metadata engine
│       ├── spotify_client.py          # Spotify playlist parser
│       ├── ytmusic_client.py          # YouTube Music client
│       ├── logger.py                  # Structured logging
│       ├── main.py                    # FastAPI server entry point
│       └── requirements.txt           # Python dependencies ONLY (no package.json)
│
├── downloads/                         # 🎵 Offline audio directory (.gitkeep tracked)
├── .gitignore                         # Strict environment boundaries for Node & Python
├── package.json                       # Root script orchestrator
└── README.md                          # Documentation
```

---

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Expo Go](https://expo.dev/go) on your Android device (or an Android emulator)
- [Python](https://python.org/) (3.10+) for the offline downloader tool (optional)

### Mobile App Installation & Run

```bash
# Clone the repository
git clone https://github.com/iakashy05/MuSyX.git
cd MuSyX

# Install mobile dependencies
cd app && npm install && cd ..

# Start Metro bundler from root
npm start
```

1. Open **Expo Go** on your Android phone.
2. Scan the terminal QR code to load the app.
3. Grant audio storage permissions to index and play your offline songs.

---

## 🛠️ Tech Stack

- **Framework:** React Native + Expo SDK 57
- **Language:** TypeScript
- **Icons:** [lucide-react-native](https://lucide.dev)
- **Controls:** `@react-native-community/slider`
- **Audio Engine:** `expo-audio` (abstracted for plug-and-play driver swapping)
- **Storage Scanner:** `expo-media-library`

---

## 📄 License

MIT © [iakashy05](https://github.com/iakashy05)

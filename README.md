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
├── apps/
│   └── mobile/                # React Native / Expo Mobile App
│       ├── src/
│       │   ├── components/    # MiniPlayer, TrackListItem, Search, Sort, UI primitives
│       │   ├── features/      # PlayerContext, Audio Library state hooks
│       │   ├── screens/       # LibraryScreen, PlayerModal
│       │   ├── services/      # Local media scanner & decoupled audio driver
│       │   ├── theme/         # Midnight Blue theme colors & typography
│       │   ├── types/         # Track & playback data contracts
│       │   └── utils/         # Time formatters & filename parsers
│       └── app.json           # Native Android permissions & bundle configuration
│
└── tools/
    └── downloader/            # Offline music downloader backend & web UI
```

---

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Expo Go](https://expo.dev/go) on your Android device (or an Android emulator)

### Installation

```bash
# Clone the repository
git clone https://github.com/iakashy05/MuSyX.git
cd MuSyX

# Install dependencies
npm install
cd apps/mobile && npm install && cd ../..
```

### Running the App

```bash
# Start Metro bundler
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

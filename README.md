# MuSyX

MuSyX is an offline Android music player built with React Native, Expo, and native Kotlin. My Music keeps the existing dark layout and electric-blue controls. The player indexes the device music library and works with local files.

## Run the Android app

Install the Android SDK, JDK 17, and the Node version required by this project's Expo installation. Connect an Android phone with USB debugging enabled or start an emulator.

```powershell
npm --prefix app ci
npm run android
```

The app needs a native Android build for Media3 playback and the library and artwork modules. Grant Music and Audio access on first use.

## Source layout

The app shell and navigation are in app/src/shell. The library, playback, collections, settings, and Downloads screens live in separate folders under app/src/features. Shared controls and theme are in app/src/shared. The native playback package keeps Media3 ownership in PlaybackService and delegates snapshots and persisted state to PlaybackProtocol and PlaybackStateStore.

## Implementation

| Component | Responsibility |
| --- | --- |
| `PlaybackService.kt` | Owns the single ExoPlayer, MediaSession, queue, audio focus, headphone disconnect handling, notification metadata, persisted session, recent history, and sleep timer. Android forwards lock-screen, notification, and Bluetooth media commands to this session. |
| `PlaybackModule.kt` and `nativePlaybackService.ts` | Connect React Native to the Media3 controller. App-only commands edit the queue and request snapshots. System controllers use the standard media commands. |
| `PlayerContext.tsx` | Serializes app commands, migrates old session and history data, reconnects when the app returns to the foreground, and exposes live state to the app. The mini-player and Now Playing subscribe separately to progress. |
| `QueueOrder.kt` and `QueuePanel.tsx` | Use unique IDs for queue occurrences, maintain the playback order, and let users jump, append, Play Next, drag, remove, and clear upcoming songs. |
| `ArtworkModule.kt` and `useAudioLibrary.ts` | Read the audio index from all mounted MediaStore volumes, normalize track durations and metadata, and maintain an atomic cache of the index. The library refreshes after a permission check and saves sorting, folder exclusions and MuSyX-specific metadata edits. |
| `ArtworkCache.kt` | Generates up to 512-pixel thumbnails on demand, keys them by URI and file modification time, and prunes the thumbnail cache to 32 MiB. |

### Playback behavior

- Tap a track to begin playing its displayed collection. Play All follows that view's order. Shuffle starts a randomized pass and follows the same order in the queue view. Play Next inserts immediately after the current song, including in shuffle mode.
- The playback-mode button cycles through Loop, Repeat One, and Shuffle. Loop repeats the queue. Repeat One repeats the current song automatically and still lets you skip manually. Shuffle keeps queue entries distinct, favours mixing artists and spreading duplicate songs, and reshuffles upcoming songs on the next pass. Previous restarts a song once it has played for about three seconds.
- Leaving the app releases the UI controller. The native foreground media service can continue an active session. Playback metadata and track controls come from the same service that plays the audio, including while the screen is locked.
- A cold app launch restores the queue paused. The service stores the playback cursor separately from the queue order. It checkpoints after changes and at intervals while audio plays. Reset Playback State stops audio and clears the queue. Recent history and artwork have separate settings.
- The library refresh can reconnect saved queue entries to refreshed MediaStore records. If a source cannot be read during playback, the service reports the error and tries the next available queued entry.
- Settings offers a sleep timer with 15-, 30-, 45-, and 60-minute presets. Swipe down on Now Playing to close it.
- MuSyX playlists support renaming and reordering. Device folders are available in the same list. Track details supports title, artist, and album overrides within MuSyX. These edits are stored in app data.

### Validation

```powershell
node app/node_modules/typescript/bin/tsc --noEmit --project app/tsconfig.json
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test app/tests/collections.test.mjs
Set-Location app/android
.\gradlew.bat :app:testDebugUnitTest :app:assembleDebug
```

| Device check | Expected behavior |
| --- | --- |
| Play a three-track queue in airplane mode, lock the screen, and use the notification and Bluetooth earbuds | Play/pause and track skip affect the same queue. Track metadata follows transitions. |
| Swipe away MuSyX while playing, then pause via the notification and tap Clear | Playback continues when the app closes. Clear removes the paused media controls and keeps the saved queue and position. |
| Force-stop during a track, then manually reopen | The saved queue opens paused near the last checkpoint. Reset clears playback and the media controls. |
| Add two occurrences of the same track, enable shuffle, then insert and move items | Queue edits target the selected occurrence and the displayed order matches playback. |
| Disconnect earbuds or play audio in another app | Android audio routing and focus determine whether MuSyX pauses or yields to the interruption. |
| Return to the app after adding music, removing an SD card, or changing Music and Audio permission | The app handles unavailable media and refreshes the library when access returns. |
| Open a device folder and a MuSyX playlist | Each opens its own song list and playback controls. |

Native playlist transitions are used for compatible files. Crossfade and writing embedded tags back into audio files are still open. Device testing is needed for playback transitions, Bluetooth, lock-screen controls, and memory behavior.

## Companion tool

`tools/musyx-dl` is a separate Python/FastAPI utility. Run it with `npm run musyx-dl` after installing its Python requirements. The Android Downloads tab is reserved for future integration.

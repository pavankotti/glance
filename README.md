# Glance

A minimal floating desktop teleprompter for **Ubuntu 24.04 LTS+**, built with Electron, React, TypeScript, Tailwind CSS, and Framer Motion.

Glance floats right beneath your laptop webcam so you can read scripts while keeping eye contact with the camera. It scrolls one continuous track across three fixed regions—**Left Buffer | Main Reading Region | Right Buffer**—and paces smoothly around punctuation.

## Features

- **Region-aligned continuous marquee:** The first character starts directly at the left edge of the Main Reading Region (leaving the left buffer empty until playback starts). Single GPU-composited `translate3d` track with CSS alpha masking, seamless looping, and zero restarts on speed changes.
- **Natural Speaking Engine:** Decoupled script parser and pause controller (`src/services/naturalSpeaking/`) that slows down smoothly before commas, semicolons/colons, full stops, and paragraph breaks, with **Relaxed**, **Conversational**, and **Energetic** customizable profiles. Includes a stubbed `VoiceActivityProvider` interface for future local speech detection (no microphone access in v1.0.0).
- **Minimal floating overlay:** Drag to reposition, resize freely, adjust buffer widths/opacity/typography independently, click-through mode, always-on-top pinning, and hideable hover controls (`Ctrl + H`).
- **Local Control Dashboard:** Multi-script library with debounced local autosave, `.txt`/`.md` import & export, live synchronized preview, appearance settings, runtime Wayland/XWayland capability matrix, and configurable shortcuts.
- **Secure Electron setup:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, strict `contextBridge` IPC, and runtime payload validation.

## Install on Ubuntu 24.04+

### One-line install (recommended)

```bash
curl -fsSL https://raw.githubusercontent.com/pavankotti/glance/main/install.sh | bash
```

Downloads the latest `.deb` from GitHub Releases, installs it with `apt`, and sets `root:root` + `4755` on `/opt/Glance/chrome-sandbox` so normal users don't hit Ubuntu 24.04's AppArmor user-namespace error.

### Manual `.deb` install

Download `glance-teleprompter_1.0.0_amd64.deb` from [Releases](https://github.com/pavankotti/glance/releases), then run:

```bash
sudo apt install ./glance-teleprompter_1.0.0_amd64.deb
sudo chmod 4755 /opt/Glance/chrome-sandbox
glance-teleprompter
```

## Recording with Loom or Google Meet

On Ubuntu Wayland/PipeWire, apps cannot hide themselves from an **Entire Screen** capture. Share a **browser tab** or a **single application window** instead so Glance stays visible only on your screen.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Space` | Pause / Resume (exact position preserved) |
| `Arrow Up` | Increase scrolling speed |
| `Arrow Down` | Decrease scrolling speed |
| `Ctrl + H` | Hide / Show overlay inline controls |
| `Ctrl + R` | Restart scrolling at Main Reading Region |
| `Escape` | Exit editor focus |

All bindings are customizable in the **Shortcuts** tab. Global shortcut registration is opt-in and limited to modifier combos so bare keys never interrupt typing in other apps.

## Wayland & XWayland Compatibility

See [docs/WAYLAND.md](docs/WAYLAND.md) for the full Ubuntu 24.04 GNOME 46 compatibility matrix. Glance defaults to XWayland (`--ozone-platform=x11`) when `DISPLAY` is available so always-on-top, click-through, and saved coordinates work reliably. To test native Wayland:

```bash
GLANCE_OZONE_PLATFORM=wayland glance-teleprompter
```

## Development & Packaging

Requires Node.js 20+.

```bash
npm install
npm run dev          # Live Vite + Electron dev mode
npm run typecheck    # TypeScript checks (renderer + main)
npm run build        # Production build (dist/ + dist-electron/)
npm run dist:deb     # Build release/glance-teleprompter_<ver>_amd64.deb
npm run dist:linux   # Build both .AppImage and .deb
```

## Project Structure

```text
electron/
  main.ts                  # Window lifecycle, tray, Wayland/XWayland detection
  preload.ts               # Typed contextBridge API
  ipc/
    handlers.ts            # IPC handlers & multi-window broadcast
    store.ts               # Atomic local JSON persistence
    validators.ts          # Input clamping & sanitization
src/
  components/
    MarqueeTrack.tsx       # Shared single-track three-region marquee
    PlaybackControls/      # Controls tab & live preview
    NaturalSpeakingSettings/ # Profiles, pause sliders & live phase badge
    ScriptEditor/          # Script library, autosave, import/export
    AppearanceSettings/    # Fonts, colors, opacity & dimensions
    OverlayControls/       # Window controls & compositor capability matrix
    ShortcutsSettings/     # Interactive shortcut recorder
    ui/                    # Shared Toggle, SliderCard & Badge primitives
  hooks/
    useMarquee.ts          # Region-anchored rAF marquee engine
    useKeyboardShortcuts.ts
  services/
    naturalSpeaking/       # Decoupled parser, pause engine & voice adapter stub
    platform.ts            # Electron bridge + browser preview fallback
    scriptStorage.ts
    settingsStorage.ts
  windows/
    Dashboard/
    Teleprompter/
  types/index.ts
docs/WAYLAND.md
install.sh
```

## License

MIT

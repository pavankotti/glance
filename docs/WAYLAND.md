# Ubuntu 24.04 & GNOME Wayland Compatibility Guide

Glance is built specifically for **Ubuntu 24.04 LTS+ (GNOME Shell 46+ on Wayland)**. Because Wayland enforces strict client isolation by design, several floating-overlay features behave differently under **Native Wayland** versus **XWayland (`--ozone-platform=x11`)**.

Glance **never fakes unsupported APIs**. The main process inspects the live session (`XDG_SESSION_TYPE`, `WAYLAND_DISPLAY`, `DISPLAY`, active Ozone backend) and sends a verified `RuntimeCapabilities` report to the Dashboard **Window** panel.

## Capability Matrix (Ubuntu 24.04 GNOME 46)

| Feature | Native Wayland (`ozone=wayland`) | XWayland (`ozone=x11`, default fallback) | Notes |
| --- | --- | --- | --- |
| Transparent frameless overlay | **Supported** | **Supported** | ARGB alpha window transparency works. System-level backdrop blur of underlying desktop windows is not exposed by Chromium/Mutter. |
| Drag to reposition | **Partial** | **Supported** | Wayland allows compositor-initiated dragging via `-webkit-app-region: drag`. Resize handle edges behave most smoothly under XWayland. |
| Save & restore exact position (`setPosition` / `getPosition`) | **Unsupported** | **Supported** | Wayland forbids clients from reading or setting global screen coordinates. |
| Always-on-top (`setAlwaysOnTop`) | **Unreliable / Ignored** | **Supported** | GNOME Mutter does not implement `wlr-layer-shell` for normal Electron windows. XWayland reliably honors `floating` / `screen-saver` hints. |
| Click-through (`setIgnoreMouseEvents`) | **Limited** | **Supported** | Native Wayland input-region forwarding (`forward: true`) is unreliable; always keep the Dashboard open or a shortcut ready to exit click-through. |
| Global keyboard shortcuts (`globalShortcut`) | **Limited** | **Partial** | GNOME 46 lacks full Electron `xdg-desktop-portal` GlobalShortcuts support. XWayland captures shortcuts cleanly when X11 windows are focused, but GNOME isolates native Wayland windows. |

## Recommended Launch Mode

By default, when Glance detects `XDG_SESSION_TYPE=wayland` **and** `DISPLAY` is available (meaning XWayland is active, which is standard on Ubuntu 24.04), it automatically selects `--ozone-platform=x11` **before** Chromium initializes so that always-on-top, position restore, and click-through work reliably beneath your laptop webcam.

You can override the display backend at launch time:

```bash
# Default smart mode (uses XWayland on GNOME Wayland when DISPLAY is set)
glance-teleprompter

# Force native Wayland mode (for testing / HiDPI fractional scaling preference)
GLANCE_OZONE_PLATFORM=wayland glance-teleprompter

# Force XWayland explicitly
GLANCE_OZONE_PLATFORM=x11 glance-teleprompter
```

## Tips for GNOME 46 Wayland Users

1. **Always-on-top fallback in Native Wayland**: Press `Alt + Space` while the overlay is focused and enable **"Always on Top"** from the GNOME window menu.
2. **Global shortcuts from any app**: You can bind Ubuntu **Settings → Keyboard → View and Customize Shortcuts → Custom Shortcuts** if you need system-wide key triggers while focused on a native Wayland browser or Zoom/Meet window.
3. **Webcam alignment**: Position the center **Main Reading Region** directly below your laptop webcam lens and keep the overlay height compact (76–104 px) for natural eye contact.
4. **Click-through safety**: If you enable click-through, you can always disable it from the **Dashboard** window or tray icon (`Ctrl + Shift + L` / Dashboard toggle).

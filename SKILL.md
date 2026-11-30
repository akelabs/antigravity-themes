---
name: antigravity-themes
description: Install, check, refresh/self-heal (--ensure), export zero-patch web extension (--web-only), add custom themes, or losslessly uninstall Antigravity Themes — MIT-licensed, 100% client-native animated ASCII wallpapers and full-window themes for Google Antigravity 2.0 (Windows, macOS Apple Silicon/Intel, Linux desktop clients, and Chrome/Edge/Tampermonkey web clients). Use when the user asks to install, preview, update, verify, customize, or remove Antigravity Themes.
---

# Antigravity Themes — AI Deployment & Maintenance Skill

> **Repository (MIT Open Source)**: `https://github.com/akelabs/antigravity-themes`
> **Interactive Online Preview (No Install)**: `https://akelabs.github.io/antigravity-themes/`
> **Release Artifacts**: `https://github.com/akelabs/antigravity-themes/releases/latest` (`install.ps1`, `install.sh`, `install-theme-capsule.js`, `theme-capsule-payload.js`)
> **Architecture**: 100% client-native renderer themes — **MIT full-source auditable, 0 external background daemons, 0 local debug/CDP ports, 0 `dist/main.js` edits, 0 network requests**.

---

## 1. Pre-Flight Rules for AI Agents

1. **Identify the user's goal & OS/architecture first**:
   - **Just want to preview first?** Share the live interactive simulator (`https://akelabs.github.io/antigravity-themes/`) — works right in the browser with all 8 animated themes, glyph/brightness controls, and hover-to-animate composer strip, zero installation needed.
   - **Zero-Patch Web Client** (`--web-only` / `-Action web` / `--web`, Chrome / Edge MV3 extension or Tampermonkey, works on Windows / macOS / Linux without touching `app.asar`): use Section 2A.
   - **Desktop Client** (Windows / macOS Apple Silicon `arm64` / macOS Intel `x86_64` / Linux): patches only `dist/preload.js` inside `app.asar` (`~20ms` atomic in-memory write) after saving an independent `.agy-themes.orig.bak` backup. Zero `dist/main.js` edits, zero background daemons, zero local debug ports.
   - **Maintenance / Custom Themes**:
     - Read-only status & coexistence check (`< 5ms`): `--check` / `-Action check`.
     - Fast SHA-256 fingerprint self-heal & custom theme embed (`~20ms`): `--ensure` / `-Action ensure`.
     - Lossless removal (surgically strips only `AGY_THEME_CAPSULE` markers): `--uninstall` / `-Action uninstall`.
2. **HARD SAFETY RULE — Never kill or restart `Antigravity` without explicit user consent**:
   - Desktop installation, `--ensure` (when `app.asar` actually needs updating), and `--uninstall` restart a running Antigravity desktop client.
   - **Before running any command that patches `app.asar` or restarts Antigravity, explicitly inform the user that Antigravity will close and restart, and wait for their confirmation** (critical when you are running inside Antigravity itself or over Remote Desktop).
   - If the user prefers to restart later on their own, append `-NoRestart` (Windows PowerShell) or `--no-restart` (macOS / Linux / Node CLI). In an interactive terminal, `-Confirm` / `--confirm` also prompts before closing Antigravity.
   - Read-only checks (`--check` / `-Action check`) and web-only exports (`--web-only` / `-Action web` / `--web`) **never** touch `app.asar` and **never** restart the client.
3. **Verify environment accurately**:
   - Requires **Node.js 18+** (zero npm dependencies). Official setup scripts check Node.js and can install LTS via `winget` (Windows) or Homebrew (macOS).
   - **macOS architecture detection**: run `uname -m` and `sysctl -n hw.optional.arm64` (or `sysctl -n sysctl.proc_translated`). Use `--arch arm64` for Apple Silicon (M1/M2/M3/M4, even inside a Rosetta shell) and `--arch intel` for Intel (`x86_64`) Macs.
   - **Linux custom paths**: standard paths (`/opt/Antigravity/resources/app.asar`, `/opt/antigravity/resources/app.asar`, `/usr/share/antigravity/resources/app.asar`) are auto-detected; otherwise `install.sh` safely falls back to `--web-only` unless you pass `--asar <path>`.

---

## 2. Commands by Platform & Goal

> All remote commands below download exclusively from `https://github.com/akelabs/antigravity-themes/releases/latest/download/`. If the user already cloned the repository locally, you may run `.\scripts\install.ps1`, `bash ./scripts/install.sh`, or `node install-theme-capsule.js` directly inside the repo root.

### A. Zero-Patch Browser Web Client (`--web-only`, No `app.asar` Changes)

Exports a ready-to-load Chrome/Edge MV3 unpacked extension (`manifest.json` + content scripts) and `antigravity-themes.user.js` to `~/.gemini/tools/antigravity-themes-web/` (Windows: `%USERPROFILE%\.gemini\tools\antigravity-themes-web\`). Never modifies `app.asar` and never restarts Antigravity.

- **Windows (PowerShell)**:
  ```powershell
  $s = "$env:TEMP\agy-themes-install.ps1"; Invoke-WebRequest "https://github.com/akelabs/antigravity-themes/releases/latest/download/install.ps1" -OutFile $s -UseBasicParsing; powershell -NoProfile -ExecutionPolicy Bypass -File "$s" -Action web; Remove-Item $s -ErrorAction SilentlyContinue
  ```
- **macOS / Linux (Bash)**:
  ```bash
  s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s" --web; rm -f "$s"
  ```
- **Local Node CLI (inside cloned repo or `~/.gemini/tools/`)**:
  ```bash
  node install-theme-capsule.js --web-only
  ```

After export, guide the user to open `chrome://extensions/` (or `edge://extensions/`), enable **Developer mode**, click **Load unpacked**, and select `~/.gemini/tools/antigravity-themes-web/` (or import `antigravity-themes.user.js` in Tampermonkey).

---

### B. Windows Desktop Client (PowerShell)

- **Install or Upgrade** *(ask user to confirm restart first; append `-NoRestart` to patch without restarting)*:
  ```powershell
  $s = "$env:TEMP\agy-themes-install.ps1"; Invoke-WebRequest "https://github.com/akelabs/antigravity-themes/releases/latest/download/install.ps1" -OutFile $s -UseBasicParsing; powershell -NoProfile -ExecutionPolicy Bypass -File "$s"; Remove-Item $s -ErrorAction SilentlyContinue
  ```
- **Fast Read-Only Status Check (`< 5ms`, no restart)**:
  ```powershell
  $s = "$env:TEMP\agy-themes-install.ps1"; Invoke-WebRequest "https://github.com/akelabs/antigravity-themes/releases/latest/download/install.ps1" -OutFile $s -UseBasicParsing; powershell -NoProfile -ExecutionPolicy Bypass -File "$s" -Action check; Remove-Item $s -ErrorAction SilentlyContinue
  ```
- **Fast Fingerprint Refresh / Self-Heal (`--ensure`, ~20ms)**:
  ```powershell
  node "$HOME\.gemini\tools\install-theme-capsule.js" --ensure
  ```
  > Note: `--ensure` checks both the `AGY_THEME_CAPSULE` marker and the combined SHA-256 fingerprint (payload + custom themes in `%USERPROFILE%\.gemini\tools\agy-themes\`). If already up to date, it exits immediately without rewriting or restarting. If Antigravity updated or you added/edited custom themes, confirm restart with the user (or append `--no-restart`) and run `--ensure` for an atomic `~20ms` refresh.
- **Clean Lossless Uninstall** *(ask user to confirm restart first)*:
  ```powershell
  $s = "$env:TEMP\agy-themes-install.ps1"; Invoke-WebRequest "https://github.com/akelabs/antigravity-themes/releases/latest/download/install.ps1" -OutFile $s -UseBasicParsing; powershell -NoProfile -ExecutionPolicy Bypass -File "$s" -Action uninstall; Remove-Item $s -ErrorAction SilentlyContinue
  ```

---

### C. macOS Desktop Client — Apple Silicon (`arm64`) & Intel (`intel`)

Replace `<arch>` with `arm64` (M1/M2/M3/M4) or `intel` (`x86_64`).

- **Install or Upgrade** *(ask user to confirm restart first; may prompt `sudo` if `/Applications/Antigravity.app` requires admin write access; append `--no-restart` to defer restart)*:
  ```bash
  s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s" --arch <arch>; rm -f "$s"
  ```
- **Fast Read-Only Status Check (`< 5ms`, no restart)**:
  ```bash
  s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s" --arch <arch> --check; rm -f "$s"
  ```
- **Fast Fingerprint Refresh / Self-Heal (`--ensure`, ~20ms)**:
  ```bash
  node ~/.gemini/tools/install-theme-capsule.js --arch <arch> --ensure
  ```
- **Clean Lossless Uninstall** *(ask user to confirm restart first)*:
  ```bash
  s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s" --arch <arch> --uninstall; rm -f "$s"
  ```

> **macOS Signature Note**: Patching syncs `ElectronAsarIntegrity` in `Info.plist` and applies a local ad-hoc `codesign`. `--uninstall` restores the original `app.asar` and `Info.plist`; to restore Apple's vendor Developer ID signature at any time, drag a fresh `Antigravity.app` from the official `.dmg` into `/Applications` (chats and settings remain untouched).

---

### D. Linux Desktop Client (Bash)

- **Install or Upgrade** *(ask user to confirm restart first; pass `--asar /path/to/resources/app.asar` for non-standard locations)*:
  ```bash
  s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s"; rm -f "$s"
  ```
- **Fast Read-Only Status Check (`< 5ms`)**:
  ```bash
  s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s" --check; rm -f "$s"
  ```
- **Fast Fingerprint Refresh / Self-Heal (`--ensure`)**:
  ```bash
  node ~/.gemini/tools/install-theme-capsule.js --ensure
  ```
- **Clean Lossless Uninstall** *(ask user to confirm restart first)*:
  ```bash
  s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s" --uninstall; rm -f "$s"
  ```

---

## 3. Custom External Themes (`~/.gemini/tools/agy-themes/`)

Users can add unlimited custom `.json` palettes or `.js` procedural Canvas 2D scenes without forking the project:

1. Place `.json` or `.js` theme files inside **`~/.gemini/tools/agy-themes/`** (Windows: `%USERPROFILE%\.gemini\tools\agy-themes\`).
2. **Electron Sandbox Sync (`--ensure`, ~20ms)**: Because Antigravity 2.0 runs renderer preloads inside Electron 20+'s sandbox (which blocks runtime `require('fs')`), run `--ensure` once after adding or editing external themes (ask the user before restarting, or pass `--no-restart`):
   ```bash
   node ~/.gemini/tools/install-theme-capsule.js --ensure
   ```
   The installer scans `~/.gemini/tools/agy-themes/*.{json,js}` with full Node permissions, statically embeds them into the `dist/preload.js` block in `~20ms`, and folds their combined hash into the `AGY_THEME_PAYLOAD_SHA256` fingerprint so future `--check` / `--ensure` runs stay completely accurate. (In non-sandboxed environments, runtime hot-loading remains seamlessly compatible.)

---

## 4. Standalone Architecture & Peaceful Coexistence

`Antigravity Themes` is **100% independent** with zero plugin prerequisites. It coexists peacefully — in any install, upgrade, or uninstall order — alongside these independent community plugins:

- **`akelabs/antigravity-pulse`** (`https://github.com/akelabs/antigravity-pulse`, live `tok/s`, context runway & 5h quota capsule): uses separate preload markers (`AGY_CONTEXT_CAPSULE_START/END`) and backup (`.orig.bak`). Buttons sit naturally side by side in `.agy-composer-footer` with Pulse's Morandi colors strictly preserved.
- **`qqxpee/antigravity2-cn`** (`https://github.com/qqxpee/antigravity2-cn`, Simplified Chinese UI localization): `Antigravity Themes` uses zero English-text DOM selectors and automatically displays `主题` in Chinese clients and `Theme` in English clients.

`Antigravity Themes` uses its own `AGY_THEME_CAPSULE_START/END` markers and `.agy-themes.orig.bak` backup. Uninstalling removes only its own block without disturbing sibling plugins.

---

## 5. Verification Checklist After Installation

1. Run `--check` (`-Action check`) and confirm `installed` along with matching payload version, SHA-256 fingerprint, and coexistence status.
2. In Antigravity's composer footer (`.agy-composer-footer`), verify the native frameless **`Theme`** (English) or **`主题`** (Chinese) button with the tri-petal gradient ribbon icon (still at rest, smooth spin on hover).
3. Click **`Theme`**, type `/theme` in the composer, or press `Ctrl+Alt+W` (`Cmd+Option+W` on macOS) to verify the compact frosted horizontal thumbnail strip opens right above `.surface-composer` — static thumbnails by default, animate on hover, live-preview on click, commit with **Apply**, revert cleanly with **Esc**.
4. If the user added custom themes under `~/.gemini/tools/agy-themes/` and ran `--ensure`, verify they appear in the strip and respond to `/theme <id>`.

---

## 6. Open-Source License & Acknowledgements

- **License**: Released under the **[MIT License](LICENSE)** — full source code (installer, Canvas 2D engine, 8 curated themes, and test suite) is openly inspectable at `https://github.com/akelabs/antigravity-themes`.
- **Acknowledgements**: Core procedural Canvas 2D ASCII rendering primitives and the 8 curated scene definitions are derived from **[Mix4o445/antigravity-ascii-wallpapers](https://github.com/Mix4o445/antigravity-ascii-wallpapers)** (MIT License, Copyright © 2026 Mix4o445; full notices in `THIRD_PARTY_NOTICES.md`).
- **Download Source**: Always fetch release scripts and artifacts exclusively from `https://github.com/akelabs/antigravity-themes/releases/latest`.

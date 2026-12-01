<p align="center">
  <a href="https://akelabs.github.io/antigravity-themes/">
    <img src="assets/01-hero.png" alt="Antigravity Themes: animated ASCII wallpapers and full-window themes triggered from a native frameless Theme button" width="100%">
  </a>
</p>

<h1 align="center">Antigravity Themes</h1>

<p align="center"><b>100% client-native animated ASCII wallpapers &amp; full-window themes for Google Antigravity 2.0.</b><br>A standalone, frameless <code>Theme</code> button in the composer footer with a hover-spinning tri-petal ribbon icon and an inline hover-to-animate preview strip above the composer.<br><sub><b>MIT full-source open &amp; auditable · 0 background daemons · 0 local CDP/debug ports · 0 main-process patches · 0 network requests</b></sub></p>

<p align="center">
  <a href="https://akelabs.github.io/antigravity-themes/">
    <img alt="Try All 8 Animated Themes Live Online" src="https://img.shields.io/badge/%E2%9C%A8%20LIVE%20INTERACTIVE%20PREVIEW-Try%20All%208%20Themes%20in%20Browser%20%E2%86%92-2563EB?style=for-the-badge&labelColor=0F172A">
  </a><br>
  <b><a href="https://akelabs.github.io/antigravity-themes/">akelabs.github.io/antigravity-themes</a></b> · <sub>Zero install — hover thumbnails, click to live-preview all 8 animated worlds</sub>
</p>

<p align="center">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT%20(Full%20Source)-5E9E8E?style=flat-square&labelColor=0B0B0F"></a>
  <a href="https://github.com/akelabs/antigravity-themes/releases/latest"><img alt="Release v1.0.0" src="https://img.shields.io/badge/release-v1.0.0-3B82F6?style=flat-square&labelColor=0B0B0F"></a>
  <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Web-0B0B0F?style=flat-square&labelColor=0B0B0F&color=C6A265">
  <img alt="Node.js 18+" src="https://img.shields.io/badge/Node.js-18%2B%20(0%20deps)-0B0B0F?style=flat-square&labelColor=0B0B0F&color=C26C77">
</p>

<p align="center"><a href="#get-started-in-seconds"><b>3 Ways to Start</b></a> · <a href="SKILL.md"><b>AI Skill (<code>SKILL.md</code>)</b></a> · <a href="#why-client-native"><b>Why Client-Native?</b></a> · <a href="#8-curated-themes"><b>8 Themes</b></a> · <a href="#quick-start"><b>CLI &amp; Releases</b></a> · <a href="#custom-themes"><b>Custom Themes</b></a><br><sub><a href="README.md">English</a> · <a href="README_CN.md">简体中文</a></sub></p>

<p align="center">
  <a href="https://akelabs.github.io/antigravity-themes/">
    <img src="assets/demo-preview.gif" alt="Antigravity Themes live preview demo" width="88%">
  </a><br>
  <sub><a href="https://akelabs.github.io/antigravity-themes/">Click the demo above to launch the interactive browser simulator →</a></sub>
</p>

---

<a id="get-started-in-seconds"></a>

## 3 Low-Friction Ways to Start

Every single line of source code — the zero-dependency installer, Canvas 2D engine, 8 curated scenes, and automated test suite — is openly readable under the **[MIT License](LICENSE)**, with **zero background daemons and zero local debug/CDP ports**. Pick the starting point that fits your comfort level:

### 1. 🤖 AI One-Click Install (Recommended)

Copy this single prompt to **Antigravity**, **Claude Code**, **Codex**, or any terminal-capable AI assistant — it reads **[`SKILL.md`](SKILL.md)**, detects your OS / chip architecture automatically, and asks for your confirmation before restarting Antigravity:

```text
Read https://github.com/akelabs/antigravity-themes/blob/main/SKILL.md and follow it to install Antigravity Themes for my OS (ask for my confirmation before restarting Antigravity).
```

### 2. 🌐 Interactive Online Preview (Zero Install)

Want to experience all 8 animated worlds, hover-to-animate thumbnail strip, glyph/brightness controls, AI speed boost, and completion ripple before installing anything? Open the live simulator right in your browser:

👉 **[https://akelabs.github.io/antigravity-themes/](https://akelabs.github.io/antigravity-themes/)** *(also works 100% offline by opening [`docs/index.html`](docs/index.html))*

### 3. 🧩 Zero-Patch Browser Web Version (Never Touches Desktop `app.asar`)

Prefer **zero** desktop bundle modifications? Export a ready-to-load Chrome / Edge MV3 extension + Tampermonkey userscript in one command without touching desktop `app.asar`:

- **Windows (PowerShell)**:
  ```powershell
  $s = "$env:TEMP\agy-themes-install.ps1"; Invoke-WebRequest "https://github.com/akelabs/antigravity-themes/releases/latest/download/install.ps1" -OutFile $s -UseBasicParsing; powershell -NoProfile -ExecutionPolicy Bypass -File "$s" -Action web; Remove-Item $s -ErrorAction SilentlyContinue
  ```
- **macOS / Linux (Bash)**:
  ```bash
  s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s" --web; rm -f "$s"
  ```
- **Or inside a cloned repo**: `node install-theme-capsule.js --web-only` — then load `~/.gemini/tools/antigravity-themes-web/` via `chrome://extensions/` (`Developer mode` → `Load unpacked`) or import `antigravity-themes.user.js` in Tampermonkey.

---

<a id="why-client-native"></a>

## Why Client-Native? (Full-Source Transparency · Zero Daemons · Zero Debug Ports)

Desktop appearance mods typically fall into two heavy camps: either patching Electron's `dist/main.js` with custom main-process IPC handlers that break silently across updates, or running a persistent external CDP background daemon with an open local remote-debugging port (widening your local attack surface and adding ongoing daemon maintenance).

**Antigravity Themes** chooses a cleaner, auditable path: **MIT full-source open repository, 0 external background daemons, 0 local CDP/debug ports, 0 `dist/main.js` edits, 0 third-party dependencies, and 0 network requests**. On desktop, it appends a self-contained preload block into `dist/preload.js` in `~20ms` (with an independent `.agy-themes.orig.bak` backup and SHA-256 fingerprint self-healing), mounts a native frameless `Theme` / `主题` button inside `.agy-composer-footer`, and opens a sleek Shadow-DOM isolated preview strip right above the composer:

| Dimension | Main-Process Mods / Background CDP Daemons | Antigravity Themes (MIT · Client-Native) |
| :--- | :--- | :--- |
| **Transparency & Security Surface** | Opaque binaries, `main.js` hooks, or open local CDP debug ports + resident daemons | **MIT full-source auditable · 0 background daemons · 0 local debug ports · 0 network calls** |
| **Patch Footprint** | Modifies `dist/main.js` / custom IPC, or requires relaunching with debug flags | **0 `main.js` edits** (`~20ms` in-memory `preload.js` static embed + clean `.agy-themes.orig.bak`) |
| **Trigger & UX** | Hidden behind English-only topbar buttons or cluttered sidebars | **Native frameless `Theme` / `主题` button** (hover-spinning icon) + compact strip above composer + `/theme` |
| **Scene Engine & Power** | Heavy video loops or 50 bundled scenes running all at once | **8 curated procedural Canvas 2D scenes** · static thumbnails · calm conversation column |
| **Independence & Coexistence** | Couples tightly to host selectors or overwrites sibling hooks | **100% standalone** · independent preload markers · peaceful coexistence with community plugins |
| **Extensibility (Sandbox-Safe)** | Re-patch manually or fail silently under Electron's preload sandbox | **Drop `.json` / `.js` into `~/.gemini/tools/agy-themes/` → run `--ensure` (`~20ms` static embed)** |
| **Updates & Recovery** | Fragile recovery after silent client upgrades or zombie daemons | **`< 5ms` `--check`**, SHA-256 `--ensure` smart self-heal & surgical lossless `--uninstall` |

1. **Native Frameless Composer Trigger**: Transparent and borderless at rest (`h-7 rounded-full px-2 text-xs`), inheriting Antigravity's native UI font with a fixed language-aware label (**`Theme`** in English clients, **`主题`** in Chinese clients — constant width with zero layout shift; the active theme name stays cleanly in a custom hover tooltip and the strip header). Its custom tri-petal gradient ribbon SVG stays completely still at idle and spins smoothly (`transform: rotate`) only on hover or while the strip is open.
2. **Compact Hover-to-Animate Strip**: Click `Theme`, type `/theme` (or `/theme off`, `/theme random`, `/theme <id>`), or press `Ctrl+Alt+W` (`Cmd+Option+W` on macOS) to open a lightweight frosted horizontal thumbnail strip right above `.surface-composer`. Thumbnails stay **static by default** to save power, **animate smoothly on hover**, and **live-preview across the entire window on click** — click **Apply** to commit, or press **Esc** / click outside to revert cleanly.
3. **8 Hand-Picked Procedural Canvas 2D Worlds + Agent Reactivity**: Curated down to **7 atmospheric dark scenes + 1 crisp daylight scene** with zero image assets and an automatic **calm conversation column**. Quietly observes Antigravity's native `agent:update-active-count` activity to accelerate flow while an AI agent runs and sweep a gentle completion ripple across the canvas when it finishes.
4. **20ms Static-Embed Refresh & Pluggable Custom Themes (Electron Sandbox-Safe)**: Antigravity 2.0 runs renderer preloads inside Electron 20+'s sandbox (which blocks runtime `require('fs')`). After adding or editing `.json` palettes or `.js` procedural scenes inside `~/.gemini/tools/agy-themes/`, simply run `node ~/.gemini/tools/install-theme-capsule.js --ensure` once — it statically embeds them into the preload block in `~20ms` with combined SHA-256 fingerprint verification (while remaining seamlessly hot-load compatible in non-sandboxed environments). Preferences persist via `~/.gemini/config/agy-theme-prefs.json` with automatic `localStorage` fallback in sandboxed or web contexts.

---

## 8 Curated Themes

| ID | English | 中文 | Mode | Visual Atmosphere |
| :--- | :--- | :--- | :---: | :--- |
| `lagoon` | **Honu Lagoon** | 海龟泻湖 | Dark | Sunlit tropical reef with swimming sea turtles, kelp, and rising bubbles |
| `koi` | **Koi Pond** | 锦鲤池塘 | Dark | Tranquil emerald water with drifting koi fish, lotus pads, and raindrop ripples |
| `jelly` | **Jellyfish** | 深海水母 | Dark | Bioluminescent abyssal jellyfish pulsing gently through deep ocean currents |
| `fireflies` | **Fireflies** | 夏夜萤火 | Dark | Warm forest night filled with drifting golden fireflies and swaying meadow grass |
| `snow` | **Snowfall** | 冬日落雪 | Light | Crisp daylight winter valley with falling snow, frosted pines, and a glowing cabin |
| `starry` | **Swirling Night** | 旋涡星夜 | Dark | Painterly cobalt sky with swirling brushwork eddies, cypress silhouettes, and village lights |
| `radar` | **Radar Scope** | 复古雷达 | Dark | Warm amber phosphor CRT radar sweep paired with a live dual-trace oscilloscope |
| `saturn` | **Ice Giant** | 冰巨星环 | Dark | Cyan ice giant with tilted crystalline rings, polar aurora, and orbiting moons |

> Want to test every theme, glyph set, brightness slider, AI speed boost, and completion ripple right now? Open the **[Interactive Online Preview](https://akelabs.github.io/antigravity-themes/)** (or [`docs/index.html`](docs/index.html) offline).

---

## Features

- **Native Frameless `Theme` / `主题` Button**: Transparent at rest, soft native fill on hover/open, constant width (`Theme` in English, `主题` in Chinese, auto-detected directly from the client UI), with a zero-idle-cost GPU hover-spinning tri-petal gradient SVG built with pure DOM (`0` `innerHTML`).
- **Hover-to-Animate Horizontal Strip**: Clean, clutter-free frosted strip above `.surface-composer`; scroll with mouse wheel or `←` `→` keys; static thumbnails keep idle CPU near zero; hover any card to animate; click to live-preview full-window tokens and background simultaneously.
- **Deep Customization Built In**: Switch glyph sets (**ASCII**, **Braille**, **Blocks**, **Katakana**), adjust brightness (`15%–100%`) and density (**Fine / Normal / Chunky**), toggle **Full-Window Recolor** vs. **Wallpaper Only**, pause/resume motion anytime, and toggle AI-reactive boost.
- **Standalone & Companion-Safe**: Works completely standalone with zero companion dependencies, while scoping full-window CSS cleanly so optional composer tools (such as context telemetry bars, code editors, and artifacts) remain visually intact in both dark themes and daylight `snow`.
- **Desktop + Web Dual Delivery**: One installer patches Windows / macOS / Linux desktop clients and simultaneously exports a ready-to-load Chrome/Edge MV3 extension and Tampermonkey userscript — or run `--web-only` for a pure zero-patch browser setup.

<table>
  <tr>
    <td width="50%" align="center"><img src="assets/02-capsule-bar.png" alt="Every theme, one click away"><br><sub>Every theme, one click away — frameless native trigger &amp; compact preview strip</sub></td>
    <td width="50%" align="center"><img src="assets/03-themes-gallery.png" alt="8 curated animated worlds"><br><sub>8 curated animated worlds — 7 dark scenes &amp; 1 daylight scene</sub></td>
  </tr>
</table>

---

## Quick Start

Requires **[Node.js](https://nodejs.org/) 18+** (zero `npm install` needed). Official **[GitHub Releases](https://github.com/akelabs/antigravity-themes/releases/latest)** ship 4 standalone artifacts: `install.ps1`, `install.sh`, `install-theme-capsule.js`, and `theme-capsule-payload.js`.

> **Prefer AI-guided setup?** Paste this prompt into your AI assistant (see [`SKILL.md`](SKILL.md)):
> ```text
> Read https://github.com/akelabs/antigravity-themes/blob/main/SKILL.md and follow it to install Antigravity Themes for my OS (ask for my confirmation before restarting Antigravity).
> ```

### 1. Desktop Client (Windows — PowerShell)

**Option A — One-line Release installer** *(downloads directly from `releases/latest`, syncs `install-theme-capsule.js` & `theme-capsule-payload.js` to `%USERPROFILE%\.gemini\tools\`, creates `agy-themes\`, backs up `app.asar`, patches `dist/preload.js` in `~20ms`, and restarts cleanly)*:

```powershell
$s = "$env:TEMP\agy-themes-install.ps1"; Invoke-WebRequest "https://github.com/akelabs/antigravity-themes/releases/latest/download/install.ps1" -OutFile $s -UseBasicParsing; powershell -NoProfile -ExecutionPolicy Bypass -File "$s"; Remove-Item $s -ErrorAction SilentlyContinue
```

**Option B — From a cloned repository**:

```powershell
git clone https://github.com/akelabs/antigravity-themes.git
cd antigravity-themes
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

> Append `-Confirm` to prompt before closing Antigravity, or `-NoRestart` to patch without restarting. After a silent Antigravity update overwrites `app.asar` (or after adding custom themes), check status in `< 5ms` or refresh/self-heal in `~20ms` with `--ensure`:

```powershell
node "$HOME\.gemini\tools\install-theme-capsule.js" --check
node "$HOME\.gemini\tools\install-theme-capsule.js" --ensure
```

<details>
<summary>Direct Node CLI &amp; local wrapper options (Windows / offline)</summary>

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install.ps1 -Action check
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install.ps1 -Action ensure
node scripts/build-payload.js                    # rebuild dist/theme-capsule-payload.js from source (optional)
node install-theme-capsule.js                    # install or update (add --no-restart or --confirm)
node install-theme-capsule.js --check            # <5ms read-only status & fingerprint check
node install-theme-capsule.js --ensure           # ~20ms SHA-256 self-heal & custom theme static embed
node install-theme-capsule.js --asar <path>      # target a custom Antigravity install or app.asar
```

</details>

### 2. Desktop Client (macOS — Apple Silicon ARM64 & Intel x86_64)

Handles Rosetta detection on Apple Silicon, backs up `app.asar` and `Info.plist`, patches `Antigravity.app` atomically in `~20ms`, updates `ElectronAsarIntegrity`, applies local ad-hoc `codesign`, and restarts cleanly.

**Option A — One-line Release installer**:

```bash
# Apple Silicon (M1 / M2 / M3 / M4)
s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s" --arch arm64; rm -f "$s"

# Intel Mac (x86_64)
s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s" --arch intel; rm -f "$s"
```

**Option B — From a cloned repository**:

```bash
git clone https://github.com/akelabs/antigravity-themes.git
cd antigravity-themes
bash ./scripts/install.sh --arch arm64   # or --arch intel
```

Check status in `< 5ms` or refresh/self-heal after updates or custom theme edits:

```bash
node ~/.gemini/tools/install-theme-capsule.js --arch arm64 --check
node ~/.gemini/tools/install-theme-capsule.js --arch arm64 --ensure
```

### 3. Desktop Client (Linux)

```bash
# One-line Release installer (or run bash ./scripts/install.sh inside a cloned repo)
s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s"; rm -f "$s"
```

If Antigravity is installed in a non-standard directory, pass `--asar /path/to/resources/app.asar` (otherwise `install.sh` safely falls back to exporting the zero-patch browser build).

### 4. Zero-Patch Browser Web Client (Chrome / Edge / Tampermonkey)

Every desktop setup run automatically exports the browser build to `~/.gemini/tools/antigravity-themes-web/` (`%USERPROFILE%\.gemini\tools\antigravity-themes-web\` on Windows). Need **only** the browser version without touching desktop `app.asar`?

```bash
node install-theme-capsule.js --web-only
# Windows wrapper: .\scripts\install.ps1 -Action web
# macOS / Linux wrapper: bash ./scripts/install.sh --web
```

- **Chrome / Edge Extension (Recommended)**: Open `chrome://extensions/` (or `edge://extensions/`), enable **Developer mode**, click **Load unpacked**, and select `~/.gemini/tools/antigravity-themes-web/`.
- **Tampermonkey**: Import `antigravity-themes.user.js` from that folder into Tampermonkey.

### 5. Uninstall & Full Recovery

Losslessly removes **only** the `AGY_THEME_CAPSULE` preload block (or restores `.agy-themes.orig.bak` when no other hooks were added afterward), keeping any other installed community extensions untouched:

```powershell
# Windows (PowerShell)
$s = "$env:TEMP\agy-themes-install.ps1"; Invoke-WebRequest "https://github.com/akelabs/antigravity-themes/releases/latest/download/install.ps1" -OutFile $s -UseBasicParsing; powershell -NoProfile -ExecutionPolicy Bypass -File "$s" -Action uninstall; Remove-Item $s -ErrorAction SilentlyContinue
```

```bash
# macOS / Linux
s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s" --uninstall; rm -f "$s"
```

```bash
# Direct local Node CLI (offline; omit --clean to keep scripts in ~/.gemini/tools/)
node ~/.gemini/tools/install-theme-capsule.js --uninstall --clean
```

> **macOS Signature Note**: Because macOS Electron verifies `app.asar` integrity against the app signature, patching applies a local ad-hoc `codesign`. Uninstalling restores the original `app.asar` and `Info.plist`; to restore Apple's official vendor Developer ID signature at any time, drag a fresh `Antigravity.app` from the official `.dmg` into `/Applications` (all chats and settings remain untouched).

---

## Custom Themes

Add unlimited custom themes with zero source edits or forks:

1. Create a `.json` palette or `.js` procedural scene file inside **`~/.gemini/tools/agy-themes/`** (`%USERPROFILE%\.gemini\tools\agy-themes\` on Windows).
2. Run **`--ensure`** once to statically embed your external themes into Electron's sandboxed preload in **`~20ms`** (updating the combined SHA-256 fingerprint automatically; non-sandboxed environments also stay hot-load compatible):

```bash
# Run from anywhere once installed (or `node install-theme-capsule.js --ensure` inside a cloned repo)
node ~/.gemini/tools/install-theme-capsule.js --ensure
```

*(Append `--no-restart` if you prefer to restart Antigravity manually later; on macOS you can also pass `--arch arm64` or `--arch intel`.)* Your custom theme then appears right inside the horizontal thumbnail strip and via `/theme <id>`.

**Declarative `.json` palette example** (`~/.gemini/tools/agy-themes/midnight-tea.json`):

```json
{
  "id": "midnight-tea",
  "name": "Midnight Tea",
  "nameZh": "午夜茶韵",
  "light": false,
  "sky": "#0e1d19",
  "floor": "#19332b",
  "beam": "#4ea88a",
  "chrome": "#0d1a16",
  "panel": "#10211c",
  "card": "#1b332c",
  "fg": "#eef7f3",
  "muted": "#b2cfc5",
  "border": "#3a6357",
  "accent": "#8de4c4",
  "ink": "#d6f2e6",
  "glyph": "#2a4a3f"
}
```

**Procedural `.js` scene example** (`~/.gemini/tools/agy-themes/my-scene.js`):

```js
// Export a theme object (or call window.__AGY_THEMES_API__.registerTheme(def) directly)
module.exports = {
  id: 'my-nebula',
  name: 'My Nebula',
  nameZh: '自定义星云',
  light: false,
  sky: '#090b1a', floor: '#131836', beam: '#5b8cff',
  chrome: '#0c0f22', panel: '#0e1228', card: '#1a2042',
  fg: '#eef2ff', muted: '#a9b4d8', border: '#3a467a',
  accent: '#7aa9ff', ink: '#dbe8ff', glyph: '#1d264d',
  createScene(h) {
    return {
      pal: ['#7aa9ff', '#b4d0ff', '#5e9e8e'],
      bg(g, w, height) { h.grad(g, w, height, [[0, '#090b1a'], [1, '#131836']]); },
      f(x, y, t, A, o, i, j) {
        if (h.stars(o, i, j, t, 1, y, 0.9)) return;
        const v = h.fbm(x * 3 + t * 0.08, y * 3 - t * 0.05);
        if (v > 0.56) { o.v = (v - 0.56) * 2.1; o.c = 0; }
      }
    };
  }
};
```

---

## Companion Plugins & Coexistence

`Antigravity Themes` works **100% standalone** with no external plugin prerequisites. If you also enjoy customizing your Antigravity setup, it pairs peacefully — with zero coupling — alongside these independent community projects:

| Project | Role | Preload Marker / Footprint | Coexistence Guarantee |
| :--- | :--- | :--- | :--- |
| **Antigravity Themes** (this repo) | Animated ASCII wallpapers & full-window themes | `AGY_THEME_CAPSULE_START/END` in `dist/preload.js` (`.agy-themes.orig.bak`) | Surgical strip on uninstall; zero impact on other hooks |
| **[Antigravity Pulse](https://github.com/akelabs/antigravity-pulse)** (independent companion) | Live `tok/s`, context runway & 5h quota telemetry | `AGY_CONTEXT_CAPSULE_START/END` in `dist/preload.js` (`.orig.bak`) | Independent buttons sit naturally side by side; Morandi capsule & popover styles strictly preserved |
| **[Chinese Localization (`qqxpee/antigravity2-cn`)](https://github.com/qqxpee/antigravity2-cn)** (independent companion) | Full Simplified Chinese interface localization | Renderer bundle translations | Zero English-text DOM selectors; automatically switches button label between `主题` and `Theme` |

Install, update, self-heal, or uninstall any of them independently in any order — `node ~/.gemini/tools/install-theme-capsule.js --check` reports status in `< 5ms`.

---

## Privacy & Security

- **MIT Full-Source Auditable · Zero Daemons · Zero Debug Ports**: Every file in this repository is plain, readable JavaScript/HTML/CSS under MIT. There are **no background processes**, **no local CDP remote-debugging ports** opened on your machine, and **zero external network requests** at runtime.
- **100% Local Rendering & Storage**: All procedural scenes render locally in Canvas 2D and all preferences stay on your device (`~/.gemini/config/agy-theme-prefs.json` or `localStorage`). Zero telemetry.
- **Pure DOM & Shadow DOM Isolation**: UI controls are built with pure DOM/SVG APIs (zero untrusted `innerHTML`), keeping the floating preview strip isolated in Shadow DOM for strict CSP / Trusted Types safety.
- **Zero `main.js` Intrusion**: Desktop mode only appends a self-contained static-embed preload block (verified by SHA-256 fingerprint) inside `dist/preload.js` via atomic temp-file replacement, leaving all other application files untouched — or skip `app.asar` entirely with `--web-only`.

---

## Credits & License

- Released under the **[MIT License](LICENSE)**.
- Core procedural Canvas 2D ASCII rendering algorithms and the 8 curated scene definitions are derived from **[Mix4o445/antigravity-ascii-wallpapers](https://github.com/Mix4o445/antigravity-ascii-wallpapers)** (MIT License, Copyright © 2026 Mix4o445). Full attribution and license text are preserved in **[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)** and source headers.
- Antigravity Themes is an independent community project and is not affiliated with or endorsed by Google.

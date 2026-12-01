<p align="center">
  <a href="https://akelabs.github.io/antigravity-themes/?lang=zh">
    <img src="assets/01-hero.png" alt="Antigravity Themes：独立原生无框底部栏入口，一键开启居中动态 ASCII 壁纸与整窗主题" width="100%">
  </a>
</p>

<h1 align="center">Antigravity Themes</h1>

<p align="center"><b>专为 Google Antigravity 2.0 打造的独立、纯客户端原生动态 ASCII 壁纸与整窗换色插件。</b><br>在底部栏原生嵌入透明无框的「<code>主题 / Theme</code>」按钮（三瓣渐变丝带图标悬停旋转），轻点即可在输入框上方弹出悬停即播的动态预览条。<br><sub><b>MIT 全源码透明可审计 · 0 后台常驻进程 · 0 本机调试端口 · 0 主进程侵入 · 0 外部网络请求</b></sub></p>

<p align="center">
  <a href="https://akelabs.github.io/antigravity-themes/?lang=zh">
    <img alt="点击进入在线交互式动态预览" src="https://img.shields.io/badge/%E2%9C%A8%20%E5%9C%A8%E7%BA%BF%E4%BA%A4%E4%BA%92%E9%A2%84%E8%A7%88-%E5%85%8D%E5%AE%89%E8%A3%85%E8%AF%95%E7%A9%BF%E5%85%A8%E9%83%A8%208%20%E5%A5%97%E5%8A%A8%E6%80%81%E4%B8%BB%E9%A2%98%20%E2%86%92-2563EB?style=for-the-badge&labelColor=0F172A">
  </a><br>
  <b><a href="https://akelabs.github.io/antigravity-themes/?lang=zh">akelabs.github.io/antigravity-themes</a></b> · <sub>免安装直达 — 浏览器内实时试穿 8 套动态主题与悬停预览条</sub>
</p>

<p align="center">
  <a href="LICENSE"><img alt="MIT 完整开源" src="https://img.shields.io/badge/license-MIT%20%E5%85%A8%E6%BA%90%E7%A0%81%E5%BC%80%E6%94%BE-5E9E8E?style=flat-square&labelColor=0B0B0F"></a>
  <a href="https://github.com/akelabs/antigravity-themes/releases/latest"><img alt="Release v1.0.0" src="https://img.shields.io/badge/release-v1.0.0-3B82F6?style=flat-square&labelColor=0B0B0F"></a>
  <img alt="支持平台" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Web-0B0B0F?style=flat-square&labelColor=0B0B0F&color=C6A265">
  <img alt="Node.js 18+" src="https://img.shields.io/badge/Node.js-18%2B%20(%E9%9B%B6%E4%BE%9D%E8%B5%96)-0B0B0F?style=flat-square&labelColor=0B0B0F&color=C26C77">
</p>

<p align="center"><a href="#三种零门槛上手方式"><b>三种低门槛上手</b></a> · <a href="SKILL.md"><b>AI 部署契约 (<code>SKILL.md</code>)</b></a> · <a href="#原生架构"><b>源码透明与零守护</b></a> · <a href="#8-套首发精选主题"><b>8 套主题</b></a> · <a href="#快速安装"><b>命令行与 Release</b></a> · <a href="#自定义外部主题"><b>自定义主题</b></a><br><sub><a href="README.md">English</a> · <a href="README_CN.md">简体中文</a></sub></p>

<p align="center">
  <a href="https://akelabs.github.io/antigravity-themes/?lang=zh">
    <img src="assets/demo-preview.gif" alt="Antigravity Themes 动态演示" width="88%">
  </a><br>
  <sub><a href="https://akelabs.github.io/antigravity-themes/?lang=zh">点击上方动图即可直接在浏览器打开在线交互模拟器 →</a></sub>
</p>

---

<a id="三种零门槛上手方式"></a>

## 三种低门槛上手方式

本仓库基于 **[MIT 协议](LICENSE)** 完整开源，主干全部源码（安装器、Canvas 2D 渲染引擎、8 套主题与测试套件）直观可见可审计；运行时 **0 后台常驻进程、0 本机调试端口（无需开启 CDP 远程调试口，零额外安全暴露面）、0 外部联网**。按你的习惯任选一种方式开始：

### 1. 🤖 AI 一键安装（推荐 · 直接复制口令）

直接把下面这句话复制发给 **Antigravity**、**Claude Code**、**Codex** 或任意带终端能力的 AI 助手——AI 会自动阅读 **[`SKILL.md`](SKILL.md)**、识别你的操作系统与芯片架构，并在重启 Antigravity 前先征求你的同意：

```text
请阅读 https://github.com/akelabs/antigravity-themes/blob/main/SKILL.md 并按步骤帮我安装 Antigravity Themes（重启客户端前先征求我同意）。
```

### 2. 🌐 在线交互式动态预览页（免安装试穿）

不想先装任何东西，想先在浏览器里直接试穿全部 8 套动态主题、感受输入框上方悬停即播横条、调字符集/亮度与模拟 AI 提速和完工涟漪？直接点开在线交互预览页：

👉 **[https://akelabs.github.io/antigravity-themes/](https://akelabs.github.io/antigravity-themes/)** *（也可离线直接双击本地 [`docs/index.html`](docs/index.html) 体验）*

### 3. 🧩 免改包浏览器网页版（0 桌面 `app.asar` 改动）

如果不想碰桌面端 `app.asar`，运行一行命令即可导出 **Chrome / Edge MV3 扩展**与 **Tampermonkey 油猴脚本**，完全不改动任何桌面客户端文件：

- **Windows (PowerShell)**：
  ```powershell
  $s = "$env:TEMP\agy-themes-install.ps1"; Invoke-WebRequest "https://github.com/akelabs/antigravity-themes/releases/latest/download/install.ps1" -OutFile $s -UseBasicParsing; powershell -NoProfile -ExecutionPolicy Bypass -File "$s" -Action web; Remove-Item $s -ErrorAction SilentlyContinue
  ```
- **macOS / Linux (Bash)**：
  ```bash
  s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s" --web; rm -f "$s"
  ```
- **或在克隆仓库内运行**：`node install-theme-capsule.js --web-only` —— 随后打开 `chrome://extensions/`（或 `edge://extensions/`），开启**开发者模式** → **加载已解压的扩展程序**，选中 `~/.gemini/tools/antigravity-themes-web/` 即可（或在 Tampermonkey 导入同目录的 `antigravity-themes.user.js`）。

---

<a id="原生架构"></a>

## 为什么选择「MIT 源码透明 + 零守护」纯客户端原生架构？

市面上常见的 Electron 外观增强思路通常面临两种沉重代价：一类修改 `dist/main.js` 并增加主进程 IPC，客户端小升级极易失灵；另一类在系统后台长期运行外部 CDP 守护进程并暴露本机远程调试端口，既放大了本机安全暴露面，也增加了常驻进程卡死与重启维护成本。

**Antigravity Themes** 坚持最克制、透明、轻量的原生路线：**MIT 全源码直观可审计、0 后台常驻进程、0 本机 CDP 调试端口、0 `dist/main.js` 侵入、0 其他插件依赖、0 外部联网**。桌面端仅在内存中约 `20ms` 将自包含预加载段静态内嵌进 `dist/preload.js`（自动留存独立 `.agy-themes.orig.bak` 备份与 SHA-256 指纹校验），在 `.agy-composer-footer` 原生挂载透明无框「主题 / Theme」按钮：

| 对比维度 | 常规主进程改包 / 后台 CDP 守护方案 | Antigravity Themes（MIT 源码透明 · 纯客户端原生） |
| :--- | :--- | :--- |
| **透明性与安全面** | 闭源黑盒、改动 `main.js` 或开启本机 CDP 远程调试口＋后台常驻守护 | **MIT 全源码直观可审计 · 0 后台守护进程 · 0 本机调试端口 · 0 外联** |
| **注入侵入度** | 修改 `dist/main.js` 与主进程 IPC，或依赖特定调试启动参数 | **0 `main.js` 改动**（`~20ms` 内存级 `preload.js` 静态内嵌＋独立原包备份） |
| **呼出与交互** | 藏在顶栏英文按钮里或占满半屏的笨重侧边栏 | **原生无框「主题 / Theme」按钮**（图标悬停旋转）＋输入框上方轻薄预览条＋`/theme` |
| **画布渲染与功耗** | 重视频循环或打包 50 套冗余场景持续耗电 | **8 套精选纯 Canvas 2D 算法** · 缩略图默认静帧 · 正文列自动留白降噪 |
| **独立性与共存** | 强绑定宿主按钮或覆盖其他 `preload.js` 钩子 | **完全独立安装运行** · 独立起止标记 · 与社区插件自然并列互不干扰 |
| **自定义扩展（适配沙箱）** | 手动重打整包，或在 Electron 沙箱下运行时读取静默失效 | **把 `.json` / `.js` 放入 `~/.gemini/tools/agy-themes/` → 跑一次 `--ensure` 20ms 静态内嵌生效** |
| **升级与无损恢复** | 升级覆盖后难排查，或残留孤儿守护进程 | **`< 5ms` `--check` 巡检**、SHA-256 `--ensure` 智能自愈与精准无损卸载 |

1. **官方原生无框底部按钮**：平时完全透明、无边框无底色（`h-7 rounded-full px-2 text-xs`），完全继承客户端原生字体，自动识别客户端语言恒定显示「**主题**」或「**Theme**」（宽度恒定绝不跳动，当前已选主题名优雅放在自定义悬浮气泡与展开条顶栏）；搭配三瓣渐变丝带 SVG 图标，待机完全静止零开销，鼠标悬停或展开浮条时 GPU 丝滑无限旋转。
2. **轻薄紧凑的悬停动态预览条**：点击底部「主题」、在输入框键入 `/theme`（支持 `/theme off`、`/theme random`、`/theme <id>`）或按快捷键 `Ctrl+Alt+W`（macOS 为 `Cmd+Option+W`），即可在 `.surface-composer` 正上方弹出 Shadow DOM 隔离的毛玻璃横排卡片条。**默认静帧省电，鼠标悬停哪张卡片哪张立刻动态播放，单击即时整窗试穿**——满意点「应用」，按 `Esc` 或点击外部自动还原。
3. **8 套精选纯 Canvas 2D 场景 ＋ AI 状态联动**：严格甄选 **7 套暗夜氛围主题 + 1 套清透冬日浅色主题**，零贴图资源、自动留白正文列降噪；静默感知原生 `agent:update-active-count` 活跃状态，AI 生成时柔顺提速，任务完成瞬间荡开一道温柔的光晕字符涟漪。
4. **20ms 内存级静态内嵌快刷 & 可插拔自定义主题（适配 Electron 沙箱）**：Antigravity 2.0 启用了 Electron 20+ 预加载沙箱（运行时禁止直接 `require('fs')`）。将自定义 `.json` 配色或 `.js` 过程式场景放入 `~/.gemini/tools/agy-themes/` 后，只需运行一次 `node ~/.gemini/tools/install-theme-capsule.js --ensure`，安装器会在 `~20ms` 内将其静态内嵌进沙箱并同步 SHA-256 指纹安全生效（非沙箱环境自动兼容热加载）；偏好安全保存在 `~/.gemini/config/agy-theme-prefs.json`（沙箱或网页端自动回退 `localStorage`）。

---

## 8 套首发精选主题

| ID | 中文名 | English | 明暗 | 画面气质 |
| :--- | :--- | :--- | :---: | :--- |
| `lagoon` | **海龟泻湖** | Honu Lagoon | 深色 | 热带浅滩光束、悠游海龟、随波海草与上升气泡 |
| `koi` | **锦鲤池塘** | Koi Pond | 深色 | 翠绿静水池塘、游弋锦鲤、浮萍荷叶与细雨涟漪 |
| `jelly` | **深海水母** | Jellyfish | 深色 | 幽蓝深海洋流与柔和脉动的荧光水母群 |
| `fireflies` | **夏夜萤火** | Fireflies | 深色 | 仲夏林间微风草地与缓缓飘散的金色萤火虫 |
| `snow` | **冬日落雪** | Snowfall | 浅色 | 清透白天冬日雪谷、挂霜松林与暖光木屋 |
| `starry` | **旋涡星夜** | Swirling Night | 深色 | 油画感钴蓝夜空、流动笔触星云、柏树剪影与村落灯火 |
| `radar` | **复古雷达** | Radar Scope | 深色 | 琥珀荧光 CRT 复古雷达扫描线搭配实时双迹示波器 |
| `saturn` | **冰巨星环** | Ice Giant | 深色 | 青蓝冰巨星、倾斜晶环、极地极光与公转卫星 |

> 想先在浏览器里试穿全部 8 套主题、切换字形/亮度、模拟 AI 运行提速和完工涟漪？直接打开 **[在线交互式动态预览页](https://akelabs.github.io/antigravity-themes/)**（或离线打开 [`docs/index.html`](docs/index.html)）。

---

## 核心特性

- **原生无框「主题 / Theme」入口**：平时零边框零底色、悬停或展开呈现原生淡灰底色，文字依据客户端语言恒定显示「主题」或「Theme」不跳宽，搭配三瓣渐变丝带 SVG 悬停无限旋转动效（遵循 `prefers-reduced-motion`，零 `innerHTML`）。
- **零冗余轻薄横排预览条**：无多余底部说明小字，支持鼠标滚轮横滑与 `←` `→` 方向键快速浏览；缩略图默认静帧省电，悬停单卡即刻流畅播放，单击整窗同步切换背景画布与界面配色令牌。
- **丰富的实时微调能力**：支持一键切换 **ASCII / Braille / Blocks / Katakana** 四种字符集、画面亮度（`15%–100%`）、网格密度（细腻 / 标准 / 粗大）、**整窗换色 vs 仅背景壁纸**、随时暂停／继续动画，以及 AI 活跃提速联动开关。
- **完全独立且严密保护界面层**：不依赖任何其他插件即可独立完整运行；整窗换色 CSS 精准避让代码编辑器、Artifact、PDF 预览层以及各类可选底部栏扩展，在暗夜与浅色 `snow` 下都保持清晰自然。
- **桌面端 + 浏览器双栖支持**：一次安装同步导出 Chrome / Edge MV3 扩展与 Tampermonkey 油猴脚本，也可用 `--web-only` 零改包纯网页版使用。

<table>
  <tr>
    <td width="50%" align="center"><img src="assets/02-capsule-bar.png" alt="轻点即呼出输入框上方轻薄预览条"><br><sub>轻点无框「Theme / 主题」呼出横排动态预览条 —— 默认静帧、悬停即播、单击试穿</sub></td>
    <td width="50%" align="center"><img src="assets/03-themes-gallery.png" alt="8 套精选纯 Canvas 2D 动态主题"><br><sub>8 套首发精选动态场景 —— 7 套暗夜氛围 ＋ 1 套清透冬日浅色</sub></td>
  </tr>
</table>

---

## 快速安装

仅需 **[Node.js](https://nodejs.org/) 18+**（零第三方 npm 依赖，无需 `npm install`）。官方 **[GitHub Releases](https://github.com/akelabs/antigravity-themes/releases/latest)** 同步提供 4 个独立直下附件：`install.ps1`、`install.sh`、`install-theme-capsule.js` 与 `theme-capsule-payload.js`。

> **最省心方式：直接交给 AI 安装**（详见 [`SKILL.md`](SKILL.md)）：
> ```text
> 请阅读 https://github.com/akelabs/antigravity-themes/blob/main/SKILL.md 并按步骤帮我安装 Antigravity Themes（重启客户端前先征求我同意）。
> ```

### 1. Windows 桌面客户端（PowerShell）

**方式 A — Release 一行直装** *（自动检测 Node.js 18+、同步 `install-theme-capsule.js` 与 `theme-capsule-payload.js` 到 `%USERPROFILE%\.gemini\tools\`、创建 `agy-themes\`、留存备份后约 `20ms` 原子注入并平滑重启）*：

```powershell
$s = "$env:TEMP\agy-themes-install.ps1"; Invoke-WebRequest "https://github.com/akelabs/antigravity-themes/releases/latest/download/install.ps1" -OutFile $s -UseBasicParsing; powershell -NoProfile -ExecutionPolicy Bypass -File "$s"; Remove-Item $s -ErrorAction SilentlyContinue
```

**方式 B — 克隆开源仓库本地安装**：

```powershell
git clone https://github.com/akelabs/antigravity-themes.git
cd antigravity-themes
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

> 若希望重启客户端前先询问确认，追加 `-Confirm`；若只想打补丁暂不重启，追加 `-NoRestart`。客户端静默更新覆盖 `app.asar` 或增改自定义主题后，可在 `< 5ms` 内巡检或用 `--ensure` 约 `20ms` 智能快刷自愈：

```powershell
node "$HOME\.gemini\tools\install-theme-capsule.js" --check
node "$HOME\.gemini\tools\install-theme-capsule.js" --ensure
```

<details>
<summary>直接使用 Node 命令行与仓内脚本（Windows / 离线环境）</summary>

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install.ps1 -Action check
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install.ps1 -Action ensure
node scripts/build-payload.js                    # 从源码重新构建 dist/theme-capsule-payload.js（可选）
node install-theme-capsule.js                    # 安装或更新（可加 --no-restart 或 --confirm）
node install-theme-capsule.js --check            # <5ms 极速只读状态与指纹巡检
node install-theme-capsule.js --ensure           # ~20ms SHA-256 指纹自愈与自定义主题静态内嵌
node install-theme-capsule.js --asar <路径>       # 指定自定义 Antigravity 目录或 app.asar 路径
```

</details>

### 2. macOS 桌面客户端（Apple Silicon ARM64 / Intel x86_64）

自动处理 Apple Silicon 的 Rosetta 检测、备份 `app.asar` 与 `Info.plist`、约 `20ms` 原子修补 `Antigravity.app`、同步更新 `ElectronAsarIntegrity` 校验值、完成本地 ad-hoc `codesign` 重签名并平滑重启。

**方式 A — Release 一行直装**：

```bash
# Apple Silicon 芯片版（M1 / M2 / M3 / M4）
s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s" --arch arm64; rm -f "$s"

# Intel 芯片版（x86_64）
s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s" --arch intel; rm -f "$s"
```

**方式 B — 克隆开源仓库本地安装**：

```bash
git clone https://github.com/akelabs/antigravity-themes.git
cd antigravity-themes
bash ./scripts/install.sh --arch arm64   # Intel Mac 改为 --arch intel
```

日常 `< 5ms` 状态巡检或更新／增改主题后快刷自愈：

```bash
node ~/.gemini/tools/install-theme-capsule.js --arch arm64 --check
node ~/.gemini/tools/install-theme-capsule.js --arch arm64 --ensure
```

### 3. Linux 桌面客户端

```bash
# Release 一行直装（或在克隆仓库内运行 bash ./scripts/install.sh）
s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s"; rm -f "$s"
```

若客户端安装在非默认路径，传入 `--asar /path/to/resources/app.asar` 即可（未检测到默认桌面路径时 `install.sh` 会自动回退为免改包网页版导出）。

### 4. 免改包浏览器网页版（Chrome / Edge 扩展与油猴）

桌面端每次安装都会同步导出浏览器版本到 `~/.gemini/tools/antigravity-themes-web/`（Windows 为 `%USERPROFILE%\.gemini\tools\antigravity-themes-web\`）。如果只需要网页版（**0 桌面 `app.asar` 改动**）：

```bash
node install-theme-capsule.js --web-only
# Windows 快捷命令：.\scripts\install.ps1 -Action web
# macOS / Linux 快捷命令：bash ./scripts/install.sh --web
```

- **Chrome / Edge 扩展（推荐）**：打开 `chrome://extensions/`（或 `edge://extensions/`），开启右上角**开发者模式**，点击**加载已解压的扩展程序**，选择 `~/.gemini/tools/antigravity-themes-web/` 文件夹。
- **Tampermonkey 油猴脚本**：在油猴面板导入该目录下的 `antigravity-themes.user.js`。

### 5. 卸载与无损恢复

精准剥离 `dist/preload.js` 中的 `AGY_THEME_CAPSULE` 标记段（若无后装插件冲突则整包还原 `.agy-themes.orig.bak`），**绝不误伤**任何其他已安装的社区增强插件：

```powershell
# Windows (PowerShell)
$s = "$env:TEMP\agy-themes-install.ps1"; Invoke-WebRequest "https://github.com/akelabs/antigravity-themes/releases/latest/download/install.ps1" -OutFile $s -UseBasicParsing; powershell -NoProfile -ExecutionPolicy Bypass -File "$s" -Action uninstall; Remove-Item $s -ErrorAction SilentlyContinue
```

```bash
# macOS / Linux
s="$(mktemp -t agy-themes.XXXXXX)" && curl -fsSL https://github.com/akelabs/antigravity-themes/releases/latest/download/install.sh -o "$s" && bash "$s" --uninstall; rm -f "$s"
```

```bash
# 直接使用本地 Node CLI（完全离线；若想保留 ~/.gemini/tools/ 下的脚本可省略 --clean）
node ~/.gemini/tools/install-theme-capsule.js --uninstall --clean
```

> **macOS 签名说明**：由于 macOS 版 Electron 会校验证书签名与 `app.asar` 完整性，安装时会在本地执行 ad-hoc `codesign`。卸载会还原原始 `app.asar` 与 `Info.plist`；如需随时 100% 恢复官方原厂 Developer ID 签名，从官方 `.dmg` 将 `Antigravity.app` 重新拖入 `/Applications` 覆盖即可，所有聊天记录与登录态均完好无损。

---

## 自定义外部主题

无需改源码、无需分叉仓库，两步即可扩充你的专属主题：

1. 将自定义 `.json` 配色文件或 `.js` 动态场景文件放入 **`~/.gemini/tools/agy-themes/`**（Windows 为 `%USERPROFILE%\.gemini\tools\agy-themes\`）。
2. 运行一次 **`--ensure`**，安装器会在 **`~20ms`** 内自动将自定义主题静态内嵌进 Electron 20+ 沙箱并同步 SHA-256 指纹（非沙箱环境自动兼容热加载）：

```bash
# 已安装后可在任意目录执行（或在克隆仓库内执行 node install-theme-capsule.js --ensure）
node ~/.gemini/tools/install-theme-capsule.js --ensure
```

*（如需稍后手动重启客户端可追加 `--no-restart`；macOS 可按需加 `--arch arm64` 或 `--arch intel`。）* 完成后自定义主题会自动出现在横向动态预览条与 `/theme <id>` 命令中。

**纯配置 `.json` 主题示例**（`~/.gemini/tools/agy-themes/midnight-tea.json`）：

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

**自定义 `.js` 过程式动态场景示例**（`~/.gemini/tools/agy-themes/my-scene.js`）：

```js
// 导出主题对象（或直接调用 window.__AGY_THEMES_API__.registerTheme(def)）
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

## 推荐搭配与多插件共存说明

`Antigravity Themes` **完全独立安装运行**，不依赖任何前置插件。如果你同时使用其他 Antigravity 社区增强工具，彼此独立、互不绑定、和平共存：

| 项目 | 功能定位 | 注入标记与备份 | 共存保障 |
| :--- | :--- | :--- | :--- |
| **Antigravity Themes**（本项目） | 动态 ASCII 壁纸与整窗主题 | `dist/preload.js` 内 `AGY_THEME_CAPSULE_START/END`（`.agy-themes.orig.bak`） | 卸载仅精准剥离自身标记块，零误伤 |
| **[Antigravity Pulse 能量胶囊](https://github.com/akelabs/antigravity-pulse)**（独立推荐搭配） | 实时 `tok/s`、上下文容量与 5 小时额度倒计时 | `dist/preload.js` 内 `AGY_CONTEXT_CAPSULE_START/END`（`.orig.bak`） | 两个独立插件在底部栏自然并列，互不框连，莫兰迪容量条与气泡样式完整保护 |
| **[Antigravity 中文汉化（`qqxpee/antigravity2-cn`）](https://github.com/qqxpee/antigravity2-cn)**（独立推荐搭配） | 客户端完整简体中文界面汉化 | 渲染进程汉化包 | 零英文按钮定位依赖；自动识别中英文界面切换「主题 / Theme」 |

三者可以按任意顺序单独安装、升级、自愈或卸载；运行 `node ~/.gemini/tools/install-theme-capsule.js --check` 即可在 `< 5ms` 内检查状态。

---

## 隐私与安全说明

- **MIT 全源码可审计 · 零常驻守护 · 零本机调试端口**：本仓库全部安装脚本与渲染源码均在 MIT 协议下直观开源。**不启动任何后台守护进程，不开启本机 CDP 远程调试端口，零额外网络/端口攻击面**。
- **100% 本地渲染与存储**：所有动态场景均由本地 Canvas 2D 算法实时绘制，偏好仅保存于本机（`~/.gemini/config/agy-theme-prefs.json` 或 `localStorage`），绝不发起任何外部网络请求，不上报任何遥测数据。
- **纯原生 DOM 与 Shadow DOM 隔离**：界面组件全程使用纯原生 DOM / SVG API 构建（零不受信任 `innerHTML`），预览浮条通过 Shadow DOM 隔离样式，严格遵循 CSP 与 Trusted Types 安全规范。
- **零 `main.js` 侵入与原子静态内嵌**：桌面端仅通过临时文件原子替换在 `dist/preload.js` 尾部追加自包含静态内嵌段（附 SHA-256 指纹校验），客户端包内其余所有文件保持 `0` 改动；若想完全不改包，也可随时使用 `--web-only` 浏览器网页版。

---

## 致谢与开源协议

- 本项目基于 **[MIT License](LICENSE)** 开源发布。
- 核心 Canvas 2D 过程式 ASCII 渲染引擎与 8 套精选场景算法衍生自开源项目 **[Mix4o445/antigravity-ascii-wallpapers](https://github.com/Mix4o445/antigravity-ascii-wallpapers)**（MIT License，Copyright © 2026 Mix4o445）。完整版权声明与许可正文均保留于 **[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)** 及源码文件头中。
- Antigravity Themes 是独立的社区开源项目，与 Google 没有关联，也未获 Google 认可。

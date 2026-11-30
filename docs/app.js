/*
 * Antigravity Themes — Interactive Showcase & Antigravity 2.0 Simulator Controller
 * Pure DOM construction, zero external dependencies, offline & GitHub Pages ready.
 */
(function () {
  'use strict';

  var engineApi = window.__AGY_SHOWCASE_ENGINE__;
  if (!engineApi || !Array.isArray(engineApi.themes) || !engineApi.drawAsciiScene) {
    return;
  }

  var THEMES = engineApi.themes;
  var drawAsciiScene = engineApi.drawAsciiScene;
  var THEME_BY_ID = Object.create(null);
  for (var ti = 0; ti < THEMES.length; ti++) {
    THEME_BY_ID[THEMES[ti].id] = THEMES[ti];
  }

  var reducedMotionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  var I18N = {
    en: {
      brandName: 'Antigravity Themes',
      navSimulator: 'Live Simulator',
      navThemes: '8 Curated Themes',
      navWhy: 'Why Client-Native',
      navInstall: 'Quick Start',
      navCustom: 'Custom Themes',
      langToggle: '中文',
      heroEyebrow: 'Standalone Client-Native Theme Plugin for Google Antigravity 2.0',
      heroTitle: 'Antigravity Themes',
      heroSubtitleA: 'Animated ASCII wallpapers',
      heroSubtitleMid: ' and ',
      heroSubtitleB: 'full-window themes',
      heroSubtitleEnd: ' for Google Antigravity 2.0 — native, frameless, and one click away.',
      heroZero: 'MIT full-source open · 0 background daemons · 0 local CDP/debug ports · 0 main-process patches · 0 network requests',
      badgeLicense: 'MIT (Full Source)',
      badgeThemes: '8 curated + custom',
      ctaTrySim: 'Try Live Simulator',
      ctaInstall: 'AI One-Click / Quick Install',
      simAgentRunning: 'Agent running · 1.8× speed',
      simSidebarTitle: 'Conversations',
      simChat1: 'Theme strip live preview',
      simChat2: 'Refactor scene-core canvas',
      simChat3: 'Verify companion coexistence',
      simTipHeading: 'Interactive Tips',
      simTipBody: 'Click Theme below, press Ctrl+Alt+W, or type /theme snow in the composer.',
      simUserMsg:
        'Show me how the frameless Theme button switches animated themes live — completely standalone and peaceful beside optional companion plugins.',
      simAssistantSub: 'Calm text column · Full-window tokens synced',
      simAssistantText:
        'Antigravity Themes mounts a native frameless Theme button inside .agy-composer-footer with zero dependencies on any other plugin. Click Theme below (or type /theme) to open the hover-to-animate strip right above the composer — hover any card to animate, click to live-preview, then Apply or press Esc to revert.',
      simCodeComment: '// Drop .json/.js into ~/.gemini/tools/agy-themes/ & run --ensure (~20ms)',
      inputPlaceholder: 'Ask anything, @ to mention, /theme to switch themes',
      themeBtnLabel: 'Theme',
      themeBtnTooltipPrefix: 'Theme: ',
      offTooltipName: 'Original',
      stripLiveBadge: 'Live Preview',
      btnCustomize: 'Customize',
      btnCancel: 'Cancel (Esc)',
      btnApply: 'Apply',
      tweakGlyphs: 'Glyph Set',
      tweakBrightness: 'Brightness',
      tweakDensity: 'Density',
      scaleFine: 'Fine',
      scaleNormal: 'Normal',
      scaleChunky: 'Chunky',
      chipFullWindow: 'Full-Window Recolor',
      chipWallpaperOnly: 'Wallpaper Only',
      chipAiBoost: 'AI Running Boost',
      chipRipple: 'Trigger Completion Ripple',
      chipPause: 'Pause Motion',
      chipPlay: 'Resume Motion',
      offTitle: 'Original (Off)',
      offShort: 'Theme',
      modeDark: 'Dark',
      modeLight: 'Light',
      modeOff: 'Default',
      modeTagFull: 'Full Window',
      modeTagBg: 'Wallpaper Only',
      modeTagOff: 'Original UI',
      pulseUsed: '12.1% used',
      pulseCtxUsed: 'Context Used',
      pulseRemaining: 'Remaining Capacity',
      pulseSpeed: 'Generation Speed',
      pulseCache: 'Prompt Cache Hit',
      pulseQuota: '5h Remaining Quota',
      turboLabel: 'Turbo',
      scOpenStrip: 'Open Theme Strip (/theme)',
      scCloseStrip: 'Close Theme Strip',
      scAiRunning: 'Simulate AI Running Boost',
      scAiStop: 'Stop AI Boost',
      scRipple: 'Fire Completion Ripple',
      scLightSnow: 'Preview Daylight Theme (Snowfall)',
      scRecolor: 'Toggle: Full Window / Wallpaper Only',
      scPause: 'Pause Animation',
      scResume: 'Resume Animation',
      themesEyebrow: '8 Curated Worlds',
      themesTitle: 'Crafted for focus — 7 dark scenes & 1 daylight scene',
      themesDesc:
        'Rendered live with pure procedural Canvas 2D ASCII engines. Static by default to save power; hover any card to watch it come alive, or click to load it directly into the simulator above.',
      galleryTry: 'Preview above ↑',
      galleryActive: 'Active now',
      whyEyebrow: 'MIT Open Source · Client-Native Architecture',
      whyTitle: 'Full-source transparent. Zero daemons. Zero debug ports.',
      whyDesc:
        'Every line of source code is openly auditable under MIT — zero background daemons, zero local CDP remote-debugging ports, zero main-process patching, and zero network requests. Works 100% standalone inside .agy-composer-footer and coexists peacefully with independent plugins like Antigravity Pulse and antigravity2-cn.',
      cmpColDim: 'Dimension',
      cmpColOther: 'Main-Process Mods / Background CDP Daemons',
      cmpColOurs: 'Antigravity Themes (MIT · Client-Native)',
      cmpR1K: 'Security & Footprint',
      cmpR1A: 'Patches main.js or opens local CDP debug ports with resident background daemons',
      cmpR1B: 'MIT full source · 0 daemons · 0 debug ports · ~20ms preload static embed + .orig.bak',
      cmpR2K: 'Trigger & UX',
      cmpR2A: 'Hidden behind English-only topbar selectors or cluttered sidebars',
      cmpR2B: 'Native frameless h-7 Theme button + hover-to-animate strip above composer + /theme',
      cmpR3K: 'Rendering & Power',
      cmpR3A: 'Heavy video loops, WebGL leaks, or 50 bundled unused scenes',
      cmpR3B: '8 curated pure Canvas 2D scenes · static thumbnails · calm text column',
      cmpR4K: 'Coexistence',
      cmpR4A: 'Overwrites preload hooks or breaks Morandi capsule colors',
      cmpR4B: 'Independent markers · 100% compatible with Pulse & antigravity2-cn',
      cmpR5K: 'Extensibility',
      cmpR5A: "Manual repatching or silent failures inside Electron's preload sandbox",
      cmpR5B: 'Drop .json / .js into ~/.gemini/tools/agy-themes/ → ~20ms --ensure static embed',
      pil1T: 'Hover-to-Animate Strip',
      pil1P:
        'Inspired by Claude Code /theme: opens right above the composer in isolated Shadow DOM, stays static until hovered, previews full-window on click, and reverts instantly on Esc.',
      pil2T: 'Agent-Reactive Motion',
      pil2P:
        'Listens quietly to active agent activity: smoothly accelerates scene flow while AI works and sweeps a luminous completion ripple across the window when a run finishes.',
      pil3T: 'MIT Open Source · Zero Daemons',
      pil3P:
        '100% auditable source with zero local CDP debug ports, zero innerHTML, and zero network calls. Ships with a zero-dependency Node installer plus zero-patch Chrome/Edge MV3 & Tampermonkey exports.',
      installEyebrow: 'Quick Start',
      installTitle: 'AI one-click prompt, ~20ms desktop patch, or zero-patch web extension.',
      installDesc:
        'Copy one sentence to let your AI assistant follow SKILL.md, export a zero-patch browser extension without touching app.asar, or run the Node.js 18+ installer with automatic backup and SHA-256 --ensure self-healing.',
      tabAi: 'AI One-Click (SKILL.md)',
      tabWeb: 'Zero-Patch Web Extension',
      tabManage: 'Check, --ensure & Uninstall',
      instAiNote:
        'Paste this prompt into Antigravity, Claude Code, Codex, or any terminal-capable AI assistant — it reads the official deployment contract, detects your OS/chip, and asks before restarting Antigravity:',
      aiPromptHead: 'AI One-Click Prompt (Antigravity / Claude Code / Codex)',
      cmdAiPrompt:
        'Read https://github.com/akelabs/antigravity-themes/blob/main/SKILL.md and follow it to install Antigravity Themes for my OS (ask for my confirmation before restarting Antigravity).',
      webCodeHead: 'Zero-Patch Web Client (--web-only)',
      instWinNote:
        'Run the one-line Release installer in PowerShell (or clone the repo and run .\\scripts\\install.ps1; supports -Action install / check / ensure / uninstall / web and -Confirm / -NoRestart):',
      instMacNote:
        'Atomically patches Antigravity.app in ~20ms, updates ElectronAsarIntegrity in Info.plist, applies local ad-hoc codesign, and restarts cleanly (supports --check / --ensure / --uninstall / --web / --no-restart):',
      instLinuxNote:
        'Detects standard Linux Antigravity installations automatically (falls back to --web-only if not found), or pass --asar <path> for custom installs:',
      instWebNote:
        'Never touches desktop app.asar — exports a ready-to-load Chrome / Edge MV3 extension and Tampermonkey userscript to ~/.gemini/tools/antigravity-themes-web/:',
      instManageNote:
        'Verify status & SHA-256 fingerprint in < 5ms, run --ensure (~20ms) after Antigravity updates or custom theme edits, or cleanly uninstall without touching Pulse or antigravity2-cn:',
      customEyebrow: 'Extensible By Design',
      customTitle: 'Add your own theme in 30 seconds',
      customDesc:
        "No fork or source edits needed. Drop a .json palette or custom .js procedural scene into your local themes directory and run --ensure (~20ms static embed for Electron's preload sandbox).",
      cs1T: '1. Create a file in ~/.gemini/tools/agy-themes/',
      cs1P: 'Save a declarative .json palette (auto-paired with the built-in ambient engine) or a full .js procedural scene exporting createScene(helpers).',
      cs2T: '2. Run --ensure (~20ms Sandbox-Safe Refresh)',
      cs2P: "Run node ~/.gemini/tools/install-theme-capsule.js --ensure (or install.ps1 -Action ensure / install.sh --ensure). It hashes and statically embeds your themes into Electron's sandboxed preload in ~20ms (non-sandboxed environments also auto hot-load).",
      cs3T: '3. Pick it right from the Theme Strip',
      cs3P: 'Your custom theme immediately appears alongside the 8 curated worlds in the horizontal thumbnail strip and via /theme <id>.',
      footerCredit: 'Procedural ASCII scene algorithms derived from',
      copyLabel: 'Copy',
      copiedLabel: 'Copied',
      toastApplied: 'Applied theme: ',
      toastReverted: 'Cancelled — reverted to ',
      toastRipple: 'Agent finished — completion ripple triggered',
      toastUnknown: 'Unknown theme. Try /theme lagoon, /theme snow, /theme random, or /theme off'
    },
    zh: {
      brandName: 'Antigravity 主题',
      navSimulator: '交互模拟器',
      navThemes: '8 套精选主题',
      navWhy: '纯客户端架构',
      navInstall: '快速安装',
      navCustom: '自定义主题',
      langToggle: 'English',
      heroEyebrow: '专为 Google Antigravity 2.0 打造的独立原生主题插件',
      heroTitle: 'Antigravity Themes',
      heroSubtitleA: '动态 ASCII 字符画壁纸',
      heroSubtitleMid: '与',
      heroSubtitleB: '整窗氛围换色',
      heroSubtitleEnd: '，专为 Google Antigravity 2.0 打造 — 原生无框入口，轻点即切换。',
      heroZero: 'MIT 全源码开放 · 0 后台常驻进程 · 0 本机调试端口 · 0 主进程侵入 · 0 外部网络请求',
      badgeLicense: 'MIT 全源码开放',
      badgeThemes: '8 套精选 + 可扩展',
      ctaTrySim: '体验交互模拟器',
      ctaInstall: 'AI 一键装 / 快速安装',
      simAgentRunning: 'AI 运行中 · 1.8× 提速',
      simSidebarTitle: '历史会话',
      simChat1: '主题预览条实时体验',
      simChat2: '优化 scene-core 画布渲染',
      simChat3: '验证独立运行与多插件共存',
      simTipHeading: '动手试试看',
      simTipBody: '点下方「主题」按钮、按 Ctrl+Alt+W，或在输入框键入 /theme snow 回车。',
      simUserMsg: '给我演示下底部无框「主题」按钮如何独立切换动态主题，并与可选社区插件自然并列。',
      simAssistantSub: '正文列留白降噪 · 整窗配色令牌同步',
      simAssistantText:
        'Antigravity Themes 可完全独立安装运行，在 .agy-composer-footer 原生挂载透明无框的「主题」按钮（自动跟随界面语言固定文字，不依赖其他插件）。点击下方「主题」（或输入 /theme）即可在输入框上方弹出横向动态预览条，悬停即播、单击整窗试穿，确认点「应用」或按 Esc 一键还原。',
      simCodeComment: '// 将 .json/.js 放入 ~/.gemini/tools/agy-themes/ 后运行 --ensure（约 20ms 快刷）',
      inputPlaceholder: '随便问点什么，@ 引用，输入 /theme 切换主题',
      themeBtnLabel: '主题',
      themeBtnTooltipPrefix: '主题：',
      offTooltipName: '原厂默认',
      stripLiveBadge: '实时试穿',
      btnCustomize: '微调',
      btnCancel: '取消 (Esc)',
      btnApply: '应用',
      tweakGlyphs: '字符集',
      tweakBrightness: '画面亮度',
      tweakDensity: '网格密度',
      scaleFine: '细腻',
      scaleNormal: '标准',
      scaleChunky: '粗大',
      chipFullWindow: '整窗换色',
      chipWallpaperOnly: '仅背景壁纸',
      chipAiBoost: 'AI 运行提速',
      chipRipple: '触发完工涟漪',
      chipPause: '暂停动效',
      chipPlay: '继续播放',
      offTitle: '原厂默认 (Off)',
      offShort: '主题',
      modeDark: '深色',
      modeLight: '浅色',
      modeOff: '默认',
      modeTagFull: '整窗换色',
      modeTagBg: '仅壁纸',
      modeTagOff: '原厂界面',
      pulseUsed: '12.1% 已用',
      pulseCtxUsed: '当前上下文占用',
      pulseRemaining: '剩余可用容量',
      pulseSpeed: '输出生成速度',
      pulseCache: 'Prompt 缓存命中率',
      pulseQuota: '5 小时剩余额度',
      turboLabel: '极速',
      scOpenStrip: '打开主题预览条 (/theme)',
      scCloseStrip: '收起主题预览条',
      scAiRunning: '模拟 AI 运行提速',
      scAiStop: '停止 AI 提速',
      scRipple: '触发任务完工涟漪',
      scLightSnow: '试穿浅色主题 (冬日落雪)',
      scRecolor: '切换：整窗换色 / 仅背景壁纸',
      scPause: '暂停动画',
      scResume: '继续动画',
      themesEyebrow: '8 套首发精选场景',
      themesTitle: '7 套深邃暗夜 + 1 套清透冬日浅色',
      themesDesc:
        '全部由纯 Canvas 2D 过程式算法实时绘制。默认静帧零负担，鼠标悬停任意卡片立刻动态播放，点击即可直接载入上方模拟器整窗体验。',
      galleryTry: '在上方试穿 ↑',
      galleryActive: '当前已启用',
      whyEyebrow: 'MIT 源码透明 · 纯客户端原生架构',
      whyTitle: '全源码直观可审计 · 零后台守护 · 零本机调试端口',
      whyDesc:
        'MIT 完整开源，主干全部源码可直接审计；零后台常驻进程、零本机 CDP 远程调试端口、零 main.js 侵入、零外部联网。可完全独立安装在 .agy-composer-footer，并与 Antigravity Pulse 能量胶囊、antigravity2-cn 中文汉化等独立插件和平共存。',
      cmpColDim: '对比维度',
      cmpColOther: '常规主进程改包 / 后台 CDP 守护',
      cmpColOurs: 'Antigravity Themes（MIT 源码透明 · 纯客户端原生）',
      cmpR1K: '透明安全与侵入度',
      cmpR1A: '修改 main.js，或开启本机 CDP 远程调试口＋长期后台常驻守护',
      cmpR1B: 'MIT 全源码可审计 · 0 守护 · 0 调试端口 · ~20ms preload 静态内嵌 + .orig.bak',
      cmpR2K: '呼出与交互',
      cmpR2A: '依赖英文顶栏按钮定位或笨重侧边栏列表',
      cmpR2B: '原生无框「主题 / Theme」按钮 + 输入框上方动态横排条 + /theme',
      cmpR3K: '渲染与功耗',
      cmpR3A: '重视频循环或打包 50 套冗余场景拖慢启动',
      cmpR3B: '精选 8 套纯 Canvas 2D 算法 · 缩略图默认静帧 · 正文列自动降噪',
      cmpR4K: '多插件共存',
      cmpR4A: '覆盖已有 preload 钩子或污染能量胶囊莫兰迪色条',
      cmpR4B: '独立起止标记 · 与能量胶囊与 antigravity2-cn 完美共存',
      cmpR5K: '自定义扩展',
      cmpR5A: '每次改主题都要手动重打整包，或在 Electron 沙箱下运行时读取失效',
      cmpR5B: '放入 ~/.gemini/tools/agy-themes/ → 跑一次 --ensure 20ms 静态内嵌生效',
      pil1T: '输入框上方悬停动态预览条',
      pil1P:
        '致敬 Claude Code /theme 体验：Shadow DOM 样式隔离浮条，默认静帧省电、悬停哪张动哪张、单击整窗实时预览，按 Esc 秒速还原。',
      pil2T: 'AI 运行状态联动与完工涟漪',
      pil2P:
        '静默感知 Agent 活跃状态：AI 思考与写代码时画面柔顺提速，任务完成瞬间向四周荡开一道温柔的字符涟漪。',
      pil3T: 'MIT 全源码透明 · 零守护零端口',
      pil3P:
        '全部源码在 MIT 下直观可审计，零后台常驻进程、零本机 CDP 调试端口、零 innerHTML 与零外联；支持零依赖桌面安装器与免改包 Chrome / Edge MV3 扩展导出。',
      installEyebrow: '快速安装',
      installTitle: 'AI 一句口令 · 20ms 桌面注入 · 免改包网页扩展',
      installDesc:
        '复制一句话让 AI 按 SKILL.md 自动部署，或导出免改包浏览器扩展完全不碰 app.asar，也支持 Node.js 18+ 桌面一行安装与 SHA-256 指纹自愈。',
      tabAi: 'AI 一键安装 (SKILL.md)',
      tabWeb: '免改包网页扩展',
      tabManage: '巡检 · --ensure · 卸载',
      instAiNote:
        '把下面这句口令复制发给 Antigravity、Claude Code、Codex 或任意终端 AI 助手，它会自动读取官方契约、识别系统与芯片架构，并在重启前先征求你同意：',
      aiPromptHead: 'AI 一键安装口令（复制即用 · Antigravity / Claude Code / Codex）',
      cmdAiPrompt:
        '请阅读 https://github.com/akelabs/antigravity-themes/blob/main/SKILL.md 并按步骤帮我安装 Antigravity Themes（重启客户端前先征求我同意）。',
      webCodeHead: '免改包浏览器网页版（--web-only，不碰 app.asar）',
      instWinNote:
        '在 PowerShell 中运行 Release 一行安装命令（或在克隆仓内运行 .\\scripts\\install.ps1；支持 -Action install / check / ensure / uninstall / web 及 -Confirm / -NoRestart）：',
      instMacNote:
        '约 20ms 原子修补 Antigravity.app、同步 Info.plist 中的 ElectronAsarIntegrity 并执行本地 ad-hoc 重签名（支持 --check / --ensure / --uninstall / --web / --no-restart）：',
      instLinuxNote: '自动识别 Linux 标准安装目录（未找到时自动回退 --web-only），也可传入 --asar <路径> 指定自定义位置：',
      instWebNote:
        '完全不改动桌面端 app.asar，一键导出 Chrome / Edge MV3 扩展与 Tampermonkey 油猴脚本到 ~/.gemini/tools/antigravity-themes-web/：',
      instManageNote:
        '5ms 内巡检安装与 SHA-256 指纹、在升级或增改自定义主题后运行 --ensure（约 20ms）快刷自愈，或无损卸载且完全不影响能量胶囊与汉化：',
      customEyebrow: '可插拔扩展架构',
      customTitle: '30 秒放入你自己的专属主题',
      customDesc:
        '无需改源码、无需分叉仓库。直接把 .json 配色或 .js 过程式场景放进本地目录，运行一次 --ensure 即可约 20ms 静态内嵌进 Electron 沙箱安全生效。',
      cs1T: '1. 在 ~/.gemini/tools/agy-themes/ 新建文件',
      cs1P: '放入纯配置 .json 配色文件（自动匹配内置氛围画布），或放入导出 createScene(helpers) 的 .js 动态场景。',
      cs2T: '2. 运行 --ensure（约 20ms 静态内嵌快刷）',
      cs2P: '运行 node ~/.gemini/tools/install-theme-capsule.js --ensure（或 install.ps1 -Action ensure / install.sh --ensure），约 20ms 将自定义主题静态内嵌进沙箱并更新 SHA-256 指纹（非沙箱环境自动兼容热加载）。',
      cs3T: '3. 在主题预览条里直接点选',
      cs3P: '自定义主题会立刻与 8 套内置精选主题一同出现在横向动态预览条中，并支持 /theme <id> 快捷切换。',
      footerCredit: '过程式 ASCII 场景算法源自',
      copyLabel: '复制',
      copiedLabel: '已复制',
      toastApplied: '已应用主题：',
      toastReverted: '已取消试穿，还原为：',
      toastRipple: 'AI 任务完成 — 已触发完工涟漪',
      toastUnknown: '未找到该主题。试试 /theme lagoon、/theme snow、/theme random 或 /theme off'
    }
  };

  function getUrlParam(name) {
    try {
      return new URLSearchParams(window.location.search).get(name);
    } catch (_e) {
      return null;
    }
  }

  // Application state
  var state = {
    lang: getUrlParam('lang') === 'zh' ? 'zh' : 'en',
    committedTheme: 'lagoon',
    activeTheme: 'lagoon',
    stripOpen: false,
    tweaksOpen: false,
    glyphs: 'ascii',
    intensity: 100,
    scale: 'normal',
    recolor: true,
    reactive: true,
    paused: !!reducedMotionQuery.matches,
    aiRunning: false,
    energy: 0,
    pulse: 0,
    time: 4.2,
    hoveredThumbId: null,
    hoveredGalleryId: null
  };

  var urlTheme = getUrlParam('theme');
  if (urlTheme === 'off' || (urlTheme && THEME_BY_ID[urlTheme])) {
    state.committedTheme = urlTheme;
    state.activeTheme = urlTheme;
  }
  if (getUrlParam('open') === '1') {
    state.stripOpen = true;
  }

  // DOM References
  var simWindow = document.getElementById('sim-window');
  var simCanvas = document.getElementById('sim-canvas');
  var simCtx = simCanvas.getContext('2d', { alpha: false });
  var simConversation = document.getElementById('sim-conversation');
  var simModeTag = document.getElementById('sim-mode-tag');
  var simAgentPill = document.getElementById('sim-agent-pill');
  var simTokSpeed = document.getElementById('sim-tok-speed');
  var pulseTipSpeed = document.getElementById('pulse-tip-speed');
  var simSlashToast = document.getElementById('sim-slash-toast');
  var simInput = document.getElementById('sim-input');
  var simSendBtn = document.getElementById('sim-send-btn');
  var simThemeCapsule = document.getElementById('sim-theme-capsule');
  var simThemeWrap = simThemeCapsule ? simThemeCapsule.parentElement : null;
  var simThemeTooltip = document.getElementById('sim-theme-tooltip');
  var simThemeCapsuleLabel = document.getElementById('sim-theme-capsule-label');
  var simPulseCapsule = document.getElementById('sim-pulse-capsule');

  var themeStrip = document.getElementById('theme-strip');
  var stripDot = document.getElementById('strip-dot');
  var stripHeading = document.getElementById('strip-heading');
  var stripTrack = document.getElementById('strip-track');
  var stripTweaks = document.getElementById('strip-tweaks');
  var btnToggleTweaks = document.getElementById('btn-toggle-tweaks');
  var btnStripCancel = document.getElementById('btn-strip-cancel');
  var btnStripApply = document.getElementById('btn-strip-apply');
  var btnStripPrev = document.getElementById('strip-prev');
  var btnStripNext = document.getElementById('strip-next');

  var segGlyphs = document.getElementById('seg-glyphs');
  var segScale = document.getElementById('seg-scale');
  var rangeIntensity = document.getElementById('range-intensity');
  var intensityVal = document.getElementById('intensity-val');
  var chipRecolor = document.getElementById('chip-recolor');
  var chipReactive = document.getElementById('chip-reactive');
  var chipRipple = document.getElementById('chip-ripple');
  var chipPause = document.getElementById('chip-pause');

  var scOpenStrip = document.getElementById('sc-open-strip');
  var scAiRunning = document.getElementById('sc-ai-running');
  var scRipple = document.getElementById('sc-ripple');
  var scLightSnow = document.getElementById('sc-light-snow');
  var scRecolor = document.getElementById('sc-recolor');
  var scPause = document.getElementById('sc-pause');

  var galleryGrid = document.getElementById('gallery-grid');
  var langToggle = document.getElementById('lang-toggle');
  var langToggleLabel = document.getElementById('lang-toggle-label');

  var thumbCards = new Map();
  var galleryCards = new Map();
  var simWidth = 1000;
  var simHeight = 615;
  var calmBox = null;
  var toastTimer = 0;

  function t(key) {
    var dict = I18N[state.lang] || I18N.en;
    return dict[key] !== undefined ? dict[key] : I18N.en[key] || key;
  }

  function themeName(theme) {
    if (!theme) return t('offTitle');
    return state.lang === 'zh' ? theme.nameZh || theme.name : theme.name;
  }

  function themeShortName(theme) {
    if (!theme) return t('offShort');
    return state.lang === 'zh' ? theme.nameZh || theme.shortNameZh || theme.name : theme.shortName || theme.name;
  }

  function themeDesc(theme) {
    if (!theme) return '';
    return state.lang === 'zh' ? theme.descriptionZh || theme.description : theme.description;
  }

  function showToast(msg) {
    if (!simSlashToast) return;
    simSlashToast.textContent = msg;
    simSlashToast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      simSlashToast.classList.remove('is-visible');
    }, 2400);
  }

  // ---------- Simulator Appearance & Full-Window Recolor ----------

  function applySimulatorTokens() {
    var isOff = state.activeTheme === 'off';
    var theme = isOff ? null : THEME_BY_ID[state.activeTheme] || THEMES[0];
    var full = !isOff && state.recolor;

    simWindow.classList.toggle('is-themed', !isOff);
    simWindow.classList.toggle('is-light', !!(full && theme && theme.light));

    if (isOff || !theme) {
      simWindow.style.removeProperty('--sim-sky');
      simWindow.style.removeProperty('--sim-floor');
      simWindow.style.removeProperty('--sim-chrome');
      simWindow.style.removeProperty('--sim-panel');
      simWindow.style.removeProperty('--sim-card');
      simWindow.style.removeProperty('--sim-fg');
      simWindow.style.removeProperty('--sim-muted');
      simWindow.style.removeProperty('--sim-border');
      simWindow.style.removeProperty('--sim-accent');
      simWindow.style.removeProperty('--sim-composer-bg');
      simWindow.style.removeProperty('--sim-composer-border');
      simWindow.style.removeProperty('--sim-sidebar-bg');
      simWindow.style.removeProperty('--sim-titlebar-bg');
      simWindow.style.removeProperty('--sim-sheet-shadow');
    } else if (!full) {
      // Wallpaper-only mode: keep dark official Antigravity surfaces semi-translucent over live wallpaper
      simWindow.style.setProperty('--sim-sky', theme.sky);
      simWindow.style.setProperty('--sim-floor', theme.floor);
      simWindow.style.setProperty('--sim-chrome', '#131318');
      simWindow.style.setProperty('--sim-panel', '#16161c');
      simWindow.style.setProperty('--sim-card', '#1e1e26');
      simWindow.style.setProperty('--sim-fg', theme.light ? '#1b2b36' : '#f3f4f8');
      simWindow.style.setProperty('--sim-muted', theme.light ? '#425b6e' : '#a7adbd');
      simWindow.style.setProperty('--sim-border', 'rgba(255,255,255,0.14)');
      simWindow.style.setProperty('--sim-accent', theme.accent);
      simWindow.style.setProperty('--sim-composer-bg', 'rgba(22, 22, 29, 0.78)');
      simWindow.style.setProperty('--sim-composer-border', 'rgba(255, 255, 255, 0.16)');
      simWindow.style.setProperty('--sim-sidebar-bg', 'rgba(15, 16, 22, 0.56)');
      simWindow.style.setProperty('--sim-titlebar-bg', 'rgba(15, 16, 22, 0.54)');
      var haloOnly = theme.light ? theme.floor : theme.sky;
      simWindow.style.setProperty(
        '--sim-sheet-shadow',
        '0 0 2px ' + haloOnly + ', 0 0 8px ' + haloOnly
      );
    } else {
      // Full-window recolor mode: mirrors src/theme-capsule-payload.js & ascii-wallpapers.js tokens
      simWindow.style.setProperty('--sim-sky', theme.sky);
      simWindow.style.setProperty('--sim-floor', theme.floor);
      simWindow.style.setProperty('--sim-chrome', theme.chrome);
      simWindow.style.setProperty('--sim-panel', theme.panel);
      simWindow.style.setProperty('--sim-card', theme.card);
      simWindow.style.setProperty('--sim-fg', theme.fg);
      simWindow.style.setProperty('--sim-muted', theme.muted);
      simWindow.style.setProperty('--sim-border', theme.border);
      simWindow.style.setProperty('--sim-accent', theme.accent);
      simWindow.style.setProperty(
        '--sim-composer-bg',
        theme.light
          ? 'color-mix(in srgb, ' + theme.panel + ' 84%, transparent)'
          : 'color-mix(in srgb, ' + theme.panel + ' 76%, transparent)'
      );
      simWindow.style.setProperty(
        '--sim-composer-border',
        'color-mix(in srgb, ' + theme.border + ' 65%, transparent)'
      );
      simWindow.style.setProperty(
        '--sim-sidebar-bg',
        'color-mix(in srgb, ' + theme.chrome + ' 38%, transparent)'
      );
      simWindow.style.setProperty(
        '--sim-titlebar-bg',
        'color-mix(in srgb, ' + theme.chrome + ' 38%, transparent)'
      );
      var halo = theme.light ? theme.floor : theme.sky;
      simWindow.style.setProperty('--sim-sheet-shadow', '0 0 2px ' + halo + ', 0 0 10px ' + halo);
    }

    // Fixed button text ("Theme" / "主题") for constant width; active theme name lives in custom hover tooltip + strip topbar (never native OS title!)
    simThemeCapsule.removeAttribute('title');
    simThemeCapsuleLabel.textContent = t('themeBtnLabel');
    if (simThemeTooltip) {
      simThemeTooltip.textContent = t('themeBtnTooltipPrefix') + (theme ? themeName(theme) : t('offTooltipName'));
    }
    stripHeading.textContent = themeName(theme);
    stripDot.style.background = theme ? theme.accent : '#8a8f9e';
    stripDot.style.boxShadow = theme ? '0 0 8px ' + theme.accent : 'none';

    var glyphLabel = state.glyphs.toUpperCase();
    simModeTag.textContent = isOff
      ? t('modeTagOff')
      : (state.recolor ? t('modeTagFull') : t('modeTagBg')) + ' · ' + glyphLabel;

    updateSelectionHighlights();
    syncControlStates();
    renderSimCanvas();
  }

  function updateSelectionHighlights() {
    thumbCards.forEach(function (entry, id) {
      var selected = id === state.activeTheme;
      entry.btn.classList.toggle('is-selected', selected);
      entry.btn.setAttribute('aria-selected', selected ? 'true' : 'false');
    });

    galleryCards.forEach(function (entry, id) {
      var isCurrent = id === state.activeTheme;
      entry.card.classList.toggle('is-current', isCurrent);
      entry.tryLabel.textContent = isCurrent ? t('galleryActive') : t('galleryTry');
    });
  }

  function syncControlStates() {
    themeStrip.classList.toggle('is-open', state.stripOpen);
    simThemeCapsule.classList.toggle('is-open', state.stripOpen);
    simThemeCapsule.setAttribute('aria-expanded', state.stripOpen ? 'true' : 'false');
    if (simThemeWrap) {
      simThemeWrap.classList.toggle('is-strip-open', state.stripOpen);
    }
    stripTweaks.hidden = !state.tweaksOpen;
    btnToggleTweaks.classList.toggle('is-toggled', state.tweaksOpen);
    btnToggleTweaks.setAttribute('aria-expanded', state.tweaksOpen ? 'true' : 'false');

    segGlyphs.querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.glyph === state.glyphs);
    });
    segScale.querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.scale === state.scale);
    });

    rangeIntensity.value = String(state.intensity);
    intensityVal.textContent = state.intensity + '%';

    chipRecolor.classList.toggle('is-active', state.recolor);
    chipRecolor.textContent = state.recolor ? t('chipFullWindow') : t('chipWallpaperOnly');

    chipReactive.classList.toggle('is-active', state.reactive);
    chipPause.classList.toggle('is-active', state.paused);
    chipPause.textContent = state.paused ? t('chipPlay') : t('chipPause');

    scOpenStrip.textContent = state.stripOpen ? t('scCloseStrip') : t('scOpenStrip');
    scOpenStrip.classList.toggle('is-active', state.stripOpen);

    scAiRunning.textContent = state.aiRunning ? t('scAiStop') : t('scAiRunning');
    scAiRunning.classList.toggle('is-active', state.aiRunning);
    simAgentPill.classList.toggle('is-active', state.aiRunning);

    scLightSnow.classList.toggle('is-active', state.activeTheme === 'snow');
    scRecolor.classList.toggle('is-active', !state.recolor);
    scPause.textContent = state.paused ? t('scResume') : t('scPause');
    scPause.classList.toggle('is-active', state.paused);
  }

  // ---------- Simulator Canvas Sizing & Rendering ----------

  function resizeSimCanvas() {
    var rect = simWindow.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    simWidth = Math.round(rect.width);
    simHeight = Math.round(rect.height);
    simCanvas.width = Math.round(simWidth * dpr);
    simCanvas.height = Math.round(simHeight * dpr);
    simCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var convRect = simConversation.getBoundingClientRect();
    calmBox = {
      l: Math.max(0, Math.round(convRect.left - rect.left - 18)),
      r: Math.min(simWidth, Math.round(convRect.right - rect.left + 18)),
      t: 40
    };
  }

  function renderSimCanvas() {
    if (state.activeTheme === 'off') return;
    var theme = THEME_BY_ID[state.activeTheme];
    if (!theme) return;
    var strength = 0.35 + (0.65 * state.intensity) / 100;
    drawAsciiScene(simCtx, simWidth, simHeight, theme, state.time, strength, calmBox, {
      energy: state.energy,
      pulse: state.pulse,
      glyphs: state.glyphs,
      scale: state.scale
    });
  }

  // ---------- Thumbnail Strip (Static by Default, Hover to Animate!) ----------

  // Full-bleed sentinel calmBox for thumbnails & gallery previews (no dimmed center column)
  var FULL_BLEED_BOX = { l: 99999, r: 99999, t: 0 };

  function drawThumbFrame(entry, timeSec) {
    if (!entry || !entry.canvas || !entry.theme) return;
    var c = entry.canvas;
    drawAsciiScene(
      c.getContext('2d', { alpha: false }),
      c.width,
      c.height,
      entry.theme,
      timeSec,
      1,
      FULL_BLEED_BOX,
      {
        glyphs: state.glyphs,
        scale: 'normal'
      }
    );
  }

  function buildStripCards() {
    stripTrack.textContent = '';
    thumbCards.clear();

    var items = [{ id: 'off', theme: null }].concat(
      THEMES.map(function (th) {
        return { id: th.id, theme: th };
      })
    );

    items.forEach(function (item) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'thumb-card';
      btn.setAttribute('role', 'option');
      btn.setAttribute('data-theme-id', item.id);

      var box = document.createElement('div');
      box.className = 'thumb-canvas-box';

      var canvas = null;
      if (!item.theme) {
        var offArt = document.createElement('div');
        offArt.className = 'thumb-off-art';
        var topRow = document.createElement('span');
        topRow.textContent = 'AGY 2.0';
        var bars = document.createElement('div');
        bars.className = 'thumb-off-bars';
        bars.appendChild(document.createElement('span'));
        bars.appendChild(document.createElement('span'));
        offArt.appendChild(topRow);
        offArt.appendChild(bars);
        box.appendChild(offArt);
      } else {
        canvas = document.createElement('canvas');
        canvas.width = 240;
        canvas.height = 135;
        box.appendChild(canvas);

        var livePill = document.createElement('span');
        livePill.className = 'thumb-live-pill';
        var dot = document.createElement('span');
        dot.className = 'thumb-live-dot';
        var liveTxt = document.createElement('span');
        liveTxt.textContent = 'LIVE';
        livePill.appendChild(dot);
        livePill.appendChild(liveTxt);
        box.appendChild(livePill);
      }

      var meta = document.createElement('div');
      meta.className = 'thumb-meta';
      var nameEl = document.createElement('span');
      nameEl.className = 'thumb-name';
      nameEl.textContent = item.theme ? themeName(item.theme) : t('offTitle');
      var modeEl = document.createElement('span');
      modeEl.className = 'thumb-mode';
      modeEl.textContent = !item.theme
        ? t('modeOff')
        : item.theme.light
          ? t('modeLight')
          : t('modeDark');
      meta.appendChild(nameEl);
      meta.appendChild(modeEl);

      btn.appendChild(box);
      btn.appendChild(meta);

      var entry = {
        id: item.id,
        theme: item.theme,
        btn: btn,
        canvas: canvas,
        nameEl: nameEl,
        modeEl: modeEl,
        localTime: 3.4 + (item.theme ? (item.theme.order || 1) * 0.45 : 0)
      };

      if (item.theme) {
        drawThumbFrame(entry, entry.localTime);

        var startHover = function () {
          state.hoveredThumbId = item.id;
          btn.classList.add('is-playing');
        };
        var stopHover = function () {
          if (state.hoveredThumbId === item.id) {
            state.hoveredThumbId = null;
          }
          btn.classList.remove('is-playing');
        };
        btn.addEventListener('mouseenter', startHover);
        btn.addEventListener('mouseleave', stopHover);
        btn.addEventListener('focus', startHover);
        btn.addEventListener('blur', stopHover);
      }

      btn.addEventListener('click', function () {
        previewTheme(item.id);
      });

      thumbCards.set(item.id, entry);
      stripTrack.appendChild(btn);
    });
  }

  function redrawAllStaticThumbs() {
    thumbCards.forEach(function (entry) {
      if (entry.theme) drawThumbFrame(entry, entry.localTime);
    });
    galleryCards.forEach(function (entry) {
      if (entry.theme) drawThumbFrame(entry, entry.localTime);
    });
  }

  // ---------- 8 Curated Themes Gallery Grid ----------

  function buildGalleryCards() {
    galleryGrid.textContent = '';
    galleryCards.clear();

    THEMES.forEach(function (theme) {
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'gallery-card';
      card.setAttribute('data-gallery-theme', theme.id);

      var wrap = document.createElement('div');
      wrap.className = 'gallery-canvas-wrap';

      var canvas = document.createElement('canvas');
      canvas.width = 360;
      canvas.height = 225;
      wrap.appendChild(canvas);

      var tag = document.createElement('span');
      tag.className = 'gallery-tag' + (theme.light ? ' light' : '');
      tag.textContent = theme.light ? t('modeLight') : t('modeDark');
      wrap.appendChild(tag);

      var live = document.createElement('span');
      live.className = 'gallery-live-badge';
      var dot = document.createElement('span');
      dot.className = 'thumb-live-dot';
      var liveTxt = document.createElement('span');
      liveTxt.textContent = 'LIVE';
      live.appendChild(dot);
      live.appendChild(liveTxt);
      wrap.appendChild(live);

      var info = document.createElement('div');
      info.className = 'gallery-info';

      var top = document.createElement('div');
      top.className = 'gallery-info-top';
      var nameEl = document.createElement('span');
      nameEl.className = 'gallery-name';
      nameEl.textContent = themeName(theme);
      var idEl = document.createElement('span');
      idEl.className = 'gallery-id';
      idEl.textContent = '/' + theme.id;
      top.appendChild(nameEl);
      top.appendChild(idEl);

      var descEl = document.createElement('p');
      descEl.className = 'gallery-desc';
      descEl.textContent = themeDesc(theme);

      var swRow = document.createElement('div');
      swRow.className = 'gallery-swatches';
      var dots = document.createElement('span');
      dots.className = 'swatch-dots';
      [theme.sky, theme.beam, theme.accent].forEach(function (hex) {
        var s = document.createElement('span');
        s.style.background = hex;
        dots.appendChild(s);
      });
      var tryLabel = document.createElement('span');
      tryLabel.className = 'gallery-try';
      tryLabel.textContent = t('galleryTry');
      swRow.appendChild(dots);
      swRow.appendChild(tryLabel);

      info.appendChild(top);
      info.appendChild(descEl);
      info.appendChild(swRow);

      card.appendChild(wrap);
      card.appendChild(info);

      var entry = {
        id: theme.id,
        theme: theme,
        card: card,
        canvas: canvas,
        tag: tag,
        nameEl: nameEl,
        descEl: descEl,
        tryLabel: tryLabel,
        localTime: 3.8 + (theme.order || 1) * 0.55
      };

      drawThumbFrame(entry, entry.localTime);

      var onEnter = function () {
        state.hoveredGalleryId = theme.id;
        card.classList.add('is-playing');
      };
      var onLeave = function () {
        if (state.hoveredGalleryId === theme.id) state.hoveredGalleryId = null;
        card.classList.remove('is-playing');
      };
      card.addEventListener('mouseenter', onEnter);
      card.addEventListener('mouseleave', onLeave);
      card.addEventListener('focus', onEnter);
      card.addEventListener('blur', onLeave);

      card.addEventListener('click', function () {
        state.committedTheme = theme.id;
        state.activeTheme = theme.id;
        applySimulatorTokens();
        showToast(t('toastApplied') + themeName(theme));
        var simEl = document.getElementById('simulator');
        if (simEl && simEl.scrollIntoView) {
          simEl.scrollIntoView({ behavior: reducedMotionQuery.matches ? 'auto' : 'smooth', block: 'center' });
        }
      });

      galleryCards.set(theme.id, entry);
      galleryGrid.appendChild(card);
    });
  }

  // ---------- Strip Open / Preview / Apply / Cancel ----------

  function openStrip() {
    if (state.stripOpen) return;
    state.stripOpen = true;
    syncControlStates();
    var selectedEntry = thumbCards.get(state.activeTheme);
    if (selectedEntry && selectedEntry.btn && selectedEntry.btn.scrollIntoView) {
      try {
        selectedEntry.btn.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      } catch (_e) {}
    }
  }

  function closeStrip(commit) {
    if (!state.stripOpen) return;
    if (commit) {
      state.committedTheme = state.activeTheme;
      var committedObj = state.committedTheme === 'off' ? null : THEME_BY_ID[state.committedTheme];
      showToast(t('toastApplied') + themeName(committedObj));
    } else {
      var changed = state.activeTheme !== state.committedTheme;
      state.activeTheme = state.committedTheme;
      if (changed) {
        var prevObj = state.committedTheme === 'off' ? null : THEME_BY_ID[state.committedTheme];
        showToast(t('toastReverted') + themeName(prevObj));
      }
    }
    state.stripOpen = false;
    state.hoveredThumbId = null;
    thumbCards.forEach(function (e) {
      e.btn.classList.remove('is-playing');
    });
    applySimulatorTokens();
  }

  function toggleStrip() {
    if (state.stripOpen) {
      closeStrip(false);
    } else {
      openStrip();
    }
  }

  function previewTheme(id) {
    if (id !== 'off' && !THEME_BY_ID[id]) return;
    state.activeTheme = id;
    if (!state.stripOpen) {
      state.committedTheme = id;
    }
    applySimulatorTokens();
  }

  function stepTheme(delta) {
    var order = ['off'].concat(
      THEMES.map(function (th) {
        return th.id;
      })
    );
    var idx = order.indexOf(state.activeTheme);
    if (idx < 0) idx = 0;
    var nextId = order[(idx + delta + order.length) % order.length];
    previewTheme(nextId);
    var entry = thumbCards.get(nextId);
    if (entry && entry.btn) {
      entry.btn.focus();
      try {
        entry.btn.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      } catch (_e) {}
    }
  }

  function handleSlashInput() {
    var raw = (simInput.value || '').trim();
    if (!raw) {
      toggleStrip();
      return;
    }
    simInput.value = '';
    if (!raw.toLowerCase().startsWith('/theme')) {
      openStrip();
      return;
    }
    var arg = raw.slice(6).trim().toLowerCase();
    if (!arg) {
      openStrip();
      return;
    }
    if (arg === 'off' || arg === 'default' || arg === 'none') {
      state.committedTheme = 'off';
      state.activeTheme = 'off';
      state.stripOpen = false;
      applySimulatorTokens();
      showToast(t('toastApplied') + t('offTitle'));
      return;
    }
    if (arg === 'random') {
      var pool = THEMES.filter(function (th) {
        return th.id !== state.activeTheme;
      });
      var pick = pool[Math.floor(Math.random() * pool.length)] || THEMES[0];
      state.committedTheme = pick.id;
      state.activeTheme = pick.id;
      state.stripOpen = false;
      applySimulatorTokens();
      showToast(t('toastApplied') + themeName(pick));
      return;
    }
    var match = THEMES.find(function (th) {
      return (
        th.id === arg ||
        th.name.toLowerCase() === arg ||
        (th.nameZh && th.nameZh === arg) ||
        (th.shortName && th.shortName.toLowerCase() === arg)
      );
    });
    if (match) {
      state.committedTheme = match.id;
      state.activeTheme = match.id;
      state.stripOpen = false;
      applySimulatorTokens();
      showToast(t('toastApplied') + themeName(match));
    } else {
      showToast(t('toastUnknown'));
    }
  }

  function triggerCompletionRipple() {
    if (state.activeTheme === 'off') {
      state.committedTheme = 'lagoon';
      state.activeTheme = 'lagoon';
      applySimulatorTokens();
    }
    state.paused = false;
    state.aiRunning = false;
    state.pulse = 1;
    syncControlStates();
    showToast(t('toastRipple'));
  }

  // ---------- Hero Particle Wave (Antigravity Pulse DNA) ----------

  var heroCanvas = document.getElementById('hero-particles');
  var heroCtx = heroCanvas ? heroCanvas.getContext('2d') : null;
  var particles = [];

  function initHeroParticles() {
    if (!heroCanvas || !heroCtx) return;
    var rect = heroCanvas.parentElement.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    heroCanvas.width = Math.max(1, Math.round(rect.width * dpr));
    heroCanvas.height = Math.max(1, Math.round(rect.height * dpr));
    heroCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    particles = [];
    var count = Math.min(420, Math.max(180, Math.round(rect.width * 0.28)));
    var colors = ['#74a4ff', '#9ec5ff', '#ffffff', '#5e9e8e', '#c6a265', '#4b7bec'];
    for (var i = 0; i < count; i++) {
      var u = Math.random();
      var spread = (Math.random() - 0.5) * 110;
      particles.push({
        u: u,
        spread: spread,
        phase: Math.random() * Math.PI * 2,
        r: 0.7 + Math.random() * 1.9,
        alpha: 0.22 + Math.random() * 0.72,
        color: colors[i % colors.length],
        speed: 0.008 + Math.random() * 0.015
      });
    }
    drawHeroParticles(0);
  }

  function drawHeroParticles(sec) {
    if (!heroCanvas || !heroCtx) return;
    var w = heroCanvas.clientWidth || 1200;
    var h = heroCanvas.clientHeight || 420;
    heroCtx.clearRect(0, 0, w, h);

    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var x = ((p.u + sec * p.speed) % 1) * w;
      var wave = Math.sin(x * 0.0065 + sec * 0.35 + p.phase * 0.15) * 28;
      var y = h * 0.88 + wave + p.spread * (0.5 + 0.5 * Math.sin(p.u * 6.28));
      var tw = 0.65 + 0.35 * Math.sin(sec * 1.8 + p.phase);
      heroCtx.globalAlpha = p.alpha * tw;
      heroCtx.fillStyle = p.color;
      heroCtx.beginPath();
      heroCtx.arc(x, y, p.r, 0, Math.PI * 2);
      heroCtx.fill();
    }
    heroCtx.globalAlpha = 1;
  }

  // ---------- Main Animation Loop (30fps throttled, energy-aware) ----------

  var lastFrameMs = 0;
  var heroSec = 0;

  function rafLoop(now) {
    window.requestAnimationFrame(rafLoop);
    if (document.hidden) return;
    if (now - lastFrameMs < 33) return;
    var dt = lastFrameMs ? Math.min((now - lastFrameMs) / 1000, 0.1) : 0.033;
    lastFrameMs = now;

    // 1. Simulator main canvas
    if (!state.paused && state.activeTheme !== 'off') {
      var targetEnergy = state.reactive && state.aiRunning ? 1 : 0;
      state.energy += (targetEnergy - state.energy) * Math.min(1, dt * (targetEnergy ? 1.8 : 0.9));
      if (state.energy < 0.002) state.energy = 0;
      if (state.pulse > 0) {
        state.pulse = Math.max(0, state.pulse - dt / 1.7);
      }
      state.time += dt * (1 + 0.8 * state.energy);
      renderSimCanvas();

      // Update live Pulse tok/s readout when AI running boost is active
      if (state.aiRunning) {
        var liveTok = Math.round(68 + 18 * state.energy + Math.sin(state.time * 4.5) * 4);
        simTokSpeed.textContent = liveTok + ' tok/s';
        pulseTipSpeed.textContent = liveTok + ' tok/s (avg 67 tok/s)';
      } else if (simTokSpeed.textContent !== '68 tok/s') {
        simTokSpeed.textContent = '68 tok/s';
        pulseTipSpeed.textContent = '68 tok/s (avg 63 tok/s)';
      }
    }

    // 2. Hovered thumbnail in horizontal strip ONLY (static by default!)
    if (state.stripOpen && state.hoveredThumbId) {
      var thEntry = thumbCards.get(state.hoveredThumbId);
      if (thEntry && thEntry.theme) {
        thEntry.localTime += dt * 1.15;
        drawThumbFrame(thEntry, thEntry.localTime);
      }
    }

    // 3. Hovered card in 8-theme gallery ONLY (static by default!)
    if (state.hoveredGalleryId) {
      var gEntry = galleryCards.get(state.hoveredGalleryId);
      if (gEntry && gEntry.theme) {
        gEntry.localTime += dt * 1.15;
        drawThumbFrame(gEntry, gEntry.localTime);
      }
    }

    // 4. Subtle hero star wave (honors reduced motion & pause)
    if (!reducedMotionQuery.matches && !state.paused) {
      heroSec += dt;
      drawHeroParticles(heroSec);
    }
  }

  // ---------- i18n Application ----------

  function applyLanguage() {
    document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
    langToggleLabel.textContent = t('langToggle');

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });

    // Structured hero subtitle with crisp white emphasized spans
    var sub = document.getElementById('hero-subtitle');
    if (sub) {
      sub.textContent = '';
      var s1 = document.createElement('strong');
      s1.textContent = t('heroSubtitleA');
      var s2 = document.createElement('strong');
      s2.textContent = t('heroSubtitleB');
      sub.appendChild(s1);
      sub.appendChild(document.createTextNode(t('heroSubtitleMid')));
      sub.appendChild(s2);
      sub.appendChild(document.createTextNode(t('heroSubtitleEnd')));
    }

    var zLine = document.getElementById('hero-zero-line');
    if (zLine) {
      zLine.textContent = '';
      var zb = document.createElement('strong');
      zb.textContent = t('heroZero');
      zLine.appendChild(zb);
    }

    simInput.placeholder = t('inputPlaceholder');

    document.querySelectorAll('.copy-btn').forEach(function (btn) {
      if (!btn.classList.contains('is-copied')) {
        btn.textContent = t('copyLabel');
      }
    });

    thumbCards.forEach(function (entry) {
      entry.nameEl.textContent = entry.theme ? themeName(entry.theme) : t('offTitle');
      entry.modeEl.textContent = !entry.theme
        ? t('modeOff')
        : entry.theme.light
          ? t('modeLight')
          : t('modeDark');
    });

    galleryCards.forEach(function (entry) {
      entry.nameEl.textContent = themeName(entry.theme);
      entry.descEl.textContent = themeDesc(entry.theme);
      entry.tag.textContent = entry.theme.light ? t('modeLight') : t('modeDark');
    });

    applySimulatorTokens();
  }

  // ---------- Event Wiring ----------

  simThemeCapsule.addEventListener('click', function (e) {
    e.stopPropagation();
    toggleStrip();
  });

  simPulseCapsule.addEventListener('click', function () {
    state.lang = state.lang === 'en' ? 'zh' : 'en';
    applyLanguage();
  });

  langToggle.addEventListener('click', function () {
    state.lang = state.lang === 'en' ? 'zh' : 'en';
    applyLanguage();
  });

  btnToggleTweaks.addEventListener('click', function () {
    state.tweaksOpen = !state.tweaksOpen;
    syncControlStates();
  });

  btnStripCancel.addEventListener('click', function () {
    closeStrip(false);
  });

  btnStripApply.addEventListener('click', function () {
    closeStrip(true);
  });

  btnStripPrev.addEventListener('click', function () {
    stripTrack.scrollBy({ left: -270, behavior: reducedMotionQuery.matches ? 'auto' : 'smooth' });
  });

  btnStripNext.addEventListener('click', function () {
    stripTrack.scrollBy({ left: 270, behavior: reducedMotionQuery.matches ? 'auto' : 'smooth' });
  });

  // Mouse wheel horizontal scrolling over the thumbnail track
  stripTrack.addEventListener(
    'wheel',
    function (e) {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        stripTrack.scrollLeft += e.deltaY;
      }
    },
    { passive: false }
  );

  // Composer input commands
  simInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSlashInput();
    }
  });

  simSendBtn.addEventListener('click', function () {
    handleSlashInput();
  });

  // Fine-tuning controls
  segGlyphs.addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-glyph]');
    if (!btn) return;
    state.glyphs = btn.dataset.glyph;
    applySimulatorTokens();
    redrawAllStaticThumbs();
  });

  segScale.addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-scale]');
    if (!btn) return;
    state.scale = btn.dataset.scale;
    applySimulatorTokens();
  });

  rangeIntensity.addEventListener('input', function () {
    state.intensity = Number(rangeIntensity.value) || 100;
    intensityVal.textContent = state.intensity + '%';
    renderSimCanvas();
  });

  chipRecolor.addEventListener('click', function () {
    state.recolor = !state.recolor;
    applySimulatorTokens();
  });

  chipReactive.addEventListener('click', function () {
    state.reactive = !state.reactive;
    syncControlStates();
  });

  chipRipple.addEventListener('click', triggerCompletionRipple);

  chipPause.addEventListener('click', function () {
    state.paused = !state.paused;
    syncControlStates();
  });

  // Quick scenario buttons
  scOpenStrip.addEventListener('click', function (e) {
    e.stopPropagation();
    toggleStrip();
  });

  scAiRunning.addEventListener('click', function () {
    state.aiRunning = !state.aiRunning;
    if (state.aiRunning) {
      state.paused = false;
      state.reactive = true;
    }
    syncControlStates();
  });

  scRipple.addEventListener('click', triggerCompletionRipple);

  scLightSnow.addEventListener('click', function () {
    var next = state.activeTheme === 'snow' ? 'lagoon' : 'snow';
    state.committedTheme = next;
    state.activeTheme = next;
    applySimulatorTokens();
    showToast(t('toastApplied') + themeName(THEME_BY_ID[next]));
  });

  scRecolor.addEventListener('click', function () {
    state.recolor = !state.recolor;
    applySimulatorTokens();
  });

  scPause.addEventListener('click', function () {
    state.paused = !state.paused;
    syncControlStates();
  });

  // Global keyboard shortcuts: Ctrl+Alt+W / Cmd+Option+W, Esc, Left/Right/Enter while strip open
  document.addEventListener('keydown', function (e) {
    var mod = (e.ctrlKey || e.metaKey) && e.altKey && (e.key === 'w' || e.key === 'W');
    if (mod) {
      e.preventDefault();
      toggleStrip();
      return;
    }
    if (!state.stripOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeStrip(false);
    } else if (e.key === 'ArrowRight' && document.activeElement !== simInput) {
      e.preventDefault();
      stepTheme(1);
    } else if (e.key === 'ArrowLeft' && document.activeElement !== simInput) {
      e.preventDefault();
      stepTheme(-1);
    } else if (
      e.key === 'Enter' &&
      document.activeElement !== simInput &&
      document.activeElement &&
      themeStrip.contains(document.activeElement)
    ) {
      if (document.activeElement.classList.contains('thumb-card')) {
        e.preventDefault();
        closeStrip(true);
      }
    }
  });

  // Click outside strip cancels preview and reverts
  document.addEventListener('click', function (e) {
    if (!state.stripOpen) return;
    if (themeStrip.contains(e.target) || simThemeCapsule.contains(e.target)) return;
    if (e.target && e.target.closest && e.target.closest('#sc-open-strip')) return;
    closeStrip(false);
  });

  // CTA opens simulator strip nicely
  var ctaOpenSim = document.getElementById('cta-open-sim');
  if (ctaOpenSim) {
    ctaOpenSim.addEventListener('click', function () {
      window.setTimeout(openStrip, 320);
    });
  }

  // Install platform tabs (with keyboard arrow navigation & aria-selected sync)
  var installTabs = Array.prototype.slice.call(document.querySelectorAll('.install-tab'));
  var installPanels = document.querySelectorAll('.install-panel');
  function activateInstallTab(tab) {
    if (!tab) return;
    var target = tab.getAttribute('data-tab');
    installTabs.forEach(function (b) {
      var on = b === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    installPanels.forEach(function (p) {
      p.hidden = p.getAttribute('data-panel') !== target;
    });
    if (tab.scrollIntoView) {
      try {
        tab.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      } catch (_e) {}
    }
  }
  installTabs.forEach(function (tab, idx) {
    tab.addEventListener('click', function () {
      activateInstallTab(tab);
    });
    tab.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        var nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + installTabs.length) % installTabs.length;
        installTabs[nextIdx].focus();
        activateInstallTab(installTabs[nextIdx]);
      }
    });
  });

  // Copy buttons
  document.querySelectorAll('.copy-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var targetId = btn.getAttribute('data-copy-target');
      var codeEl = targetId ? document.getElementById(targetId) : null;
      var text = codeEl ? codeEl.textContent : '';
      if (!text) return;

      var markCopied = function () {
        btn.classList.add('is-copied');
        btn.textContent = t('copiedLabel');
        window.setTimeout(function () {
          btn.classList.remove('is-copied');
          btn.textContent = t('copyLabel');
        }, 1600);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(markCopied).catch(function () {
          fallbackCopy(text, markCopied);
        });
      } else {
        fallbackCopy(text, markCopied);
      }
    });
  });

  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      done();
    } catch (_e) {}
    document.body.removeChild(ta);
  }

  // Resize listeners
  var resizeRaf = 0;
  function handleResize() {
    if (resizeRaf) return;
    resizeRaf = window.requestAnimationFrame(function () {
      resizeRaf = 0;
      resizeSimCanvas();
      renderSimCanvas();
      initHeroParticles();
    });
  }
  window.addEventListener('resize', handleResize);

  // Automation / verification hook (read/control without mutating external globals)
  window.__AGY_SIM_CTRL__ = {
    getState: function () {
      return Object.assign({}, state);
    },
    setTheme: function (id, commit) {
      if (id === 'off' || THEME_BY_ID[id]) {
        state.activeTheme = id;
        if (commit !== false) state.committedTheme = id;
        applySimulatorTokens();
      }
    },
    setStripOpen: function (open) {
      state.stripOpen = !!open;
      syncControlStates();
    },
    setTweaksOpen: function (open) {
      state.tweaksOpen = !!open;
      syncControlStates();
    },
    setHoveredThumb: function (id) {
      state.hoveredThumbId = id || null;
      thumbCards.forEach(function (entry, k) {
        entry.btn.classList.toggle('is-playing', k === id);
      });
    },
    setLang: function (lang) {
      state.lang = lang === 'zh' ? 'zh' : 'en';
      applyLanguage();
    },
    stepTime: function (sec) {
      state.time += sec;
      if (state.pulse > 0) state.pulse = Math.max(0, state.pulse - sec / 1.7);
      renderSimCanvas();
      if (state.hoveredThumbId) {
        var e = thumbCards.get(state.hoveredThumbId);
        if (e && e.theme) {
          e.localTime += sec;
          drawThumbFrame(e, e.localTime);
        }
      }
    },
    triggerRipple: triggerCompletionRipple,
    listThemeIds: function () {
      return THEMES.map(function (th) {
        return th.id;
      });
    }
  };

  // Boot
  buildStripCards();
  buildGalleryCards();
  resizeSimCanvas();
  initHeroParticles();
  applyLanguage();
  window.requestAnimationFrame(rafLoop);
})();

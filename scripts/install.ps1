<#
Antigravity Themes - one-click setup for Windows.
(Kept ASCII-only on purpose so Windows PowerShell 5.1 reads it correctly without a BOM.)

What it does:
  1. Checks Node.js (18 or newer). If missing, asks, then installs Node.js LTS with winget.
  2. Installs install-theme-capsule.js and theme-capsule-payload.js into %USERPROFILE%\.gemini\tools\
     (automatically uses local repo files when run inside a cloned repo, or downloads from GitHub Releases).
  3. Ensures %USERPROFILE%\.gemini\tools\agy-themes\ exists for custom user themes.
  4. Runs the installer with Node.js (20ms in-memory app.asar patch, zero main.js edits,
     100% compatible with Antigravity Pulse and Chinese localization).

Usage (PowerShell):
  .\scripts\install.ps1                     install or update
  .\scripts\install.ps1 -Confirm            ask for confirmation before restarting Antigravity
  .\scripts\install.ps1 -NoRestart          patch without closing or restarting Antigravity
  .\scripts\install.ps1 -Action check       show whether the theme hook is installed (< 5ms)
  .\scripts\install.ps1 -Action ensure      smart self-heal (skip restart if already up-to-date)
  .\scripts\install.ps1 -Action uninstall   remove the theme hook, restore safely, and clean tool files
  .\scripts\install.ps1 -Action web         only export the Chrome/Edge MV3 extension and Tampermonkey script
  .\scripts\install.ps1 -Offline            force using local .js files without downloading
  .\scripts\install.ps1 -Online             force downloading latest files from GitHub Releases
  .\scripts\install.ps1 -Asar <path>        pass a custom Antigravity install path or app.asar
#>
param(
    [ValidateSet('install', 'check', 'ensure', 'uninstall', 'web')]
    [string]$Action = 'install',
    [switch]$Offline,
    [switch]$Online,
    [string]$Asar = '',
    [switch]$Confirm,
    [switch]$Yes,
    [switch]$NoRestart,
    [switch]$Clean,
    [switch]$KeepFiles
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Base = 'https://github.com/akelabs/antigravity-themes/releases/latest/download'
$RealHome = if (-not [string]::IsNullOrWhiteSpace($env:AGY_THEMES_HOME)) { $env:AGY_THEMES_HOME } else { $HOME }
$ToolsDir = Join-Path $RealHome '.gemini\tools'
$ThemesDir = Join-Path $ToolsDir 'agy-themes'
$MinNode = 18

$RepoRoot = if ($PSScriptRoot) { Split-Path -Parent $PSScriptRoot } else { '' }

function Say($msg, $color = 'Gray') { Write-Host $msg -ForegroundColor $color }

function Refresh-Path {
    $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}

function Get-NodeMajor {
    $node = Get-Command node -ErrorAction SilentlyContinue
    if (-not $node) { return 0 }
    $v = (& node --version) -replace '^v', ''
    $parts = $v.Split('.')
    $num = 0
    if ([int]::TryParse($parts[0], [ref]$num)) { return $num }
    return 0
}

function Find-LocalSource([string]$Name) {
    $candidates = @()
    if ($PSScriptRoot) {
        $candidates += (Join-Path $PSScriptRoot $Name)
    }
    if ($RepoRoot) {
        if ($Name -eq 'theme-capsule-payload.js') {
            $candidates += (Join-Path $RepoRoot 'dist\theme-capsule-payload.js')
        }
        $candidates += (Join-Path $RepoRoot $Name)
    }
    foreach ($c in $candidates) {
        if ($c -and (Test-Path $c)) { return $c }
    }
    return ''
}

function Install-ToolFile([string]$Name) {
    $dest = Join-Path $ToolsDir $Name
    $tmp = "$dest.download"
    $localSrc = if (-not $Online) { Find-LocalSource $Name } else { '' }

    if ($Offline -and -not $localSrc) {
        throw "Missing local file for -Offline mode: $Name"
    }

    if ($localSrc) {
        Copy-Item $localSrc $tmp -Force
    } else {
        Invoke-WebRequest "$Base/$Name" -OutFile $tmp -UseBasicParsing
    }

    if ((Get-Item $tmp).Length -lt 512) {
        Remove-Item $tmp -Force -ErrorAction SilentlyContinue
        throw "File looks invalid or truncated: $Name"
    }
    if (Test-Path $dest) { Copy-Item $dest "$dest.bak" -Force }
    Move-Item $tmp $dest -Force
    Say "[OK] $dest" 'Green'
}

# 1. Node.js check
$major = Get-NodeMajor
if ($major -lt $MinNode) {
    if ($major -gt 0) { Say "Node.js v$major is too old (need $MinNode or newer)." 'Yellow' }
    else { Say 'Node.js was not found.' 'Yellow' }
    $winget = Get-Command winget -ErrorAction SilentlyContinue
    if (-not $winget) {
        Say 'Install Node.js LTS from https://nodejs.org/ and run this script again.' 'Yellow'
        exit 1
    }
    $ans = Read-Host 'Install Node.js LTS with winget now? [Y/n]'
    if ($ans -and $ans -notmatch '^[Yy]') { Say 'Cancelled.'; exit 1 }
    winget install --id OpenJS.NodeJS.LTS -e --source winget
    Refresh-Path
    $major = Get-NodeMajor
    if ($major -lt $MinNode) {
        Say 'Node.js is installed but this window cannot see it yet. Open a new PowerShell window and run this script again.' 'Yellow'
        exit 1
    }
}
Say "[OK] Node.js v$major" 'Green'

# 2. If running inside local repo and dist/theme-capsule-payload.js has not been built yet, build it automatically
if (-not $Online -and $RepoRoot -and ($Action -eq 'install' -or $Action -eq 'ensure' -or $Action -eq 'web')) {
    $distPayload = Join-Path $RepoRoot 'dist\theme-capsule-payload.js'
    $buildScript = Join-Path $RepoRoot 'scripts\build-payload.js'
    if (-not (Test-Path $distPayload) -and (Test-Path $buildScript)) {
        Say '[*] Building dist/theme-capsule-payload.js from local sources...' 'Cyan'
        & node $buildScript
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    }
}

# 3. Prepare files in ~/.gemini/tools/
New-Item -ItemType Directory -Force -Path $ToolsDir | Out-Null
if ($Action -ne 'uninstall') {
    New-Item -ItemType Directory -Force -Path $ThemesDir | Out-Null
}

$installer = Join-Path $ToolsDir 'install-theme-capsule.js'
if ($Action -eq 'check' -or $Action -eq 'uninstall') {
    $localInstaller = Find-LocalSource 'install-theme-capsule.js'
    if (($localInstaller -and -not $Online) -or (-not (Test-Path $installer))) {
        Install-ToolFile 'install-theme-capsule.js'
    }
} else {
    Install-ToolFile 'install-theme-capsule.js'
    Install-ToolFile 'theme-capsule-payload.js'
}

# 4. Run the installer
if (-not (Test-Path $installer)) { throw "Installer not found: $installer" }
$actionMap = @{
    install   = @()
    check     = @('--check')
    ensure    = @('--ensure')
    uninstall = @('--uninstall')
    web       = @('--web-only')
}
$flags = @($actionMap[$Action])

if ($Action -eq 'uninstall' -and -not $KeepFiles) {
    $flags += '--clean'
} elseif ($Clean) {
    $flags += '--clean'
}
if ($Confirm) { $flags += '--confirm' }
if ($Yes) { $flags += '--yes' }
if ($NoRestart) { $flags += '--no-restart' }
if (-not [string]::IsNullOrWhiteSpace($Asar)) {
    $flags += @('--asar', $Asar)
}

& node $installer @flags
exit $LASTEXITCODE

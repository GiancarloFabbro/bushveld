<#
.SYNOPSIS
  Builds rom/build/bushveld.v32, the Vircon32 cartridge of Bushveld.

.DESCRIPTION
  1. Renders art, fonts and sounds from the web game (node tools/gen-assets.mjs; needs Chrome or Edge).
  2. Converts them with png2vircon / wav2vircon.
  3. Compiles and assembles src/main.c.
  4. Packs everything with packrom.

  Vircon32 dev tools: set VIRCON32_TOOLS, or they are looked for in E:\Personal\Vircon32\DevTools\Vircon32\DevTools.
  Emulator (for -Run): set VIRCON32_EMULATOR, or E:\Personal\Vircon32\Emulator\Vircon32\Emulator\Vircon32.exe.

.EXAMPLE
  .\rom\build-rom.ps1             # full build
  .\rom\build-rom.ps1 -SkipAssets # reuse the last rendered assets (code-only change)
  .\rom\build-rom.ps1 -Run        # build, then open it in the emulator
#>
param(
  [switch]$SkipAssets,
  [switch]$Run
)
$ErrorActionPreference = 'Stop'

$Root  = $PSScriptRoot
$Build = Join-Path $Root 'build'
$Gen   = Join-Path $Build 'gen'
$Obj   = Join-Path $Build 'obj'
$Rom   = Join-Path $Build 'bushveld.v32'

$Tools = $env:VIRCON32_TOOLS
if (-not $Tools) { $Tools = 'E:\Personal\Vircon32\DevTools\Vircon32\DevTools' }
$Emulator = $env:VIRCON32_EMULATOR
if (-not $Emulator) { $Emulator = 'E:\Personal\Vircon32\Emulator\Vircon32\Emulator\Vircon32.exe' }
if (-not (Test-Path (Join-Path $Tools 'packrom.exe'))) { throw "Vircon32 dev tools not found in '$Tools' (set VIRCON32_TOOLS)" }

function Invoke-Tool([string]$Name, [string[]]$ToolArgs) {
  # Windows PowerShell turns a native tool's stderr (e.g. compiler warnings) into errors,
  # so collect it as plain text and judge success by the exit code alone.
  $prev = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try { & (Join-Path $Tools "$Name.exe") @ToolArgs 2>&1 | ForEach-Object { Write-Host "  $_" } }
  finally { $ErrorActionPreference = $prev }
  if ($LASTEXITCODE -ne 0) { throw "$Name failed (exit $LASTEXITCODE)" }
}

# 1. assets
if (-not $SkipAssets -or -not (Test-Path (Join-Path $Build 'rom.xml'))) {
  Write-Host 'Rendering assets...'
  & node (Join-Path $Root 'tools\gen-assets.mjs')
  if ($LASTEXITCODE -ne 0) { throw 'asset generation failed' }
}

# 2. convert
New-Item -ItemType Directory -Force $Obj | Out-Null
Write-Host 'Converting textures and sounds...'
Get-ChildItem $Gen -Filter *.png | ForEach-Object {
  Invoke-Tool 'png2vircon' @($_.FullName, '-o', (Join-Path $Obj ($_.BaseName + '.vtex')))
}
Get-ChildItem $Gen -Filter *.wav | ForEach-Object {
  Invoke-Tool 'wav2vircon' @($_.FullName, '-o', (Join-Path $Obj ($_.BaseName + '.vsnd')))
}

# 3. compile + assemble
Write-Host 'Compiling...'
$Asm = Join-Path $Obj 'main.asm'
Invoke-Tool 'compile' @((Join-Path $Root 'src\main.c'), '-o', $Asm)
Invoke-Tool 'assemble' @($Asm, '-o', (Join-Path $Obj 'main.vbin'))

# 4. pack (rom.xml paths are relative to the build folder)
Push-Location $Build
try { Invoke-Tool 'packrom' @('rom.xml', '-o', $Rom) } finally { Pop-Location }
$kb = [math]::Round((Get-Item $Rom).Length / 1KB)
Write-Host "Built $Rom ($kb KB)"

# the committed copy, ready to upload to RetroArch
$Dist = Join-Path $Root 'dist'
New-Item -ItemType Directory -Force $Dist | Out-Null
Copy-Item $Rom (Join-Path $Dist 'bushveld.v32') -Force
Write-Host "Copied to $(Join-Path $Dist 'bushveld.v32')"

if ($Run) {
  Start-Process -FilePath $Emulator -ArgumentList "`"$Rom`"" -WorkingDirectory (Split-Path $Emulator)
}

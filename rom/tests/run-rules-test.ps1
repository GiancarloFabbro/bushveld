<#
.SYNOPSIS
  Checks the C rules port (rom/src/rules) against the JavaScript game, move by move.

.DESCRIPTION
  Builds the rules natively with MSVC, plays the same bot games in C and in JavaScript,
  and compares the full traces (every move, market, RNG state, events and final scores;
  with -Full also every card's score after every turn). Prints the first difference.

.EXAMPLE
  .\rom\tests\run-rules-test.ps1                  # 40 games
  .\rom\tests\run-rules-test.ps1 -Games 400 -Full
#>
param(
  [int]$Games = 40,
  [int]$First = 0,
  [switch]$Full
)
$ErrorActionPreference = 'Stop'
$Here = $PSScriptRoot
$Out = Join-Path $Here '..\build\tests'
New-Item -ItemType Directory -Force $Out | Out-Null
$Exe = Join-Path $Out 'rules_native.exe'

# locate MSVC through vswhere
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$vs = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (-not $vs) { throw 'MSVC (Visual Studio C++ tools) not found' }
$vcvars = Join-Path $vs 'VC\Auxiliary\Build\vcvars64.bat'

$src = Join-Path $Here 'native_main.cpp'
$cmd = "`"$vcvars`" >nul 2>nul && cl /nologo /O2 /TP /EHsc /DBV_NATIVE /W3 /wd4996 `"$src`" /Fe:`"$Exe`" /Fo:`"$Out\\`""
# Windows PowerShell treats native stderr as errors; collect it as text instead
$ErrorActionPreference = 'Continue'
cmd /c $cmd 2>&1 | ForEach-Object { "$_" } | Where-Object { $_ -notmatch '^native_main\.cpp$' } | ForEach-Object { Write-Host $_ }
$ErrorActionPreference = 'Stop'
if ($LASTEXITCODE -ne 0) { throw 'native build failed' }

$mode = ''
if ($Full) { $mode = 'full' }
$cFile = Join-Path $Out 'trace_c.txt'
$jsFile = Join-Path $Out 'trace_js.txt'

$sw = [Diagnostics.Stopwatch]::StartNew()
cmd /c "`"$Exe`" $Games $mode $First > `"$cFile`""
$cMs = $sw.ElapsedMilliseconds
$sw.Restart()
cmd /c "node `"$(Join-Path $Here 'ref-trace.js')`" $Games $mode $First > `"$jsFile`""
if ($LASTEXITCODE -ne 0) { throw 'JS reference trace failed' }
$jsMs = $sw.ElapsedMilliseconds

$c = Get-Content $cFile
$js = Get-Content $jsFile
$n = [math]::Max($c.Count, $js.Count)
for ($i = 0; $i -lt $n; $i++) {
  if ($c[$i] -cne $js[$i]) {
    $game = ($js[0..$i] | Where-Object { $_ -like 'G *' } | Select-Object -Last 1)
    Write-Host "MISMATCH at line $($i + 1) ($game)" -ForegroundColor Red
    $from = [math]::Max(0, $i - 4)
    Write-Host '--- JS'
    $js[$from..([math]::Min($i + 2, $js.Count - 1))] | ForEach-Object { Write-Host "  $_" }
    Write-Host '--- C'
    $c[$from..([math]::Min($i + 2, $c.Count - 1))] | ForEach-Object { Write-Host "  $_" }
    exit 1
  }
}
$turns = ($c | Where-Object { $_ -like 'T *' }).Count
Write-Host "OK: $Games games, $turns bot turns, $($c.Count) trace lines identical. C ${cMs} ms, JS ${jsMs} ms." -ForegroundColor Green

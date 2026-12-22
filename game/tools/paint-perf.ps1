# Shape Up: cost of the painted background on leo's laptop (effect off and on, 3 runs each), one run, no setup by hand.
# Usage (one line in PowerShell): irm https://raw.githubusercontent.com/heavenfort77-cpu/shape-up/<sha>/game/tools/paint-perf.ps1 | iex; Run-PaintPerf <sha>
# Downloads the build at <sha>, reuses Playwright from the earlier perf folder (or installs it), runs tools\paint-perf.js in Edge
# with the perf-rule windows (6 s settle, 20 s timed), and saves the output to perf.txt next to the build.
function Run-PaintPerf([string]$Sha) {
  $ErrorActionPreference = 'Stop'
  $ProgressPreference = 'SilentlyContinue'
  $root = Join-Path $HOME "Downloads\claude-build\perf-paint\$Sha"
  New-Item -ItemType Directory -Force -Path $root | Out-Null
  $zip = Join-Path $root 'build.zip'
  Write-Host "[1/4] downloading build $Sha"
  $ok = $false
  for ($i = 1; $i -le 5 -and -not $ok; $i++) {
    try { Invoke-WebRequest "https://codeload.github.com/heavenfort77-cpu/shape-up/zip/$Sha" -OutFile $zip -TimeoutSec 120; $ok = (Get-Item $zip).Length -gt 1000000 } catch { Write-Host "  try $i failed: $($_.Exception.Message)"; Start-Sleep -Seconds (5 * $i) }
  }
  if (-not $ok) { Write-Host 'FAIL: could not download the build (check the internet connection and run the line again)'; return }
  Write-Host '[2/4] unpacking'
  $src = Join-Path $root 'src'
  if (Test-Path $src) { Remove-Item $src -Recurse -Force }
  Expand-Archive $zip $src -Force
  $game = Join-Path (Get-ChildItem $src -Directory)[0].FullName 'game'
  Write-Host '[3/4] Playwright'
  $old = Join-Path $HOME 'Downloads\claude-build\perf-v2\shape-up-7b3f3fb\game\node_modules'
  if (Test-Path (Join-Path $old 'playwright')) { Copy-Item $old (Join-Path $game 'node_modules') -Recurse -Force }
  else { Push-Location $game; npm init -y | Out-Null; npm i playwright@1 2>&1 | Select-Object -Last 2; Pop-Location }
  Write-Host '[4/4] measuring: Edge windows open and close by themselves for about 4 minutes. Do not close them.'
  $env:CHANNEL = 'msedge'; $env:HEADED = '1'; $env:SETTLE_MS = '6000'; $env:TIME_MS = '20000'
  Push-Location $game
  # through cmd: Windows PowerShell 5.1 turns a native program's stderr lines into errors, which 'Stop' would end the run on
  $ErrorActionPreference = 'Continue'
  cmd /c "node tools\paint-perf.js 2>&1" | Tee-Object -FilePath (Join-Path $root 'perf.txt')
  Pop-Location
  Write-Host "Saved to $root\perf.txt. Paste the lines above into the chat."
}

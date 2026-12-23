# Shape Up: first load on leo's laptop, old build against new, in turn, in Edge. No setup by hand; stops itself.
# Usage (PowerShell): irm https://raw.githubusercontent.com/heavenfort77-cpu/shape-up/<new sha>/game/tools/load-perf.ps1 | iex; Run-LoadPerf <new sha> <old sha>
# Output: Downloads\claude-build\perf-load\<new sha>\load.txt
function Run-LoadPerf([string]$New, [string]$Old) {
  $ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
  $root = Join-Path $HOME "Downloads\claude-build\perf-load\$New"; New-Item -ItemType Directory -Force -Path $root | Out-Null
  $dirs = @{}
  foreach ($sha in @($New, $Old)) {
    $zip = Join-Path $root "$sha.zip"; $src = Join-Path $root $sha; $ok = $false
    for ($i = 1; $i -le 5 -and -not $ok; $i++) {
      try { Invoke-WebRequest "https://codeload.github.com/heavenfort77-cpu/shape-up/zip/$sha" -OutFile $zip -TimeoutSec 180; $ok = (Get-Item $zip).Length -gt 1000000 } catch { Write-Host "  try $i failed: $($_.Exception.Message)"; Start-Sleep -Seconds (5 * $i) }
    }
    if (-not $ok) { Write-Host "FAIL: could not download $sha"; return }
    if (Test-Path $src) { Remove-Item $src -Recurse -Force }
    Expand-Archive $zip $src -Force; $dirs[$sha] = Join-Path (Get-ChildItem $src -Directory)[0].FullName 'game'
  }
  $game = $dirs[$New]; $mods = Join-Path $HOME 'Downloads\claude-build\perf-v2\shape-up-7b3f3fb\game\node_modules'
  if (Test-Path (Join-Path $mods 'playwright')) { Copy-Item $mods (Join-Path $game 'node_modules') -Recurse -Force }
  else { Push-Location $game; cmd /c 'npm init -y >nul 2>&1 && npm i playwright@1 2>&1' | Select-Object -Last 2; Pop-Location }
  $env:CHANNEL = 'msedge'; $env:HEADED = '1'; $env:PLAY = '15'
  $ErrorActionPreference = 'Continue'; Push-Location $game; $log = Join-Path $root 'load.txt'; Set-Content $log "NEW $New  OLD $Old  $(Get-Date -Format s)"
  foreach ($net in @('nolimit', 'fast20', 'phone')) { foreach ($k in 1..2) { foreach ($v in @(@('OLD', $Old), @('NEW', $New))) {
    Add-Content $log "$($v[0]) $net $k"; $d = $dirs[$v[1]]
    cmd /c "node tools\load-check.js ""$d"" $net 2>&1" | Tee-Object -Variable out | Out-Host; Add-Content $log $out
  } } }
  Pop-Location; Add-Content $log 'DONE'; Write-Host "Saved to $log"
}

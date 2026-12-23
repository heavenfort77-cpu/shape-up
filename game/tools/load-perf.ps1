# Shape Up: first load on leo's laptop, old build against new, in turn, in Edge. No setup by hand; stops itself.
# Usage (PowerShell): irm https://raw.githubusercontent.com/heavenfort77-cpu/shape-up/<new sha>/game/tools/load-perf.ps1 | iex; Run-LoadPerf <new sha> <old sha>
# Output: Downloads\claude-build\perf-load\<new sha>\load.txt
# leo may be using the laptop: every load waits for 20 s without mouse or keyboard, and is thrown away and repeated if the laptop was used meanwhile
if (-not ('ShapeIdle' -as [type])) { Add-Type 'using System; using System.Runtime.InteropServices; public static class ShapeIdle { [StructLayout(LayoutKind.Sequential)] struct L { public uint s; public uint t; } [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref L l); public static double Sec() { L l = new L(); l.s = 8; GetLastInputInfo(ref l); return unchecked((uint)Environment.TickCount - l.t) / 1000.0; } }' }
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
  # robocopy: Copy-Item stops at paths over 260 characters (laptop, 2026-12-23); exit codes below 8 are success
  if (Test-Path (Join-Path $mods 'playwright')) { robocopy $mods (Join-Path $game 'node_modules') /E /NFL /NDL /NJH /NJS /NP | Out-Null; if ($LASTEXITCODE -ge 8) { throw "robocopy failed: $LASTEXITCODE" } }
  else { Push-Location $game; cmd /c 'npm init -y >nul 2>&1 && npm i playwright@1 2>&1' | Select-Object -Last 2; Pop-Location }
  $env:CHANNEL = 'msedge'; $env:HEADED = '1'; $env:PLAY = '15'
  $ErrorActionPreference = 'Continue'; Push-Location $game; $log = Join-Path $root 'load.txt'; Set-Content $log "NEW $New  OLD $Old  $(Get-Date -Format s)"
  foreach ($net in @('nolimit', 'fast20', 'phone')) { foreach ($k in 1..$(if ($net -eq 'phone') { 1 } else { 3 })) { foreach ($v in @(@('OLD', $Old), @('NEW', $New))) {
    Add-Content $log "$($v[0]) $net $k"; $d = $dirs[$v[1]]
    for ($try = 1; $try -le 4; $try++) {
      $w = Get-Date; while ([ShapeIdle]::Sec() -lt 20) { if (((Get-Date) - $w).TotalMinutes -gt 10) { Add-Content $log 'STOPPED: the laptop was in use for 10 minutes'; Pop-Location; return }; Start-Sleep -Seconds 2 }
      $t = Get-Date; $out = cmd /c "node tools\load-check.js ""$d"" $net 2>&1"; $sec = ((Get-Date) - $t).TotalSeconds
      if ([ShapeIdle]::Sec() -ge $sec) { $out | Out-Host; Add-Content $log $out; break }
      Add-Content $log "  try $try thrown away: the laptop was used"
    }
  } } }
  Pop-Location; Add-Content $log 'DONE'; Write-Host "Saved to $log"
}

# Paints the Shape Up move frames (8 poses per fighter) with Pigment Studio in one batch (headless, Direct3D 12).
# Double-click render-moves.cmd. Progress and result go to status.txt; the colour folder opens at the end.
$ErrorActionPreference = 'Continue'
Add-Type -AssemblyName System.Drawing
# fix9: check every picture against expect\<picture>.txt before going on; stop the batch on the first failure.
# FAIL rules: paint where none should be (> MAX_STRAY of the empty area: carry-over or stray marks), or paint
# missing (< MIN_CORE of the area that must be painted). WARN only: mean colour more than COLOUR_TOL away.
$MAX_STRAY = 0.01; $MIN_CORE = 0.60; $COLOUR_TOL = 80
function Check-Picture($png, $expFile, $transparent) {
  $lines = Get-Content $expFile; $h = $lines[0].Split(' '); $w = [int]$h[1]; $hh = [int]$h[2]
  $bmp = New-Object System.Drawing.Bitmap $png
  $cell = [int]($bmp.Width / $w); $ground = $bmp.GetPixel(2, 2)
  $stray = 0; $empty = 0; $core = 0; $coreHit = 0; $sr = 0; $sg = 0; $sb = 0; $n = 0
  for ($y = 0; $y -lt $hh; $y++) { $row = $lines[$y + 1]
    for ($x = 0; $x -lt $w; $x++) {
      $c = $bmp.GetPixel($x * $cell + [int]($cell / 2), $y * $cell + [int]($cell / 2))
      if ($transparent) { $painted = $c.A -gt 40 } else { $painted = ([math]::Abs($c.R - $ground.R) + [math]::Abs($c.G - $ground.G) + [math]::Abs($c.B - $ground.B)) -gt 45 }
      $e = $row[$x]
      if ($e -eq '0') { $empty++; if ($painted) { $stray++ } }
      if ($e -eq '2') { $core++; if ($painted) { $coreHit++; $sr += $c.R; $sg += $c.G; $sb += $c.B; $n++ } }
    } }
  $bmp.Dispose()
  $strayF = if ($empty) { $stray / $empty } else { 0 }
  $coreF = if ($core) { $coreHit / $core } else { 1 }
  $msg = "stray paint $([math]::Round(100 * $strayF, 2))% (max $(100 * $MAX_STRAY)%), painted where expected $([math]::Round(100 * $coreF))% (min $(100 * $MIN_CORE)%)"
  $ok = ($strayF -le $MAX_STRAY) -and ($coreF -ge $MIN_CORE)
  $warn = ''
  if ($n -and -not $transparent) { $d = [math]::Abs($sr / $n - [int]$h[4]) + [math]::Abs($sg / $n - [int]$h[5]) + [math]::Abs($sb / $n - [int]$h[6])
    if ($d -gt $COLOUR_TOL) { $warn = " WARN mean colour off by $([int]$d)" } }
  return @($ok, "$msg$warn")
}
$here = $PSScriptRoot
$status = Join-Path $here 'status.txt'
Set-Content $status ''
New-Item -ItemType Directory -Force -Path (Join-Path $here 'logs') | Out-Null
function Log($s) { "$(Get-Date -Format s) $s" | Add-Content $status; Write-Host $s }
$exe = Get-ChildItem -Recurse -Filter 'pigment-studio-ink.exe' -Path "$HOME\dev\pigment-studio-v0.5.0-release", "$HOME\dev\PigmentStudio\target\release" -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $exe) { Log 'FAIL find pigment-studio-ink.exe under dev'; exit 1 }
Log "PASS found $($exe.FullName)"
$zip = Join-Path $here 'recordings.zip'
if (Test-Path $zip) { Expand-Archive -Force -Path $zip -DestinationPath $here; Log "PASS unpacked recordings.zip ($((Get-Item $zip).LastWriteTime))" }
$out = Join-Path $here 'out'
# m6 (2026-12-21): never delete earlier results. A non-empty out\ is moved to runs\<date-time>\ first, so every run keeps its pictures.
if ((Test-Path $out) -and (Get-ChildItem -Recurse -File -Path $out -ErrorAction SilentlyContinue)) {
  $keep = Join-Path $here ('runs\' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
  New-Item -ItemType Directory -Force -Path (Split-Path $keep) | Out-Null
  Move-Item -Path $out -Destination $keep
  if (Test-Path $out) { Log "FAIL could not move the old out folder to $keep; nothing deleted, batch stopped"; exit 1 }
  Log "PASS kept the previous results in $keep"
}
$jobs = (Get-Content (Join-Path $here 'manifest.json') -Raw | ConvertFrom-Json).jobs.Count
Log "START batch of $jobs pictures (move frames); this can take a while"
$t = Get-Date
# fix8: one Pigment process per picture, so no paint (wet or dried) can carry from one picture into the next
$all = (Get-Content (Join-Path $here 'manifest.json') -Raw | ConvertFrom-Json).jobs
$k = 0; $fails = 0
foreach ($job in $all) {
  $k++
  $one = Join-Path $here 'job.json'
  @{ format = 'pigment-studio-batch-v1'; jobs = @($job) } | ConvertTo-Json -Depth 4 | ForEach-Object { [IO.File]::WriteAllText($one, $_, (New-Object Text.UTF8Encoding $false)) }
  $p = Start-Process -FilePath $exe.FullName -ArgumentList '--batch', 'job.json' -WorkingDirectory $here -Wait -PassThru -NoNewWindow -RedirectStandardOutput (Join-Path $here 'logs\batch.log') -RedirectStandardError (Join-Path $here 'logs\batch.err.log')
  if ($p.ExitCode -ne 0) { $fails++; Log "FAIL $($job.out) exit $($p.ExitCode)"; break }
  $png = Join-Path $here $job.out
  $exp = Join-Path $here ('expect\' + [IO.Path]::GetFileNameWithoutExtension($job.recording) + '.txt')
  if (-not (Test-Path $png)) { $fails++; Log "FAIL $($job.out) was not written"; break }
  if (-not (Test-Path $exp)) { $fails++; Log "FAIL no expected-result file for $($job.out)"; break }
  $r = Check-Picture $png $exp ($job.mode -eq 'transparent')
  if ($r[0]) { Log "PASS $($job.out): $($r[1])" } else { $fails++; Log "FAIL $($job.out): $($r[1]). Going on." }

}
$pngs = (Get-ChildItem -Recurse -Filter *.png -Path $out -ErrorAction SilentlyContinue).Count
$secs = [int]((Get-Date) - $t).TotalSeconds
if ($fails -eq 0 -and $pngs -eq $jobs) { Log "PASS batch $pngs of $jobs PNGs in $secs s, all checked" } else { Log "FAIL batch stopped after $pngs of $jobs PNGs in $secs s (see the FAIL line above)" }
foreach ($f in 'nocturne','grid','constellation','mosaic','wave','howl','dot') {
  $n = (Get-ChildItem -Path (Join-Path $out 'transparent') -Filter "$($f)_*.png" -ErrorAction SilentlyContinue).Count
  if ($n) { Log "  $f : $n move frames" }
}


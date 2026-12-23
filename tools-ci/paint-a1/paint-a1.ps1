# Shape Up A1 (smoother attacks: swings, recoveries, walk halves, new super poses): ONE double-click. The paint recordings were made on GitHub runners
# (recordings-a1.zip, 152 jobs); this builds manifest.json from them and runs the Pigment paint batch (render-moves.ps1).
# Progress: moves\status-a1.txt, then moves\status.txt. Nothing is deleted: the older rec\ and expect\ files stay.
$ErrorActionPreference = 'Continue'
$here = $PSScriptRoot
$st = Join-Path $here 'status-a1.txt'; Set-Content $st ''
New-Item -ItemType Directory -Force -Path (Join-Path $here 'logs') | Out-Null
function Log($s) { "$(Get-Date -Format s) $s" | Add-Content $st; Write-Host $s }
$zipB1 = Join-Path $here 'recordings-a1.zip'
if (-not (Test-Path $zipB1)) { Log "FAIL recordings-a1.zip not found in $here"; exit 1 }
$tmp = Join-Path $here 'a1_merge'; if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
Expand-Archive -Force $zipB1 $tmp
$jobs = @(); foreach ($r in Get-ChildItem "$tmp\rec\*.json" | Sort-Object Name) {
  $b = $r.BaseName
  if (-not (Test-Path "$tmp\expect\$b.txt")) { Log "FAIL expect missing for $b"; exit 1 }
  $jobs += [ordered]@{ recording = "rec/$($r.Name)"; out = "out/transparent/$b.png"; mode = 'transparent' }
}
if ($jobs.Count -ne 152) { Log "FAIL expected 152 recordings, found $($jobs.Count)"; exit 1 }
$man = Join-Path $here 'manifest.json'
if (Test-Path $man) { Copy-Item -Force $man (Join-Path $here ('manifest_before_a1_' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.json')) }
[ordered]@{ format = 'pigment-studio-batch-v1'; jobs = $jobs } | ConvertTo-Json -Depth 4 | Set-Content $man
New-Item -ItemType Directory -Force -Path (Join-Path $here 'rec'), (Join-Path $here 'expect') | Out-Null
Copy-Item "$tmp\rec\*" (Join-Path $here 'rec') -Force; Copy-Item "$tmp\expect\*" (Join-Path $here 'expect') -Force
$zip = Join-Path $here 'recordings.zip'
if (Test-Path $zip) { Move-Item -Force $zip (Join-Path $here ('recordings_before_a1_' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.zip')) }
Log "PASS manifest with $($jobs.Count) jobs; starting the paint batch"
& (Join-Path $here 'render-moves.ps1')
Log "DONE paint batch (see status.txt)"

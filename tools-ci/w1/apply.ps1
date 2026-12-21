# W1 draft (VS loading card warm-up) applied to a COPY of a build folder's game dir. Usage: Apply-W1 <game dir of the copy> <sha of this file's commit>
function Apply-W1($g, $sha) {
  irm "https://raw.githubusercontent.com/heavenfort77-cpu/shape-up/$sha/tools-ci/w1/arcade.js" -OutFile (Join-Path $g 'arcade.js')
  $p = Join-Path $g 'index.html'; $s = [IO.File]::ReadAllText($p)
  $a1 = "    if (scene === 'fight') ShapeArcade.steps(dt);"; $b1 = "    if (scene === 'fight' || scene === 'load') ShapeArcade.steps(dt);"
  $a2 = "const CARD_IMG = P.map(p => { const im = new Image(); im.src"; $b2 = "const CARD_IMG = P.map(p => { const im = new Image(); im.onload = () => { im.decode().then(() => warmPush(im), () => warmPush(im)); }; im.src"
  if (-not $s.Contains($a1) -or -not $s.Contains($a2)) { Write-Output 'APPLY FAIL: wiring lines not found'; return }
  $s = $s.Replace($a1, $b1).Replace($a2, $b2); [IO.File]::WriteAllText($p, $s); Write-Output 'APPLY OK'
}

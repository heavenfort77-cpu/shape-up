// Test helper (leo 12-22: no special button): rolls a skill's motion into an input object, one numpad step per frame, then its button.
// motionAt(i, f, f0, p, slot, face): frame f of a run, motion starting at frame f0, painter p, slot special|rise|back|sup or a MORE1 slot, fighter facing.
// Returns true on the button frame. Steps facing right: 6 forward, 3 down-forward, 2 down, 1 down-back, 4 back.
const SEQ = { special: [2, 3, 6], rise: [6, 2, 3], back: [2, 1, 4], sup: [2, 3, 6, 2, 3, 6],
  // MORE1: the same motions on the other button family, and the level 1 and level 3 supers
  special2: [2, 3, 6], rise2: [6, 2, 3], back2: [2, 1, 4], sup1: [2, 3, 6, 2, 3, 6], sup3: [2, 1, 4, 2, 1, 4] };
function motionAt(i, f, f0, p, slot, face, btn) {
  const q = SEQ[slot], k = f - f0;
  if (k < 0 || k > q.length) return false;
  if (k < q.length) {
    const n = q[k], fw = n === 3 || n === 6, bk = n === 1 || n === 4;
    i.down = n < 4; i.right = (face || 1) === 1 ? fw : bk; i.left = (face || 1) === 1 ? bk : fw;
    return false;
  }
  const b = btn || (p[slot].btn === 'k' ? 'lk' : 'lp');
  i[b] = true; return true;
}
module.exports = { SEQ, motionAt };

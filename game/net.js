// Shape Up online versus: rollback netcode over any unreliable transport (WebRTC data channel, artifact room, or a fake link in tests).
// The match (modes.js) is deterministic: sim.js uses only + - * /, abs, min, max, floor and round, with no randomness.
// Each side shows its own input at once; a late remote input rewinds to that frame and replays (at most MAX_ROLLBACK frames).
'use strict';
(function (root) {

const NET_CONFIG = {
  // frames of input delay on both sides (2 = 33 ms): hides small lag without any rollback
  DELAY: 2,
  // most frames a late input can rewind (8 = 133 ms); past this the game waits for the other player
  MAX_ROLLBACK: 8,
  // most inputs sent in one packet; every packet repeats all inputs the other side has not acked, so a lost packet is covered by the next
  MAX_SEND: 32,
  // ring buffer length in frames (power of 2, larger than MAX_SEND + MAX_ROLLBACK + DELAY)
  RING: 64,
  // frames between desync checksums
  CHECK_EVERY: 30,
  // milliseconds with no packet before the other player counts as gone
  TIMEOUT_MS: 5000,
  // frames this side may run ahead of the other before it waits one frame (time sync)
  SYNC_LEAD: 1,
  // fewest frames between two time-sync waits
  SYNC_GAP: 10,
  // protocol version: both sides must match
  // EASY1 2026-12-22: bit 512 = the Easy button, so VERSION is 3
  // 2026-12-23: skills paint at most 3 tiles and Quadra's super is shorter (sim.js), so an old build would drift apart: VERSION is 4
  // KO1 2026-12-26: supers open with a freeze and the pause after a KO is longer, so VERSION is 5
  // MORE1 2026-12-26: second specials and three super levels (new fields and rules in sim.js), so VERSION is 6
  // FIT1 2026-12-27: hit areas follow the paintings, and the build with VERSION 6 was already packed for itch, so VERSION is 7
  // EASY3 2026-12-27: the Easy button reads its partner keys (new fields and rules in sim.js), so VERSION is 8
  VERSION: 8,
};

// ---------- input bits ----------
// B1 2026-12-22: 9 action bits, so an input is 2 bytes on the wire. leo 12-22 (motions only): the SP bit is gone and DEF moved
// from 512 to 256, so VERSION is 2 (a version 1 player gets 'different game version', never a wrong input)
// actions, never keys: a player's key rebinding changes nothing on the wire
const BIT = { left: 1, right: 2, up: 4, lp: 8, lk: 16, hp: 32, hk: 64, down: 128, df: 256, ez: 512 };
function packInput(i) { return (i.left ? 1 : 0) | (i.right ? 2 : 0) | (i.up ? 4 : 0) | (i.lp ? 8 : 0) | (i.lk ? 16 : 0) | (i.hp ? 32 : 0) | (i.hk ? 64 : 0) | (i.down ? 128 : 0) | (i.df ? 256 : 0) | (i.ez ? 512 : 0); }
function unpackInput(b, i) { i.left = !!(b & 1); i.right = !!(b & 2); i.up = !!(b & 4); i.lp = !!(b & 8); i.lk = !!(b & 16); i.hp = !!(b & 32); i.hk = !!(b & 64); i.down = !!(b & 128); i.df = !!(b & 256); i.ez = !!(b & 512); }

// ---------- match snapshots (keys taken once from the live objects, copied without allocation) ----------
const MATCH_KEYS = ['p0', 'p1', 'round', 'banner', 'ko', 'done', 'winner', 'lastRound'];
const GAME_KEYS = ['frame', 'over', 'winner'];
function makeSnapLayout(m) {
  return { fk: Object.keys(m.g.f[0]), pk: Object.keys(m.g.proj[0]), np: m.g.proj.length, nt: m.g.tiles.length };
}
function makeSnap(L) {
  const s = { m: {}, g: {}, wins: [0, 0], f: [{}, {}], proj: [], tiles: new Int8Array(L.nt) };
  for (let i = 0; i < L.np; i++) s.proj.push({});
  return s;
}
function saveSnap(L, m, s) {
  for (let k = 0; k < MATCH_KEYS.length; k++) s.m[MATCH_KEYS[k]] = m[MATCH_KEYS[k]];
  s.wins[0] = m.wins[0]; s.wins[1] = m.wins[1];
  const g = m.g;
  for (let k = 0; k < GAME_KEYS.length; k++) s.g[GAME_KEYS[k]] = g[GAME_KEYS[k]];
  for (let i = 0; i < 2; i++) { const a = g.f[i], d = s.f[i]; for (let k = 0; k < L.fk.length; k++) d[L.fk[k]] = a[L.fk[k]]; }
  for (let i = 0; i < L.np; i++) { const a = g.proj[i], d = s.proj[i]; for (let k = 0; k < L.pk.length; k++) d[L.pk[k]] = a[L.pk[k]]; }
  s.tiles.set(g.tiles);
}
function loadSnap(L, m, s) {
  for (let k = 0; k < MATCH_KEYS.length; k++) m[MATCH_KEYS[k]] = s.m[MATCH_KEYS[k]];
  m.wins[0] = s.wins[0]; m.wins[1] = s.wins[1];
  const g = m.g;
  for (let k = 0; k < GAME_KEYS.length; k++) g[GAME_KEYS[k]] = s.g[GAME_KEYS[k]];
  for (let i = 0; i < 2; i++) { const a = g.f[i], d = s.f[i]; for (let k = 0; k < L.fk.length; k++) a[L.fk[k]] = d[L.fk[k]]; }
  for (let i = 0; i < L.np; i++) { const a = g.proj[i], d = s.proj[i]; for (let k = 0; k < L.pk.length; k++) a[L.pk[k]] = d[L.pk[k]]; }
  g.tiles.set(s.tiles);
}

// ---------- checksum of the match state (FNV-1a over exact float bits) ----------
const _f64 = new Float64Array(1), _u32 = new Uint32Array(_f64.buffer);
function mix(h, v) {
  _f64[0] = typeof v === 'number' ? v : v ? 1 : 0;
  h = Math.imul(h ^ _u32[0], 16777619) >>> 0;
  return Math.imul(h ^ _u32[1], 16777619) >>> 0;
}
function checksum(L, m) {
  let h = 2166136261;
  h = mix(h, m.wins[0]); h = mix(h, m.wins[1]); h = mix(h, m.round); h = mix(h, m.banner); h = mix(h, m.ko);
  const g = m.g; h = mix(h, g.frame);
  for (let i = 0; i < 2; i++) { const a = g.f[i]; h = mix(h, a.x); h = mix(h, a.y); h = mix(h, a.vx); h = mix(h, a.vy); h = mix(h, a.hp); h = mix(h, a.st); h = mix(h, a.mv); h = mix(h, a.mf); h = mix(h, a.stun); h = mix(h, a.cd); h = mix(h, a.grab); h = mix(h, a.protect); h = mix(h, a.crouch ? 1 : 0); }
  for (let i = 0; i < L.np; i++) { const p = g.proj[i]; if (!p.on) continue; h = mix(h, i); h = mix(h, p.x); h = mix(h, p.y); h = mix(h, p.vx); }
  for (let i = 0; i < L.nt; i++) h = mix(h, g.tiles[i]);
  return h;
}

// ---------- packet layout: type u8, start u32, count u8, cur u32, ack i32, chkF i32, chkV u32, stamp u16, echo u16, then count inputs of 2 bytes (u16, B1) ----------
// T_INPUT 2 = 2-byte inputs (B1); a packet of the old 1-byte kind is ignored
const HEAD = 26, T_INPUT = 2;
function u32(b, o) { return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; }
function u16(b, o) { return (b[o] << 8) | b[o + 1]; }

// ---------- rollback session ----------
// opts: { modes, match, side (0 host, 1 guest), send(Uint8Array), now() ms }
function makeSession(opts) {
  const C = NET_CONFIG, N = C.RING, M = N - 1;
  const m = opts.match, modes = opts.modes, L = makeSnapLayout(m);
  const S = {
    side: opts.side, cur: 0, rConf: C.DELAY - 1, localTop: C.DELAY - 1, ack: C.DELAY - 1,
    inL: new Uint16Array(N), inR: new Uint16Array(N), rTag: new Int32Array(N).fill(-1), pred: new Uint16Array(N),
    chk: new Uint32Array(N), chkTag: new Int32Array(N).fill(-1), snaps: [], L,
    rollFrom: 0x7fffffff, remoteCur: 0, lastRecvMs: -1, lastWait: -100, stampIn: 0, stampAt: 0, rttMs: 0,
    chkSendF: -1, chkSendV: 0,
    stats: { rollbacks: 0, rolledFrames: 0, maxDepth: 0, stalls: 0, waits: 0, desyncs: 0, sent: 0, recv: 0, lost: false },
    in0: { left: false, right: false, up: false, down: false, light: false, special: false, defence: false, sup: false },
    in1: { left: false, right: false, up: false, down: false, light: false, special: false, defence: false, sup: false },
    out: new Uint8Array(HEAD + 2 * C.MAX_SEND), views: [], dv: null, onDesync: opts.onDesync || null,
  };
  for (let i = 0; i < N; i++) S.snaps.push(makeSnap(L));
  for (let n = 0; n <= C.MAX_SEND; n++) S.views.push(S.out.subarray(0, HEAD + 2 * n));
  S.dv = new DataView(S.out.buffer);
  for (let f = 0; f < C.DELAY; f++) { S.rTag[f & M] = f; S.inR[f & M] = 0; S.inL[f & M] = 0; }

  function simFrame(f) {
    const known = S.rTag[f & M] === f, rb = known ? S.inR[f & M] : S.inR[S.rConf & M];
    S.pred[f & M] = rb;
    const lb = S.inL[f & M];
    unpackInput(S.side === 0 ? lb : rb, S.in0); unpackInput(S.side === 0 ? rb : lb, S.in1);
    modes.matchStep(m, S.in0, S.in1);
  }
  // state at the start of frame f is final when every earlier frame had the real remote input
  function saveFrame(f) {
    saveSnap(L, m, S.snaps[f & M]);
    if (f - 1 <= S.rConf && f % C.CHECK_EVERY === 0) { const v = checksum(L, m); S.chk[f & M] = v; S.chkTag[f & M] = f; S.chkSendF = f; S.chkSendV = v; }
  }
  // one fixed step: returns 1 when the game advanced a frame, 0 when it waited for the other player
  function tick(localBits, nowMs) {
    if (S.stats.lost) return 0;
    if (S.lastRecvMs >= 0 && nowMs - S.lastRecvMs > C.TIMEOUT_MS) { S.stats.lost = true; return 0; }
    if (S.rollFrom < S.cur) {
      const from = S.rollFrom, depth = S.cur - from, h = m.g.onHit;
      m.g.onHit = null;
      loadSnap(L, m, S.snaps[from & M]);
      for (let f = from; f < S.cur; f++) { if (f > from) saveFrame(f); simFrame(f); }
      m.g.onHit = h;
      S.stats.rollbacks++; S.stats.rolledFrames += depth; if (depth > S.stats.maxDepth) S.stats.maxDepth = depth;
    }
    S.rollFrom = 0x7fffffff;
    if (S.cur - (S.rConf + 1) >= C.MAX_ROLLBACK) { S.stats.stalls++; send(nowMs); return 0; }
    // time sync: the side that runs ahead of the other's estimated frame waits one frame now and then
    const rttF = S.rttMs * 0.06, lead = S.cur - (S.remoteCur + rttF / 2);
    if (lead > C.SYNC_LEAD + 1 && S.cur - S.lastWait >= C.SYNC_GAP && S.stats.recv > 0) { S.lastWait = S.cur; S.stats.waits++; send(nowMs); return 0; }
    const lf = S.cur + C.DELAY;
    S.inL[lf & M] = localBits; S.localTop = lf;
    saveFrame(S.cur);
    simFrame(S.cur);
    S.cur++;
    send(nowMs);
    return 1;
  }
  function send(nowMs) {
    // always from the first input the other side lacks, oldest first, so a long loss never leaves a hole
    const dv = S.dv, from = S.ack + 1, n = Math.max(0, Math.min(C.MAX_SEND, S.localTop - from + 1));
    dv.setUint8(0, T_INPUT); dv.setUint32(1, from); dv.setUint8(5, n); dv.setUint32(6, S.cur); dv.setInt32(10, S.rConf);
    dv.setInt32(14, S.chkSendF); dv.setUint32(18, S.chkSendV); dv.setUint16(22, (nowMs & 0x7fff) | 0x8000); dv.setUint16(24, S.stampIn ? ((S.stampIn + (nowMs - S.stampAt)) & 0x7fff) | 0x8000 : 0);
    for (let k = 0; k < n; k++) { const v = S.inL[(from + k) & M]; S.out[HEAD + 2 * k] = v >> 8; S.out[HEAD + 2 * k + 1] = v & 255; }
    S.stats.sent++;
    opts.send(S.views[n]);
  }
  // bytes: Uint8Array of one packet
  function receive(bytes, nowMs) {
    const b = bytes;
    if (b.length < HEAD || b[0] !== T_INPUT) return;
    const from = u32(b, 1), n = b[5], rc = u32(b, 6), ack = u32(b, 10) | 0, cf = u32(b, 14) | 0, cv = u32(b, 18), stamp = u16(b, 22), echo = u16(b, 24);
    if (b.length < HEAD + 2 * n) return;
    S.stats.recv++; S.lastRecvMs = nowMs;
    if (rc > S.remoteCur) S.remoteCur = rc;
    if (ack > S.ack) S.ack = ack;
    // round trip: the other side echoes our stamp plus how long it held it, so echo is our send time
    if (echo) { const rtt = ((nowMs & 0x7fff) - (echo & 0x7fff) + 0x8000) & 0x7fff; if (rtt < 2000) S.rttMs = S.rttMs ? S.rttMs * 0.9 + rtt * 0.1 : rtt; }
    S.stampIn = stamp & 0x7fff; S.stampAt = nowMs;
    for (let k = 0; k < n; k++) {
      const f = from + k;
      if (f <= S.rConf || S.rTag[f & M] === f) continue;
      if (f > S.rConf + N - C.MAX_SEND) break;
      const v = (b[HEAD + 2 * k] << 8) | b[HEAD + 2 * k + 1];
      S.inR[f & M] = v; S.rTag[f & M] = f;
      if (f < S.cur && S.pred[f & M] !== v && f < S.rollFrom) S.rollFrom = f;
    }
    while (S.rTag[(S.rConf + 1) & M] === S.rConf + 1) S.rConf++;
    if (cf >= 0 && S.chkTag[cf & M] === cf && S.chk[cf & M] !== cv) { S.stats.desyncs++; if (S.onDesync) S.onDesync(cf); }
  }
  S.tick = tick; S.receive = receive; S.checksum = () => checksum(L, m);
  return S;
}

// ---------- transports ----------
// WebRTC with copy-paste codes (no server; Google public STUN). Works on itch.io and any normal page; claude.ai artifacts block WebRTC.
const RTC_CONFIG = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] };
async function packCode(desc) {
  const txt = JSON.stringify({ v: NET_CONFIG.VERSION, t: desc.type, s: desc.sdp });
  if (typeof CompressionStream === 'undefined') return 'R' + btoa(unescape(encodeURIComponent(txt)));
  const z = await new Response(new Blob([txt]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
  let s = ''; const u = new Uint8Array(z); for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return 'Z' + btoa(s);
}
async function unpackCode(code) {
  code = String(code).replace(/\s+/g, '');
  let txt;
  if (code[0] === 'R') txt = decodeURIComponent(escape(atob(code.slice(1))));
  else if (code[0] === 'Z') {
    const bin = atob(code.slice(1)), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    txt = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  } else throw new Error('not a Shape Up code');
  const o = JSON.parse(txt);
  if (o.v !== NET_CONFIG.VERSION) throw new Error('other player has a different game version');
  return { type: o.t, sdp: o.s };
}
function iceDone(pc) {
  return new Promise(res => {
    if (pc.iceGatheringState === 'complete') return res();
    const t = setTimeout(res, 4000);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
  });
}
// host: makeRtcHost() -> { code (promise), accept(answerCode), link }
// guest: makeRtcGuest(offerCode) -> { code (promise), link }
// link: { onopen, onclose, onctl(obj), oninput(bytes), sendCtl(obj), sendInput(u8), close() }
function wireLink(pc, link) {
  link.close = () => { try { pc.close(); } catch (e) { /* already closed */ } };
  const setup = (ch) => {
    ch.binaryType = 'arraybuffer';
    if (ch.label === 'ctl') {
      link._ctl = ch;
      ch.onopen = () => { if (link.onopen) link.onopen(); };
      ch.onclose = () => { if (link.onclose) link.onclose(); };
      ch.onmessage = e => { let o; try { o = JSON.parse(e.data); } catch (err) { return; } if (link.onctl) link.onctl(o); };
    } else {
      link._in = ch;
      ch.onmessage = e => { if (link.oninput) link.oninput(new Uint8Array(e.data)); };
    }
  };
  link.sendCtl = o => { if (link._ctl && link._ctl.readyState === 'open') link._ctl.send(JSON.stringify(o)); };
  link.sendInput = u8 => { if (link._in && link._in.readyState === 'open') link._in.send(u8); };
  return setup;
}
function makeRtcHost() {
  const pc = new RTCPeerConnection(RTC_CONFIG), link = {};
  const setup = wireLink(pc, link);
  setup(pc.createDataChannel('ctl', { ordered: true }));
  setup(pc.createDataChannel('in', { ordered: false, maxRetransmits: 0 }));
  const code = (async () => { await pc.setLocalDescription(await pc.createOffer()); await iceDone(pc); return packCode(pc.localDescription); })();
  return { code, link, pc, accept: async (answer) => { await pc.setRemoteDescription(await unpackCode(answer)); } };
}
function makeRtcGuest(offer) {
  const pc = new RTCPeerConnection(RTC_CONFIG), link = {};
  const setup = wireLink(pc, link);
  pc.ondatachannel = e => setup(e.channel);
  const code = (async () => {
    await pc.setRemoteDescription(await unpackCode(offer));
    await pc.setLocalDescription(await pc.createAnswer()); await iceDone(pc); return packCode(pc.localDescription);
  })();
  return { code, link, pc };
}
// short room codes through the free public PeerJS broker (0.peerjs.com) for the handshake only; play itself is direct WebRTC.
// PeerJS (MIT) ships as lib/peerjs-1.5.4.min.js and is loaded only when online play opens.
const PEER_PREFIX = 'shapeup-v' + NET_CONFIG.VERSION + '-';
// 5 letters, no look-alikes (no I, O, 0, 1)
function newRoomCode(rand) { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = ''; for (let i = 0; i < 5; i++) c += A[Math.floor(rand() * A.length)]; return c; }
function peerLink(peer) {
  const link = {}; let opened = 0;
  link.close = () => { try { peer.destroy(); } catch (e) { /* gone */ } };
  link.sendCtl = o => { if (link._ctl && link._ctl.open) link._ctl.send(o); };
  link.sendInput = u8 => { if (link._in && link._in.open) link._in.send(u8); };
  link._take = (conn) => {
    conn.on('open', () => { opened++; if (opened === 2 && link.onopen) link.onopen(); });
    conn.on('close', () => { if (link.onclose) link.onclose(); });
    if (conn.label === 'ctl') { link._ctl = conn; conn.on('data', d => { if (link.onctl && d && typeof d === 'object') link.onctl(d); }); }
    else { link._in = conn; conn.on('data', d => { if (link.oninput) link.oninput(d instanceof ArrayBuffer ? new Uint8Array(d) : d instanceof Uint8Array ? d : new Uint8Array(0)); }); }
  };
  return link;
}
// host: makePeerHost(PeerCtor, code) -> { ready (promise of the code), link }
function makePeerHost(PeerCtor, code) {
  const peer = new PeerCtor(PEER_PREFIX + code), link = peerLink(peer);
  peer.on('connection', conn => { if (conn.label === 'ctl' || conn.label === 'in') link._take(conn); });
  peer.on('error', e => { if (link.onerror) link.onerror(e); });
  const ready = new Promise((res, rej) => { peer.on('open', () => res(code)); peer.on('error', rej); });
  return { ready, link, peer };
}
function makePeerJoin(PeerCtor, code) {
  const peer = new PeerCtor(), link = peerLink(peer);
  peer.on('error', e => { if (link.onerror) link.onerror(e); });
  peer.on('open', () => {
    const to = PEER_PREFIX + String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');
    link._take(peer.connect(to, { label: 'ctl', reliable: true, serialization: 'json' }));
    link._take(peer.connect(to, { label: 'in', reliable: false, serialization: 'raw' }));
  });
  return { link, peer };
}
// artifact room (claude.ai live channel): same link shape; messages may drop, which rollback already covers.
// The room capability only sends JSON, so input packets travel as plain number arrays (an allocation per packet, room only).
function makeRoomLink(room, roomName, myId) {
  const link = {}, r = roomName ? room.join(roomName) : room;
  const peers = new Set();
  r.on('ctl', (d, from) => { if (!d || d.from === myId) return; if (!peers.has(d.from)) { peers.add(d.from); if (link.onopen) link.onopen(); } if (link.onctl) link.onctl(d.o); });
  r.on('in', (d) => { if (!d || d.from === myId || !Array.isArray(d.b)) return; if (link.oninput) link.oninput(Uint8Array.from(d.b)); });
  // a viewer without permission to send gets a refusal on emit: report it once instead of failing silently
  let refused = false;
  const fail = e => { if (refused) return; refused = true; if (link.onerror) link.onerror(e || new Error('room refused')); };
  const emit = (t, d) => { try { const p = r.emit(t, d); if (p && typeof p.catch === 'function') p.catch(fail); } catch (e) { fail(e); } };
  link.sendCtl = o => emit('ctl', { from: myId, o });
  link.sendInput = u8 => emit('in', { from: myId, b: Array.from(u8) });
  link.close = () => { if (r.leave) r.leave(); };
  return link;
}

const API = { NET_CONFIG, BIT, packInput, unpackInput, makeSnapLayout, makeSnap, saveSnap, loadSnap, checksum, makeSession, makeRtcHost, makeRtcGuest, makeRoomLink, makePeerHost, makePeerJoin, newRoomCode, packCode, unpackCode, HEAD };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ShapeNet = API;
})(typeof window !== 'undefined' ? window : globalThis);

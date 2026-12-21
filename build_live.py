"""Live-watch batches: each fighter's final recording cut into apply_batch-sized passes for an attached Pigment window
(limits from Pigment docs: 64 events and 2,048 samples per pass; kept to 900 samples for the 1,023 command cap).
The brush keeps its paint between passes of one attachment, so nothing is repeated."""
import json, sys
MAX_EV, MAX_SAMPLES = 60, 900
out = {}
for fid in ['nocturne', 'grid', 'constellation', 'mosaic', 'wave', 'howl', 'dot', 'block']:
    rec = json.load(open('p4/rec/nocturne_f6.json' if fid == 'nocturne' else f'pf/{fid}/rec/{fid}_f6.json'))
    passes, cur, ns, load = [], [], 0, {}
    pending = {}
    for e in rec['events']:
        n = len(e.get('samples', [])) if e['type'] == 'stroke' else 0
        if e['type'] == 'stroke' and (len(cur) + 1 > MAX_EV or ns + n > MAX_SAMPLES):
            passes.append(cur); cur, ns = [], 0
        if e['type'] in ('set_mix', 'service'): load[e['brush']] = [e]
        elif e['type'] == 'auto_flow': load.setdefault(e['brush'], []).append(e); load[e['brush']] = load[e['brush']][-2:]
        cur.append(e); ns += n
    if cur: passes.append(cur)
    out[fid] = {'canvas': [rec['canvas_width'], rec['canvas_height']], 'passes': passes}
    print(fid, 'passes', len(passes), 'max events', max(len(p) for p in passes), 'max samples', max(sum(len(x.get('samples', [])) for x in p) for p in passes))
for fid, v in out.items(): json.dump(v, open(f'live/{fid}.json', 'w'))

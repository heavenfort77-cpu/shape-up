import json, sys, collections
for id in sys.argv[1:]:
    d = json.load(open(f'trace_{id}.json')); ev = d['traceEvents'] if isinstance(d, dict) else d
    names = {}
    for e in ev:
        if e.get('ph') == 'M' and e.get('name') == 'thread_name': names[(e['pid'], e['tid'])] = e['args']['name']
    fa = sorted(e['ts'] for e in ev if e.get('name') == 'FireAnimationFrame')
    gaps = [(fa[i-1], fa[i]) for i in range(1, len(fa)) if fa[i] - fa[i-1] > 30000]
    print(id, 'rAF events', len(fa), 'gaps>30ms', len(gaps))
    for a, b in gaps:
        c = collections.Counter()
        for e in ev:
            if e.get('ph') == 'X' and 'dur' in e and e['ts'] < b and e['ts'] + e['dur'] > a and e['dur'] > 2000:
                c[(names.get((e['pid'], e['tid']), '?'), e['name'])] = max(c[(names.get((e['pid'], e['tid']), '?'), e['name'])], e['dur'] / 1000)
        print(f'  gap {(b-a)/1000:.1f} ms:', ', '.join(f'{t}:{n} {v:.1f}' for (t, n), v in c.most_common(8)))

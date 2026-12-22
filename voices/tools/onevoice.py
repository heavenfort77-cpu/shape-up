"""Hard check: all four names of a fighter come from one base voice, with one pitch setting. Usage: onevoice.py <report.json or clips dir> [out report]. Exit 1 on any mix."""
import sys, json, glob, re, os
from lines import *
P = sys.argv[1]; R = json.load(open(P)) if P.endswith('.json') else [json.load(open(p)) for p in sorted(glob.glob(P + '/*.json'))]; bad = 0; F = {}
for r in R:
    f, sl = r['key'].split('_')[:2]; b = re.search(r'_(qwen_ref\d|kokoro_ref\d|mix\d|pick\d|a\d+s\d+)_', r['take']).group(1); r['base'] = b; F.setdefault(f, {})[sl] = b
for f, d in F.items():
    one = len(set(d.values())) == 1; full = set(d) == set(SLOTS); bad += not (one and full); print('PASS' if one and full else 'FAIL', FIGHTERS[f]['name'], d)
if len(sys.argv) > 2: json.dump(R, open(sys.argv[2], 'w'), indent=1)
sys.exit(bool(bad))

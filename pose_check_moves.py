"""Pose gate for the painted move frames: every STYLE key pose of a fighter on the VRoid rig, judged by pose_check limits.
Usage: python3 pose_check_moves.py <fid>  (fid as in fighters_cfg / 'nocturne'). Exit 1 on any FAIL."""
import os, sys, json
fid = sys.argv[1]; sys.argv = sys.argv[:1]
import pose_check as pc, swirl_fighter as sf
# M7: POSES env (space separated) for the extra poses; finish needs stance in the list (it sets the fighter's scale)
POSES = os.environ.get('POSES', 'stance lightWind lightHit specWind specHit def superWind superHit').split()
nbad = 0; res = {}
for p in POSES:
    os.environ['POSE'] = f'style:{fid}:{p}'
    arm = sf.build('girl.glb', paint=False); m = pc.measure(arm); bad = pc.judge(m); res[p] = bad; nbad += len(bad)
    print(f'{fid} {p}: {"PASS" if not bad else "FAIL"}', *bad, sep='\n  ', flush=True)
json.dump(res, open(f'pose_check_moves_{fid}.json', 'w'), indent=1)
print(f'MOVES POSE GATE {fid}: {len(POSES) - sum(1 for v in res.values() if v)} of {len(POSES)} PASS'); sys.exit(1 if nbad else 0)

"""Run one of our bpy scripts inside a Blender install (laptop route): blender -b --factory-startup --python bl_run.py -- script.py args...
Puts this folder on sys.path and gives the script the argv it expects (script, args...)."""
import os, sys, runpy
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); os.chdir(here)
args = sys.argv[sys.argv.index('--') + 1:]
sys.argv = args
try: runpy.run_path(args[0], run_name='__main__')
except SystemExit as e:
    code = e.code if isinstance(e.code, int) else (0 if e.code is None else 1)
    sys.stdout.flush(); os._exit(code)
sys.stdout.flush(); os._exit(0)

"""Inline every <script src="..."> of index.html -> build/shape-up.html (the one-file build for the artifact)."""
import os, re
# LOAD1: whole-line comments stay in the source and leave the built page (about 150 KB less before the title)
def code(t): return re.sub(r'(?m)^[ \t]*//.*\n', '', t)
G = os.path.join(os.path.dirname(__file__), '..'); s = open(f'{G}/index.html').read()
s = re.sub(r'<script src="([\w.-]+)"></script>', lambda m: '<script>\n' + open(f'{G}/{m.group(1)}').read() + '\n</script>', s)
s = code(s); open(f'{G}/build/shape-up.html', 'w').write(s); print('build KB', len(s) // 1024)

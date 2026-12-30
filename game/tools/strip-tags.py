# drops the tag chunk (C2PA) that the project share adds to saved .webp files: python3 tools/strip-tags.py fx/*.webp
import struct, sys
for p in sys.argv[1:]:
    b = open(p, 'rb').read(); i = 12; out = b''; n = 0
    while i + 8 <= len(b):
        l = struct.unpack('<I', b[i + 4:i + 8])[0]; e = i + 8 + l + (l & 1)
        if b[i:i + 4] in (b'C2PA', b'XMP ', b'EXIF'): n += 1
        else: out += b[i:e]
        i = e
    if n: open(p, 'wb').write(b'RIFF' + struct.pack('<I', 4 + len(out)) + b'WEBP' + out)

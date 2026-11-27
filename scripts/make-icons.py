import struct, zlib
from pathlib import Path

def inside_round(x,y,left,top,right,bottom,radius):
    cx=min(max(x,left+radius),right-radius);cy=min(max(y,top+radius),bottom-radius)
    return (x-cx)**2+(y-cy)**2<=radius**2

def color(x,y):
    if inside_round(x,y,92,92,420,420,100):
        if 202<=x<=334 and abs(y-256)<=(334-x)*.6:return (24,33,22)
        return (193,245,141)
    return (16,17,19)
for size in (192,512):
    raw=bytearray()
    for y in range(size):
        raw.append(0)
        for x in range(size):
            samples=[color((x+dx)*512/size,(y+dy)*512/size) for dx,dy in ((.25,.25),(.75,.25),(.25,.75),(.75,.75))]
            raw.extend(round(sum(c[i] for c in samples)/4) for i in range(3))
    def chunk(kind,data):return struct.pack('!I',len(data))+kind+data+struct.pack('!I',zlib.crc32(kind+data)&0xffffffff)
    png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!2I5B',size,size,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(bytes(raw),9))+chunk(b'IEND',b'')
    Path(f'public/icon-{size}.png').write_bytes(png)

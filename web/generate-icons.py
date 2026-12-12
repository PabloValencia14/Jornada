import struct,zlib,math
from pathlib import Path
out=Path(__file__).parent
def chunk(tag, data): return struct.pack(">I",len(data))+tag+data+struct.pack(">I",zlib.crc32(tag+data)&0xffffffff)
for size in (192,512):
 rows=[]
 for y in range(size):
  row=bytearray([0])
  for x in range(size):
   a=(x+.5)*512/size-256;b=(y+.5)*512/size-256
   ring=abs(math.hypot(a,b)-151)<12
   vertical=abs(a)<12.5 and -101<=b<=9
   dx,dy=78,48;t=max(0,min(1,(a*dx+(b-9)*dy)/(dx*dx+dy*dy)))
   diagonal=math.hypot(a-t*dx,b-9-t*dy)<12.5
   row.extend((250,248,241) if ring or vertical or diagonal else (36,92,72))
  rows.append(row)
 png=b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">2I5B",size,size,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(b"".join(rows),9))+chunk(b"IEND",b"")
 (out/f"icon-{size}.png").write_bytes(png)

"""Crop the original illustrated assets into Canvas textures."""
from pathlib import Path
from PIL import Image,ImageOps
import numpy as np
from scipy.ndimage import label,find_objects,binary_dilation

root=Path(__file__).resolve().parents[1]
master=root/'production/masters'
target=root/'assets'
def save(im,filename,cap,q):
 path=target/filename
 path.parent.mkdir(parents=True,exist_ok=True)
 while q>=58:
  im.save(path,quality=q,method=6)
  if path.stat().st_size<=cap:return
  q-=3
 raise RuntimeError(filename)

sheet=Image.open(master/'props.webp').convert('RGBA')
a=np.array(sheet.getchannel('A'))
regions,n=label(a>86)
sizes=np.bincount(regions.ravel())
boxes=find_objects(regions)
top=sorted(range(1,n+1),key=lambda i:sizes[i],reverse=True)[:6]
mid=lambda i,j:(boxes[i-1][j].start+boxes[i-1][j].stop)/2
top.sort(key=lambda i:mid(i,0))
ordered=sorted(top[:3],key=lambda i:mid(i,1))+sorted(top[3:],key=lambda i:mid(i,1))
names=['cloth-small','cloth-long','balloon','gate','lock','wood']
ranges=[(140,120),(175,120),(126,176),(150,116),(100,112),(176,90)]
for i,name,size in zip(ordered,names,ranges):
 row,col=boxes[i-1]; x0=max(0,col.start-3);x1=min(sheet.width,col.stop+3)
 y0=max(0,row.start-3);y1=min(sheet.height,row.stop+3)
 crop=sheet.crop((x0,y0,x1,y1))
 mask=binary_dilation(regions[y0:y1,x0:x1]==i,iterations=3)
 crop.putalpha(Image.fromarray(np.where(mask,a[y0:y1,x0:x1],0).astype('uint8')))
 save(ImageOps.contain(crop,size,Image.Resampling.LANCZOS),'props/'+name+'.webp',9500,85)
map_base=ImageOps.fit(Image.open(master/'route.webp'),(574,1020),Image.Resampling.LANCZOS)
save(map_base,'scenes/route.webp',125000,82)

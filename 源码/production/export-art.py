"""Crop the AI-painted master sheets into deployable WebP sprites."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageOps
from scipy.ndimage import label, binary_dilation, find_objects

ROOT=Path(__file__).resolve().parents[1]
MASTERS=ROOT/'production/masters'
ASSETS=ROOT/'assets'
routes=['red','blue','yellow','green','purple']

def master(name):
 return Image.open(MASTERS/(name+'.webp'))

def save(image,path,limit,quality=88):
 path=ASSETS/(path+'.webp')
 path.parent.mkdir(exist_ok=True)
 while True:
  image.save(path,format='webp',quality=quality,method=6)
  if path.stat().st_size<=limit or quality<=62:break
  quality-=3
 assert path.stat().st_size<=limit,(path,path.stat().st_size)

def split(im,nx,ny):
 for y in range(ny):
  for x in range(nx):
   yield im.crop((x*im.width//nx,y*im.height//ny,(x+1)*im.width//nx,(y+1)*im.height//ny))

def isolated(im,nx,ny):
 alpha=np.asarray(im.getchannel('A'))
 groups,total=label(alpha>86)
 sizes=np.bincount(groups.ravel()); boxes=find_objects(groups)
 top=sorted(range(1,total+1),key=lambda i:sizes[i],reverse=True)[:nx*ny]
 def mid(index,axis):
  span=boxes[index-1][axis]
  return (span.start+span.stop)/2
 top.sort(key=lambda i:mid(i,0))
 for i in range(ny):
  for index in sorted(top[i*nx:(i+1)*nx],key=lambda i:mid(i,1)):
   row,col=boxes[index-1]
   y0=max(0,row.start-3);y1=min(im.height,row.stop+3)
   x0=max(0,col.start-3);x1=min(im.width,col.stop+3)
   mask=binary_dilation(groups[y0:y1,x0:x1]==index,iterations=3)
   crop=im.crop((x0,y0,x1,y1))
   crop.putalpha(Image.fromarray(np.where(mask,alpha[y0:y1,x0:x1],0).astype('uint8')))
   yield crop

def trim(im):
 alpha=im.getchannel('A')
 box=alpha.point(lambda n:255 if n>50 else 0).getbbox()
 assert box
 return im.crop(box)

def fit(im,width,height,single=False):
 if single:
  alpha=np.asarray(im.getchannel('A'))
  groups,total=label(alpha>93)
  biggest=int(np.bincount(groups.ravel())[1:].argmax())+1 if total else 0
  if biggest:
   region=binary_dilation(groups==biggest,iterations=2)
   im.putalpha(Image.fromarray(np.where(region,alpha,0).astype('uint8')))
 return ImageOps.contain(trim(im),(width,height),Image.Resampling.LANCZOS)

for image,name in zip(split(master('lands'),2,3),['dawn','morning','noon','sunset','night','home'],strict=True):
 image=ImageOps.fit(image,(750,390 if name=='home' else 405),Image.Resampling.LANCZOS,centering=(.5,.45))
 save(image,'scenes/'+name,65_000)

home=ImageOps.fit(master('home'),(750,1334),Image.Resampling.LANCZOS)
save(home,'scenes/home',205_000,85)

for art,route in zip(isolated(master('cast'),5,1),routes,strict=True):
 save(fit(art,180,235),'cast/'+route+'-stand',18_000)
names=['red-ticket','red-unfold','red-sit','red-walk','blue-phone','blue-sip','yellow-perk','yellow-walk',
       'green-tea','green-walk','purple-blink','purple-yawn']
for im,n in zip(split(master('poses'),4,3),names,strict=True):
 save(fit(im,185,235,single=True),'cast/'+n,18_000)

dims={
 (2,'down'):(140,160),(2,'up'):(140,160),(2,'right'):(160,135),
 (4,'down'):(150,175),(4,'up'):(150,175),(4,'right'):(175,145),
 (6,'down'):(165,295),(6,'up'):(165,295),(6,'right'):(305,165)
}
recolor={'red':.015,'blue':.59,'yellow':.117,'green':.37,'purple':.763}
for i,art in enumerate(isolated(master('buses'),3,3)):
 cap=[2,4,6][i//3];direction=['down','up','right'][i%3]
 art=fit(art,*dims[cap,direction])
 hsv=np.asarray(art.convert('RGB').convert('HSV')).copy()
 # Warm grey roofs, windows, wheel and brown outline retain their original values.
 mask=(hsv[:,:,0]<23)&(hsv[:,:,1]>78)&(hsv[:,:,2]>110)
 for c in routes:
  h=hsv.copy()
  h[:,:,0][mask]=round(255*recolor[c])
  if c=='yellow':
   h[:,:,2][mask]=np.minimum(255,h[:,:,2][mask].astype('float32')*1.14)
  draft=Image.fromarray(h,'HSV').convert('RGBA')
  draft.putalpha(art.getchannel('A'))
  save(draft,f'vehicles/{cap}-{direction}-{c}',15_000)

for i,art in enumerate(isolated(master('deco'),4,4),1):
 if i==16:
  save(fit(art,190,185),'scenes/garage',35_000)

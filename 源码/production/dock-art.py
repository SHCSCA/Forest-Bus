"""Rebuild the two 3.2.2 UI sprites from the station's original painted timber."""
from pathlib import Path
from math import cos, sin, pi
from PIL import Image, ImageDraw

props = Path(__file__).resolve().parents[1] / 'assets' / 'props'
ss = 2

def sprite(size):
    return Image.new('RGBA', tuple(n*ss for n in size))

def box(draw, xy, radius, fill, outline=None, weight=1):
    draw.rounded_rectangle(tuple(round(ss*n) for n in xy), radius=radius*ss, fill=fill, outline=outline, width=weight*ss)

def stroke(draw, pts, fill, weight=1):
    draw.line([(round(ss*x), round(ss*y)) for x,y in pts], fill=fill, width=max(1,round(weight*ss)), joint='curve')

def oval(draw, xy, fill, ink=None, weight=1):
    draw.ellipse(tuple(round(ss*n) for n in xy),fill,ink,round(weight*ss))

def poly(draw,pts,fill):
    draw.polygon([(round(ss*x),round(ss*y)) for x,y in pts], fill)

def leaf(draw, x, y, length, theta, color):
    dx,dy=cos(theta),sin(theta)
    pts=[]
    for side in (1,-1):
        for j in (range(11) if side==1 else range(10,-1,-1)):
            t=j/10;w=length*.22*sin(pi*t)*side
            pts.append((x+dx*length*t-dy*w,y+dy*length*t+dx*w))
    poly(draw,pts,'#455338')
    inner=[(x+(a-x)*.88+1,y+(b-y)*.85-.4) for a,b in pts]
    poly(draw,inner,color)
    stroke(draw,[(x,y),(x+dx*length*.77,y+dy*length*.77)],'#b4b676',.9)

def save(im,name,size,quality):
    im.resize(size, Image.Resampling.LANCZOS).save(props / name, 'WEBP',quality=quality,method=6)

# Preserve the grain and warm paint of the original station furnishings.
bar = sprite((750,176)); d=ImageDraw.Draw(bar)
grain_source = Path(__file__).resolve().parent / 'masters' / 'dock-grain.webp'
grain = Image.open(grain_source).convert('RGB').resize((750*ss,151*ss))
bar.paste(grain,(0,24*ss));box(d,(-15,21,766,169),19,None,'#765334',3)
stroke(d,[(34,35),(138,32),(288,33),(449,30),(634,31),(711,34)],'#e1b278',2)
stroke(d,[(37,146),(210,150),(395,147),(593,150),(715,146)],'#774c32',3)
for pos in [8,706]:
    box(d,(pos+2,20,pos+39,162),12,'#69482e','#704c30',2)
    box(d,(pos,12,pos+35,154),12,'#b58150','#6a482c',2)
    box(d,(pos+3,18,pos+7,143),2,'#d09b62')
    for k in [12,17,26]:
        stroke(d,[(pos+k+1.3*sin(t*.08+k),t) for t in range(32,144,3)],'#986a43',1.4)
    oval(d,(pos,9,pos+35,31),'#e5b880','#69492f',2)
    oval(d,(pos+5,13,pos+30,26),None,'#ba895c',1)
    oval(d,(pos+12,16,pos+22,22),None,'#b2885c',1)
    oval(d,(pos+11,66,pos+18,74),'#735136','#e2ad6f',1)
for x,y,direction in [(13,132,1),(738,136,-1)]:
    stem=[(x+direction*j,y-j*.32+3*sin(j/15)) for j in range(0,73,3)]
    stroke(d,stem,'#5d6342',3)
    for i,(offset,tilt) in enumerate([(8,-.9),(16,.45),(30,-.71),(40,.29),(51,-.74)]):
        leaf(d,x+direction*offset,y-offset*.32+2,19+i*1.3,tilt if direction==1 else pi-tilt,['#879360','#9da16a','#72835a'][i%3])
save(bar,'dock-wood.webp',(750,176),77)

btn=sprite((184,176)); d=ImageDraw.Draw(btn)
box(d,(5,14,178,168),33,'#65452d','#573b2b',3)
box(d,(6,8,177,158),32,'#b08253','#785437',3)
box(d,(7,4,176,151),31,'#e4bd8a','#7b5637',3)
box(d,(11,7,172,145),28,'#fff0ce','#ffe6b6',2)
box(d,(16,12,167,140),25,'#f0d8ad','#c9986b',2)
# Texture through a mask leaves the top edge and the bottom base uninterrupted.
inner=Image.new('L',btn.size);box(ImageDraw.Draw(inner),(18,14,165,138),24,255)
art=Image.open(props/'wood.webp').convert('RGB').crop((20,19,155,67)).resize(btn.size)
wash=Image.blend(Image.new('RGB',btn.size,'#f7e7c7'),art,.31)
btn.paste(wash,(0,0),inner)
for i in range(3):
    pts=[(28+j,24+i*49+1.4*sin(j/24+i)) for j in range(114)]
    stroke(d,pts,'#e7cba6',.45)
save(btn,'btn-tile.webp',(184,176),81)
assert sum((props/n).stat().st_size for n in ('dock-wood.webp','btn-tile.webp')) <= 18_000

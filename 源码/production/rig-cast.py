"""Pack registered head, forearm and accessory layers for the Canvas character rigs.

Coordinates below are tenths of a sprite's painted bounding box. The anchor is a
real joint (neck, elbow, shoulder, or tail root). A small underlap keeps the
neck and sleeve attached while allowing the joint to turn continuously.
"""
from pathlib import Path
import json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import distance_transform_edt, label

ROOT = Path(__file__).resolve().parents[1]
def joint(pivot, contour):
    return pivot, [tuple(map(float,p.split(','))) for p in contour.split()]
def head(pivot, contour):
    return joint(pivot, '0,-1 11,-1 ' + contour + ' -1,0')
def make(color, pose, head_joint, arm_joint=None, extra=None, protected=None):
    specs = dict(head=head_joint)
    if arm_joint: specs['hand']=arm_joint
    if extra: specs.update(extra)
    source=Image.open(ROOT/'assets'/'cast'/f'{color}-{pose}.webp').convert('RGBA')
    size=(round(182*source.width/source.height),182)
    pixels=np.array(source.resize(size,Image.Resampling.LANCZOS))
    w,h=size
    alpha=pixels[:,:,3].astype(float)/255
    def stencil(contour):
        mask=Image.new('L',(4*w,4*h))
        ImageDraw.Draw(mask).polygon([(4*w*x/10,4*h*y/10) for x,y in contour],fill=255)
        return np.array(mask.resize((w,h),Image.Resampling.LANCZOS)).astype(float)/255
    # Front pieces take precedence where the cup/straw or hand crosses the muzzle.
    parts={}
    remainder=np.ones_like(alpha)
    for name,(pivot,points) in reversed(list(specs.items())):
        support=stencil(points)*remainder
        a=(alpha*support*255).astype('uint8')
        layer=pixels.copy();layer[:,:,3]=a
        im=Image.fromarray(layer);bounds=im.getbbox()
        if not bounds:raise ValueError((color,pose,name))
        parts[name]=(im.crop(bounds),bounds[:2],pivot)
        remainder*=1-stencil(points)
    base_a=alpha*remainder
    # Keep the connected torso and both shoes. Tiny orphan pixels from a straw
    # or a feather must leave with the moving part, never hang in the air.
    islands,count=label(base_a>.08)
    if count:
        sizes=np.bincount(islands.ravel());sizes[0]=0
        keep=sizes>max(6,.012*sizes.max());keep[0]=False
        base_a[~keep[islands]]=0
    core=base_a>.5
    dist,(ys,xs)=distance_transform_edt(~core,return_indices=True)
    yy,xx=np.mgrid[0:h,0:w]
    px,py=protected or (5.05,4.15)
    torso=((xx/w*10-px)/2.05)**2+((yy/h*10-py)/1.95)**2<1
    under=(alpha>.3)&(base_a<.5)&((dist<h*.020)|torso)
    pixels[under,:3]=pixels[ys[under],xs[under],:3]
    pixels[:,:,3]=(np.where(under,alpha,base_a)*255).astype('uint8')
    im=Image.fromarray(pixels);bounds=im.getbbox()
    parts['base']=(im.crop(bounds),bounds[:2],(5,10))
    order=['base']+list(specs)
    atlas=Image.new('RGBA',(sum(parts[k][0].width+3 for k in order),max(v[0].height for v in parts.values())+2))
    meta=[w,h]; left=1
    for k in order:
        patch,offset,pivot=parts[k];atlas.paste(patch,(left,1))
        meta.append([k,left,1,patch.width,patch.height,*offset,round(pivot[0]*w/10),round(pivot[1]*h/10)])
        left+=patch.width+3
    atlas.save(ROOT/'assets'/'cast'/f'rig-{color}-{pose}.webp',quality=71,method=6,alpha_quality=90)
    catalog[color+'-'+pose]=meta

catalog={}
# Red fox's folding stool, ticket and watch hand are part of her drawn costume.
for pose in ['stand','ticket','unfold','sit']:
    if pose=='stand':
        hd=head((5.1,2.45),'11,2.05 7.5,2.2 6.0,2.55 4.1,2.32 3.1,2.06 1.0,2.03')
        arm=joint((4.0,3.65),'2.8,3.5 3.6,3.45 4.2,3.62 4.05,5.8 4.4,6.0 6.6,6.0 6.5,8.6 1.95,8.7 1.7,6.1 3.2,5.8')
        ext=None
    elif pose=='ticket':
        hd=head((5.8,2.93),'11,2.45 7.7,2.46 6.9,2.97 5.8,3.0 4.3,2.65 3.3,2.5 1.0,2.4')
        arm=joint((7.35,4.65),'7.4,3.8 7.8,3.65 7.9,2.2 10.2,1.95 10.5,3.6 8.9,4.25 8.6,4.95 7.5,5.25 7.18,4.85')
        ext=None
    elif pose=='unfold':
        hd=head((5.53,3.49),'11,3.08 7.55,3.12 7.35,3.89 6.5,4.02 5.9,3.72 4.8,3.35 3.8,2.94 2,2.9')
        arm=joint((6.61,5.29),'6.4,4.95 6.95,5.02 7.21,5.55 8.9,5.8 9.4,6.85 8.63,6.9 7.13,6.34 6.44,5.85')
        ext=None
    else:
        hd=head((5.1,3.0),'11,2.6 7.4,2.62 6.52,3.17 5.65,3.16 4.0,2.77 2.8,2.64 1,2.5')
        arm=joint((7.21,4.3),'5.05,4.05 6.8,3.62 7.9,3.76 8.3,4.24 7.5,4.56 5.7,4.76 4.8,4.59')
        ext=None
    make('red',pose,hd,arm,ext)
for pose in ['stand','phone','sip']:
    if pose=='phone':
        hd=head((4.9,2.28),'11,1.8 8.4,1.84 7.2,2.45 6.15,2.69 4.6,2.4 2.8,2.1 1,2.02')
        arm=joint((8.0,4.3),'7.42,3.45 7.55,2.90 8.45,2.16 10.25,2.03 10.25,4.28 8.94,4.82 8.0,4.9 7.55,4.48')
    elif pose=='sip':
        hd=head((5.41,2.36),'11,1.41 8.11,1.42 7.69,1.91 7.06,2.03 6.45,2.17 5.89,2.73 4.93,2.44 3.7,2.27 2.1,2.13')
        arm=joint((8.75,4.18),'6.18,2.45 6.88,2.36 6.70,1.77 6.68,1.61 6.89,1.60 7.00,1.78 7.26,2.37 7.98,2.36 8.31,2.47 8.16,2.86 8.58,2.96 9.20,3.19 9.44,3.52 9.38,3.90 9.13,4.15 8.76,4.32 8.31,4.29 7.91,4.02 7.89,3.83 6.73,3.86 6.44,3.09')
    else:
        hd=head((4.59,2.27),'11,1.73 8.35,1.69 7.72,2.22 6.75,2.56 5.47,2.61 3.5,2.25 1.5,1.97')
        arm=joint((8.84,4.16),'5.82,2.9 6.86,2.9 7.1,2.14 7.39,2.13 7.3,2.84 8.42,2.88 8.4,3.5 9.65,3.6 10.2,4.15 9.7,4.6 8.54,4.66 7.27,4.28 6.18,4.09')
    make('blue',pose,hd,arm)
for pose in ['stand','perk','juggle']:
    if pose=='stand':
        hd=head((5.35,3.2),'11,2.7 8.0,2.82 6.95,3.25 5.28,3.32 3.1,3.15 1.33,3.62 -.3,3.56')
        arm=joint((5.62,4.7),'4,3.7 5,3.45 5.75,3.73 7.8,3.66 8.4,3.95 8.2,4.36 9.45,4.35 9.84,4.93 9.1,5.15 6.02,5.24 3.55,4.74')
        ext=None
    elif pose=='perk':
        hd=head((5.5,3.21),'11,2.78 7.8,2.83 7.4,3.3 5.71,3.4 4.0,3.27 3.42,2.97 2.0,3.0')
        arm=joint((3.39,4.23),'3.6,3.60 2.12,3.05 2.1,2.35 3.63,2.02 3.62,1.5 2.65,1.33 1.23,1.62 .56,2.2 -.25,3.32 1.65,4.0 3.52,4.85')
        ext=None
    else:
        hd=head((4.43,3.49),'11,2.55 6.7,2.60 6.15,3.36 5.28,3.77 4.37,3.67 3.3,3.24 1.4,3.0')
        arm=joint((5.71,4.16),'5.22,3.88 5.95,3.49 6.83,2.54 7.43,2.31 7.95,2.74 7.39,3.65 6.6,4.28 5.8,4.52')
        ext={'paper':joint((8.8,2.35),'7.92,1.48 9.2,.38 10.5,.54 10.6,4.57 8.22,4.62 7.9,3.6')}
    make('yellow',pose,hd,arm,ext)
for pose in ['stand','tea','nod']:
    hd=head((4.92,2.75),'11,1.72 8.47,1.8 7.43,2.65 6.2,2.95 4.57,2.88 2.9,2.62 1.5,2.55')
    arm=joint((4.75,4.42),'3.37,3.90 4.32,3.61 5.64,3.48 6.25,3.13 6.87,3.19 7.03,2.38 7.40,2.23 8.71,2.25 9.02,2.38 8.98,3.35 9.64,3.49 9.77,3.87 9.36,4.20 8.86,4.22 8.67,4.63 7.17,4.64 6.96,4.34 6.33,4.41 5.31,4.87 4.42,4.97 3.63,4.77')
    make('green',pose,hd,arm)
for pose in ['stand','blink','yawn']:
    hd=head((4.95,2.58),'11,2.15 8.6,2.08 7.55,2.41 6.24,2.71 4.1,2.68 2.5,2.54 1.1,2.65')
    if pose=='stand':
        arm=joint((4,4.81),'3.73,4.47 5.38,4.3 6.54,3.89 7.7,3.78 8.04,4.36 6.45,4.68 5.13,5.18 3.38,5.02')
    else:
        arm=joint((8.6,3.55),('6.68,1.78 7.22,1.68 7.88,1.88 8.26,2.04 9.35,2.53 9.95,3.32 10.07,4.91 9.58,5.09 8.47,4.47 7.87,3.50 7.33,2.92 6.63,2.31 6.51,2.07' if pose=='yawn' else '6.82,1.50 7.94,.92 8.8,1.17 9.66,1.97 10.32,3.57 9.39,4.52 8.35,4.76 7.15,4.16 7.97,3.12'))
    make('purple',pose,hd,arm)
(ROOT/'src'/'rig.mjs').write_text('// 由 production/rig-cast.py 生成，记录切片与关节锚点。\nexport const rigs='+json.dumps(catalog,separators=(',',':'))+';\n')

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np
import json
from scipy import ndimage
ROOT=Path(__file__).resolve().parents[1]
archive=ROOT.parent/'OrcaEmotesSourceSheets'
archive.mkdir(parents=True,exist_ok=True)
source=archive/'anime-sheet.png'
im=Image.open(source).convert('RGBA')
w,h=im.size
catalog=json.loads((ROOT/'emotes.json').read_text(encoding='utf8'))
emotes=catalog['emotes']
legacy_themes=[{'id':'anime-brown','label':'브라운'},{'id':'anime-plum','label':'플럼'},{'id':'anime-mint','label':'민트'}]
if 'themes' not in catalog: catalog['themes']=legacy_themes

def clean(tile):
 arr=np.array(tile)
 # Drop tiny semi-transparent artifacts and neighboring cell slivers, while keeping separate symbols.
 alpha=arr[:,:,3]
 alpha[alpha<25]=0
 fg=(alpha>75).astype(np.uint8)
 labels,count=ndimage.label(fg,np.ones((3,3))); n=count+1; counts=np.bincount(labels.ravel()); objects=ndimage.find_objects(labels); stats=[None]+[(sl[1].start,sl[0].start,sl[1].stop-sl[1].start,sl[0].stop-sl[0].start,counts[k]) for k,sl in enumerate(objects,1)]
 biggest=1+int(counts[1:].argmax()) if n>1 else 0
 keep=np.zeros_like(fg)
 for k in range(1,n):
  x,y,ww,hh,area=stats[k]
  touches_edge=x<=1 or y<=1 or x+ww>=tile.width-1 or y+hh>=tile.height-1
  if k==biggest or (area>=40 and (not touches_edge or area>=650)):
   keep[labels==k]=1
 # preserve soft outline pixels around kept opaque objects
 keep=ndimage.binary_dilation(keep,structure=np.ones((5,5),bool))
 arr[:,:,3]=np.where(keep,alpha,0)
 return Image.fromarray(arr,'RGBA')
def recolor(tile,target):
 if target=='anime-brown':return tile.copy()
 rgb=np.array(tile.convert('RGB')).astype(np.float32)
 hsv=np.array(tile.convert('RGB').convert('HSV')).astype(np.float32)
 H,S,V=hsv[:,:,0],hsv[:,:,1],hsv[:,:,2]
 # Brown hair spectrum, weighted to protect pale skin and white accessories.
 # Strongly saturated red/orange stickers lie outside this narrower reddish-brown interval.
 strength=(np.clip((V-48)/35,0,1)*np.clip((221-V)/27,0,1)*np.clip((S-28)/42,0,1)
    *np.clip((H-1)/5,0,1)*np.clip((31-H)/8,0,1))
 hue=196 if target=='anime-plum' else 140
 hsv[:,:,0]=hue
 hsv[:,:,1]=np.clip(S*0.66+30,0,160)
 recol=np.array(Image.fromarray(hsv.astype(np.uint8),'HSV').convert('RGB')).astype(np.float32)
 rgb=rgb*(1-strength[:,:,None])+recol*strength[:,:,None]
 result=Image.fromarray(rgb.astype(np.uint8),'RGB').convert('RGBA')
 result.putalpha(tile.getchannel('A'))
 return result
for i,e in enumerate(emotes):
 row,col=divmod(i,6)
 l,r=round(w*col/6),round(w*(col+1)/6)
 t,b=round(h*row/3),round(h*(row+1)/3)
 tile=clean(im.crop((l,t,r,b)))
 bbox=tile.getchannel('A').getbbox()
 if not bbox: raise ValueError(e['id']+' empty')
 tile=tile.crop(bbox)
 # Larger face than v1.0: 240px of 256, with safe transparent margin.
 tile.thumbnail((240,240),Image.Resampling.LANCZOS)
 for theme in legacy_themes:
  key=theme['id']; folder=ROOT/'assets'/key; folder.mkdir(parents=True,exist_ok=True)
  colored=recolor(tile,key)
  result=Image.new('RGBA',(256,256))
  result.alpha_composite(colored,((256-colored.width)//2,(256-colored.height)//2))
  result.save(folder/(e['id']+'.png'),optimize=True)
(ROOT/'emotes.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2),encoding='utf8')
# Show all expressions at a smartphone-like logical rendering scale on a neutral background.
sheet=Image.new('RGB',(6*166,3*176),'#EAF1F7')
d=ImageDraw.Draw(sheet);font=ImageFont.truetype('arial.ttf',14)
for i,e in enumerate(emotes):
 x=i%6*166+5;y=i//6*176+5
 d.rounded_rectangle((x,y,x+156,y+165),radius=12,fill='#FFFFFF')
 a=Image.open(ROOT/'assets'/'anime-brown'/(e['id']+'.png')).resize((142,142),Image.Resampling.LANCZOS)
 sheet.paste(a,(x+7,y+4),a);d.text((x+78,y+156),e['id'],font=font,fill='#223449',anchor='mm')
sheet.save(archive/'anime-preview.png',optimize=True)
variants=Image.new('RGB',(3*166,2*166),'#EAF1F7')
for j,theme in enumerate(legacy_themes):
 for i,key in enumerate(['happy','surprise']):
  x=j*166+5;y=i*166+5
  a=Image.open(ROOT/'assets'/theme['id']/(key+'.png')).resize((142,142),Image.Resampling.LANCZOS)
  d=ImageDraw.Draw(variants);d.rounded_rectangle((x,y,x+156,y+156),radius=12,fill='#FFFFFF')
  variants.paste(a,(x+7,y+3),a)
variants.save(archive/'anime-colors.png')



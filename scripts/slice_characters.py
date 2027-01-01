from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
import numpy as np, json, argparse

ROOT=Path(__file__).resolve().parents[1]
SHEETS=ROOT.parent/'OrcaEmotesSourceSheets'
catalog=json.loads((ROOT/'emotes.json').read_text(encoding='utf8'))
emotes=catalog['emotes']
characters=json.loads((ROOT/'characters.json').read_text(encoding='utf8'))
parser=argparse.ArgumentParser()
parser.add_argument('--ids',nargs='*')
parser.add_argument('--publish-catalog',action='store_true')
opts=parser.parse_args()
def clean(tile):
    arr=np.array(tile.convert('RGBA'))
    alpha=arr[:,:,3]
    alpha[alpha<25]=0
    fg=(alpha>75).astype(np.uint8)
    labels,n=ndimage.label(fg,np.ones((3,3)))
    if not n: raise ValueError('empty cell')
    counts=np.bincount(labels.ravel())
    objects=ndimage.find_objects(labels)
    biggest=1+int(counts[1:].argmax())
    keep=np.zeros_like(fg)
    for k,sl in enumerate(objects,1):
        x,y,ww,hh=sl[1].start,sl[0].start,sl[1].stop-sl[1].start,sl[0].stop-sl[0].start
        touches_edge=x<=1 or y<=1 or x+ww>=tile.width-1 or y+hh>=tile.height-1
        if k==biggest or (counts[k]>=40 and (not touches_edge or counts[k]>=650)):
            keep[labels==k]=1
    keep=ndimage.binary_dilation(keep,structure=np.ones((5,5),bool))
    arr[:,:,3]=np.where(keep,alpha,0)
    return Image.fromarray(arr,'RGBA')
def check(f):
    a=Image.open(f)
    assert a.mode=='RGBA' and a.size==(256,256),f
    box=a.getchannel('A').getbbox()
    assert box and box[0]>=0 and box[1]>=0 and box[2]<=256 and box[3]<=256,f
    assert a.getpixel((0,0))[3]==0 and a.getpixel((255,255))[3]==0,f
    assert (box[2]-box[0])>=110 and (box[3]-box[1])>=110,f
for char in characters:
    key=char['id']
    if opts.ids is not None and key not in opts.ids: continue
    src=SHEETS/(key+'.png')
    if not src.exists(): print('missing',key);continue
    im=Image.open(src).convert('RGBA')
    w,h=im.size
    assert 1.6<w/h<2.4,(key,w,h)
    assert (np.array(im.getchannel('A'))<25).mean()>.01,(key,'background not transparent')
    folder=ROOT/'assets'/key;folder.mkdir(parents=True,exist_ok=True)
    for i,e in enumerate(emotes):
        row,col=divmod(i,6)
        tile=clean(im.crop((round(w*col/6),round(h*row/3),round(w*(col+1)/6),round(h*(row+1)/3))))
        tile=tile.crop(tile.getchannel('A').getbbox())
        tile.thumbnail((240,240),Image.Resampling.LANCZOS)
        result=Image.new('RGBA',(256,256))
        result.alpha_composite(tile,((256-tile.width)//2,(256-tile.height)//2))
        f=folder/(e['id']+'.png')
        result.save(f,optimize=True);check(f)
    print('sliced',key,w,h,len(emotes))
legacy=[{'id':'anime-brown','label':'Brown Star'},{'id':'anime-plum','label':'Plum Star'},{'id':'anime-mint','label':'Mint Star'}]
# Existing Korean names and existing paths are retained.
legacy=[t for t in catalog['themes'] if t['id'] in [x['id'] for x in legacy]]
ready=legacy+[{'id':c['id'],'label':c['label']} for c in characters if all((ROOT/'assets'/c['id']/(e['id']+'.png')).exists() for e in emotes)]
for c in ready:
    for e in emotes: check(ROOT/'assets'/c['id']/(e['id']+'.png'))
if opts.publish_catalog:
    assert len(ready)==20,len(ready)
    catalog['themes']=ready
    (ROOT/'emotes.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
font=ImageFont.truetype('arial.ttf',18)
small=ImageFont.truetype('arial.ttf',13)
# 20 characters each displayed via 2 expressive face/poses.
cols=4;cw=280;ch=168
board=Image.new('RGB',(cols*cw,((len(ready)+cols-1)//cols)*ch),'#EAF1F7')
d=ImageDraw.Draw(board)
for i,c in enumerate(ready):
    x=i%cols*cw+6;y=i//cols*ch+5
    d.rounded_rectangle((x,y,x+cw-12,y+ch-10),radius=14,fill='white')
    for j,key in enumerate(('happy','no')):
        a=Image.open(ROOT/'assets'/c['id']/(key+'.png')).resize((125,125),Image.Resampling.LANCZOS)
        board.paste(a,(x+7+j*128,y+5),a)
    d.text((x+(cw-12)//2,y+145),f'{i+1:02d} {c["id"]}',font=font,fill='#28384B',anchor='mm')
board.save(ROOT/'character-preview.png',optimize=True)
# Compact contact sheet of every sprite for quality check.
thumb=82; labelw=142
qa=Image.new('RGB',(labelw+len(emotes)*thumb, len(ready)*thumb),'#EAF1F7')
d=ImageDraw.Draw(qa)
for row,c in enumerate(ready):
    d.text((5,row*thumb+thumb//2),c['id'],font=small,fill='#28384B',anchor='lm')
    for col,e in enumerate(emotes):
        a=Image.open(ROOT/'assets'/c['id']/(e['id']+'.png')).resize((thumb-4,thumb-4),Image.Resampling.LANCZOS)
        qa.paste(a,(labelw+col*thumb+2,row*thumb+2),a)
qa.save(SHEETS/'character-qa.png',optimize=True)
print('READY',len(ready),'characters',len(ready)*len(emotes),'stickers')


"""Slice the 4:3, 3×6 expansion sheets into the existing 200×150 sticker format."""
from pathlib import Path
import argparse, base64, json
from PIL import Image, ImageDraw, ImageFont
import numpy as np
from slice_expressive import clean

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / 'OrcaEmotesSourceSheets'
STAGE = SOURCE / 'add30-assets'
CATALOG = json.loads((ROOT / 'emotes.json').read_text(encoding='utf8'))
EMOTES = CATALOG['emotes']
parser = argparse.ArgumentParser()
parser.add_argument('ids', nargs='+')
args = parser.parse_args()
for key in args.ids:
    assert key in {c['id'] for c in CATALOG['themes']}
    source = SOURCE / f'add30-{key}.png'
    source.write_bytes(base64.b64decode((SOURCE / f'add30-{key}.b64').read_text(encoding='ascii')))
    sheet = Image.open(source).convert('RGBA')
    w, h = sheet.size
    assert np.mean(np.asarray(sheet.getchannel('A')) < 28) > .08, (key, 'opaque background')
    if .60 < w/h < .75:
        cols, rows = 3, 6
    elif 1.8 < w/h < 2.2:
        cols, rows = 6, 3
    else:
        raise ValueError((key, 'unexpected sheet ratio', w, h))
    out = STAGE / key
    out.mkdir(parents=True, exist_ok=True)
    for i, emote in enumerate(EMOTES):
        row, col = divmod(i, cols)
        crop = clean(sheet.crop((round(w*col/cols), round(h*row/rows), round(w*(col+1)/cols), round(h*(row+1)/rows))))
        box = crop.getchannel('A').getbbox()
        assert box and box[2]-box[0]>90 and box[3]-box[1]>90, (key, emote['id'], box)
        crop = crop.crop(box)
        crop.thumbnail((190, 140), Image.Resampling.LANCZOS)
        sticker = Image.new('RGBA', (200,150))
        sticker.alpha_composite(crop, ((200-crop.width)//2, (150-crop.height)//2))
        sticker.save(out/(emote['id']+'.png'), optimize=True)
        assert sticker.getpixel((0,0))[3]==0 and sticker.getchannel('A').getbbox()
    print('Verified 18 stickers', key, sheet.size)

font = ImageFont.truetype('arial.ttf', 15)
for i in range(0, len(args.ids), 5):
    keys = args.ids[i:i+5]
    cellw, cellh = 110, 94
    board = Image.new('RGB', (136+cellw*9, 28+2*cellh*len(keys)), '#EAEFF5')
    d = ImageDraw.Draw(board)
    for j, e in enumerate(EMOTES[:9]):
        d.text((136+j*cellw+cellw//2,13),e['id']+'/'+EMOTES[j+9]['id'],font=font,anchor='mm',fill='#26384b')
    for j,k in enumerate(keys):
        d.text((5,28+2*j*cellh+cellh),k,font=font,fill='#26384b')
        for n,e in enumerate(EMOTES):
            row,col=divmod(n,9)
            x,y=136+col*cellw,28+(j*2+row)*cellh
            d.rounded_rectangle((x+2,y+2,x+cellw-2,y+cellh-2),radius=8,fill='white')
            p=Image.open(STAGE/k/(e['id']+'.png'))
            p.thumbnail((104,88),Image.Resampling.LANCZOS)
            board.paste(p,(x+(cellw-p.width)//2,y+(cellh-p.height)//2),p)
    board.save(SOURCE/f'add30-qa-{i//5+1}.png')

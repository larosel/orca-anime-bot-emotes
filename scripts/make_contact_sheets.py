from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,os
root=Path(__file__).resolve().parents[1]
cat=json.loads((root/'emotes.json').read_text(encoding='utf8'))
for c in cat['themes']:
    folder=root/'assets'/c['id']
    # One composite image per character avoids Orca's 64-distinct-image session cache.
    w,h=176,156
    im=Image.new('RGBA',(3*w,6*h),(245,247,251,255))
    d=ImageDraw.Draw(im)
    for i,e in enumerate(cat['emotes']):
        x=i%3*w+3;y=i//3*h+3
        d.rounded_rectangle((x,y,x+w-6,y+h-6),radius=10,fill='white')
        png=Image.open(folder/(e['id']+'.png')).convert('RGBA')
        png.thumbnail((168,126),Image.Resampling.LANCZOS)
        im.alpha_composite(png,(x+(w-6-png.width)//2,y+1))
        # Labels are localized HTML overlays, not baked into the image.
    im.convert('RGB').save(folder/'sheet.jpg', quality=84, optimize=True, progressive=False, subsampling=0)
print(f'{len(cat["themes"])} compact JPEG contact sheets generated.')


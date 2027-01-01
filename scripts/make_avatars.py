from pathlib import Path
from PIL import Image
import json
root=Path(__file__).resolve().parents[1]
cat=json.loads((root/'emotes.json').read_text(encoding='utf8'))
for ch in cat['themes']:
    folder=root/'assets'/ch['id']
    # Profile art is the cheerful sticker, cropped to include its complete outline.
    backup=root.parent/'OrcaEmotesSourceSheets'/'stickers-256'/ch['id']/'happy.png'
    src=Image.open(backup if backup.exists() else folder/'happy.png').convert('RGBA')
    box=src.getchannel('A').getbbox()
    art=src.crop(box)
    art.thumbnail((480,480),Image.Resampling.LANCZOS)
    ratio=480/max(art.size)
    art=art.resize(tuple(round(x*ratio) for x in art.size),Image.Resampling.LANCZOS)
    avatar=Image.new('RGBA',(512,512))
    avatar.alpha_composite(art,((512-art.width)//2,(512-art.height)//2))
    dst=folder/'avatar.png'
    avatar.save(dst,optimize=True)
    assert dst.stat().st_size<2*1024**2
    assert Image.open(dst).size==(512,512)
print('Generated',len(cat['themes']),'512px profile pictures')


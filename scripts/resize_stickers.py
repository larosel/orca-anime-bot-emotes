from pathlib import Path
from PIL import Image
import json, shutil, os
root=Path(__file__).resolve().parents[1]
archive=root.parent/'OrcaEmotesSourceSheets'/'stickers-256'
cat=json.loads((root/'emotes.json').read_text(encoding='utf8'))
count=0
for ch in cat['themes']:
    for e in cat['emotes']:
        rel=Path(ch['id'])/(e['id']+'.png')
        f=root/'assets'/rel
        im=Image.open(f).convert('RGBA')
        if im.size==(256,256):
            backup=archive/rel
            backup.parent.mkdir(parents=True,exist_ok=True)
            if not backup.exists(): shutil.copy2(f,backup)
            tmp=f.with_name(f.stem+'.resize-tmp.png')
            im.resize((128,128),Image.Resampling.LANCZOS).save(tmp,optimize=True)
            os.replace(tmp,f)
        else: assert im.size==(128,128),(f,im.size)
        assert Image.open(f).size==(128,128)
        assert Image.open(f).mode=='RGBA'
        count+=1
    assert Image.open(root/'assets'/ch['id']/'avatar.png').size==(512,512)
print('Verified',count,'128x128 stickers; 20 avatars remain 512x512.')


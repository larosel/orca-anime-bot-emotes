from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from PIL import Image
import json
p=Path.home()/'OrcaEmotes'
catalog=json.loads((p/'emotes.json').read_text(encoding='utf8'))
new=[p/'assets'/c['id']/(e['id']+'.png') for c in catalog['themes'] for e in catalog['emotes']]
assert len(new)==len(catalog['themes'])*len(catalog['emotes'])
for f in new:
  im=Image.open(f)
  assert im.mode=='RGBA' and im.size==(200,150) and im.getpixel((0,0))[3]==0 and im.getchannel('A').getbbox()
extra=[p/'orca-plugin.json',p/'README.md',p/'GUIDELINES.md',p/'emotes.json',p/'characters.json',p/'tsconfig.json',p/'.gitignore',p/'.gitattributes',p/'character-preview.png']+list((p/'src').glob('*.ts*'))+[p/'scripts'/n for n in ['slice_anime.py','slice_characters.py','make_catalog.py','configure-bot.mjs','test-configure.mjs','package_anime.py']]
avatars=[p/'assets'/c['id']/'avatar.png' for c in catalog['themes']]
for f in avatars:
  im=Image.open(f)
  assert im.mode=='RGBA' and im.size==(512,512) and f.stat().st_size<2*1024**2
extra+=avatars+[p/'assets'/c['id']/'sheet.jpg' for c in catalog['themes']]+[p/'scripts'/n for n in ['make_avatars.py','set-avatar.mjs','resize_stickers.py','make_contact_sheets.py']]
extra+=list((p/'panel').glob('*.html'))+[p/'scripts'/n for n in ['build_html_panel.py','test-html-panel.mjs','slice_expressive.py','slice_profiles.py','slice_redesign.py','slice_add30.py']]
out=p.parent/('Anime-Bot-Emotes-Orca-v'+__import__('json').loads((p/'orca-plugin.json').read_text(encoding='utf8'))['version']+'.zip')
with ZipFile(out,'w',ZIP_DEFLATED) as z:
 for f in new+extra:
  z.write(f,'OrcaEmotes/'+f.relative_to(p).as_posix())
with ZipFile(out) as z:
 assert z.testzip() is None
 print('ZIP OK',len(z.namelist()),out.stat().st_size)


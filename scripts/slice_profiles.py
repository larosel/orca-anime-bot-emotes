"""Extract dedicated 512px portrait tiles from four image-generated sheets."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import base64
import json

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / 'OrcaEmotesSourceSheets'
STAGE = SOURCE / 'expressive-v2-assets'
CATALOG = json.loads((ROOT / 'emotes.json').read_text(encoding='utf8'))
CHARACTERS = CATALOG['themes']

for group in range(4):
    source = SOURCE / f'expressive-v2-profile-{group}.png'
    source.write_bytes(base64.b64decode((SOURCE / f'expressive-v2-profile-{group}.b64').read_text(encoding='ascii')))
    sheet = Image.open(source).convert('RGBA')
    w, h = sheet.size
    assert 1.4 < w/h < 1.6, (group, w, h)
    for i, char in enumerate(CHARACTERS[group*5:group*5+5]):
        row, col = divmod(i, 3)
        # Trim the generated sheet's divider lines, preserving the portrait itself.
        tile = sheet.crop((round(w*col/3)+3, round(h*row/2)+3, round(w*(col+1)/3)-3, round(h*(row+1)/2)-3))
        tile = tile.resize((512, 512), Image.Resampling.LANCZOS)
        dest = STAGE / char['id'] / 'avatar.png'
        dest.parent.mkdir(parents=True, exist_ok=True)
        tile.save(dest, optimize=True)
        assert dest.stat().st_size < 2*1024*1024
        print('profile', char['id'])

font = ImageFont.truetype('arial.ttf', 16)
board = Image.new('RGB', (4*216, 5*244), '#EAF1F7')
draw = ImageDraw.Draw(board)
for i, char in enumerate(CHARACTERS):
    x, y = i%4*216, i//4*244
    img = Image.open(STAGE / char['id'] / 'avatar.png').resize((200, 200), Image.Resampling.LANCZOS)
    board.paste(img, (x+8, y+8))
    draw.text((x+108, y+225), char['id'], font=font, anchor='mm', fill='#26384b')
board.save(SOURCE / 'expressive-v2-profile-preview.png')

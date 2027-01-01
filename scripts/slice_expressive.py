"""Extract the original image-generated sticker sheets without modifying them."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import cv2
import numpy as np
import json

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / 'OrcaEmotesSourceSheets'
STAGE = SOURCE / 'expressive-v2-assets'
CATALOG = json.loads((ROOT / 'emotes.json').read_text(encoding='utf8'))
EMOTES = CATALOG['emotes']
CHARACTERS = CATALOG['themes']
SIZE = (200, 150)


def clean(tile):
    arr = np.array(tile.convert('RGBA'))
    alpha = arr[:, :, 3]
    alpha[alpha < 28] = 0
    count, labels, stats, _ = cv2.connectedComponentsWithStats((alpha > 85).astype(np.uint8), connectivity=8)
    if count <= 1:
        raise ValueError('empty sticker')
    largest = 1 + int(stats[1:, cv2.CC_STAT_AREA].argmax())
    keep = (labels == largest)
    for k in range(1, count):
        if k == largest:
            continue
        x, y, w, h, area = stats[k]
        edge = x <= 1 or y <= 1 or x + w >= tile.width - 1 or y + h >= tile.height - 1
        # A disconnected component touching a cut edge may belong to the next cell.
        # Preserve the main character above, but drop these neighboring fragments.
        if area >= 45 and not edge:
            keep |= labels == k
    keep = cv2.dilate(keep.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    arr[:, :, 3] = np.where(keep, alpha, 0)
    return Image.fromarray(arr, 'RGBA')


def make_stickers():
    for char in CHARACTERS:
        key = char['id']
        sheet = Image.open(SOURCE / ('expressive-v2-' + key + '.png')).convert('RGBA')
        w, h = sheet.size
        assert 1.9 < w / h < 2.1, (key, w, h)
        out = STAGE / key
        out.mkdir(parents=True, exist_ok=True)
        for i, emote in enumerate(EMOTES):
            row, col = divmod(i, 6)
            tile = clean(sheet.crop((round(w*col/6), round(h*row/3), round(w*(col+1)/6), round(h*(row+1)/3))))
            box = tile.getchannel('A').getbbox()
            assert box and box[2] - box[0] > 110 and box[3] - box[1] > 110, (key, emote['id'], box)
            tile = tile.crop(box)
            tile.thumbnail((190, 140), Image.Resampling.LANCZOS)
            result = Image.new('RGBA', SIZE)
            result.alpha_composite(tile, ((SIZE[0] - tile.width)//2, (SIZE[1] - tile.height)//2))
            result.save(out / (emote['id'] + '.png'), optimize=True)
            assert result.getpixel((0, 0))[3] == 0 and result.getchannel('A').getbbox()
        print('sliced', key)


def qa_boards():
    font = ImageFont.truetype('arial.ttf', 14)
    for batch in range(4):
        chars = CHARACTERS[batch*5:batch*5+5]
        cw, lh, labelw = 112, 90, 130
        board = Image.new('RGB', (labelw + 9*cw, 2*len(chars)*lh + 30), '#EAEFF5')
        draw = ImageDraw.Draw(board)
        for i, emote in enumerate(EMOTES[:9]):
            draw.text((labelw + i*cw + cw//2, 12), emote['id'] + '/' + EMOTES[i+9]['id'], font=font, anchor='mm', fill='#26384b')
        for row, char in enumerate(chars):
            y = 30 + row*2*lh
            draw.text((5, y+lh), char['id'], font=font, fill='#26384b')
            for i, emote in enumerate(EMOTES):
                ir, ic = divmod(i, 9)
                x, yy = labelw + ic*cw, y + ir*lh
                draw.rounded_rectangle((x+2, yy+2, x+cw-2, yy+lh-2), radius=8, fill='white')
                img = Image.open(STAGE / char['id'] / (emote['id'] + '.png'))
                img.thumbnail((104, 82), Image.Resampling.LANCZOS)
                board.paste(img, (x+(cw-img.width)//2, yy+(lh-img.height)//2), img)
        board.save(SOURCE / f'expressive-v2-qa-{batch+1}.png')


if __name__ == '__main__':
    make_stickers()
    qa_boards()

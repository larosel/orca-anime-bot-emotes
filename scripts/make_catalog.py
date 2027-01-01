from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
data=json.loads((root/'emotes.json').read_text(encoding='utf8'))
s='export const themes = '+json.dumps(data['themes'],ensure_ascii=False)+'\nexport const emotes = '+json.dumps(data['emotes'],ensure_ascii=False)+'\n'
(root/'src'/'catalog.ts').write_text(s,encoding='utf8')


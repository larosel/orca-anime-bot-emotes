from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
cat=json.loads((root/'emotes.json').read_text(encoding='utf8'))
template=(root/'panel'/'template.html').read_text(encoding='utf8')
data=json.dumps({'themes':cat['themes'],'emotes':cat['emotes']},ensure_ascii=False).replace('<','\\u003c')
(root/'panel'/'index.html').write_text(template.replace('__CATALOG__',data),encoding='utf8')


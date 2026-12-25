"""Extract source material for manual Admin > Products review. No network or database access."""
import json
import re
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET

source = Path(__file__).parent / 'reference-assets' / 'MRCAS_Bazaar_Product_Description.docx'
output = source.parent / 'catalogue-review'
output.mkdir(exist_ok=True)
with ZipFile(source) as doc:
    refs = {r.get('Id'): r.get('Target') for r in ET.fromstring(doc.read('word/_rels/document.xml.rels'))}
    root = ET.fromstring(doc.read('word/document.xml'))
    entries = []
    for p in root.iterfind('.//{*}p'):
        text = ''.join(t.text or '' for t in p.findall('.//{*}t')).strip()
        heading = re.match(r'^1[.,;](\d+)\b\s*', text)
        if heading or (not entries and p.find('.//{*}blip') is not None):
            number = int(heading[1]) if heading else 1
            if number > len(entries):
                entries.append({'lines': [], 'files': []})
            if heading:
                text = text[heading.end():]
        if not entries:
            continue
        if text:
            entries[-1]['lines'].append(text)
        for photo in p.findall('.//{*}blip'):
            target = refs[photo.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed')]
            name = Path(target).name
            (output / name).write_bytes(doc.read('word/' + target))
            entries[-1]['files'].append(name)

for i, entry in enumerate(entries, 1):
    lines = entry.pop('lines')
    if lines[0] == 'Product Description:':
        name = next(line.split(':', 1)[1].strip() for line in lines if line.startswith('Package Includes:'))
    else:
        name = re.sub(r'^Product (Name|Title):\s*', '', lines.pop(0))
    def field(key):
        return next((line.split(':',1)[1].strip() for line in lines if line.startswith(key + ':')), '')
    care = lines[lines.index('Care Instructions:')+1:] if 'Care Instructions:' in lines else []
    slug = re.sub('[^a-z0-9]+', '-', name.lower()).strip('-')
    entry.update(name=name, slug=f'{slug}-1-{i}', longDescription='\n'.join(lines),
                 material=field('Material') or field('Base Material'), colours=field('Colour'),
                 careInstructions='\n'.join(line for line in care if not line.startswith('Package Includes:')))
    print(i, name.encode('ascii', 'replace').decode(), entry['files'])
(output / 'entries.json').write_text(json.dumps(entries, ensure_ascii=False, indent=2), encoding='utf8')

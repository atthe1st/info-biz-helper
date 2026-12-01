import io
import json
from pathlib import Path
from zipfile import ZipFile
import xml.etree.ElementTree as ET
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from domain import validate_document
from hwpx import generate

root=Path(__file__).resolve().parents[1]
payload=json.loads((root/'검증자료/구성도_첨부_검증.json').read_text(encoding='utf-8'))
ns={'hp':'http://www.hancom.co.kr/hwpml/2011/paragraph','hc':'http://www.hancom.co.kr/hwpml/2011/core','opf':'http://www.idpf.org/2007/opf/'}

def check(data):
    with ZipFile(io.BytesIO(data)) as z:
        assert z.testzip() is None
        for name in z.namelist():
            if name.endswith(('.xml','.hpf','.rdf')):ET.fromstring(z.read(name))
        section=ET.fromstring(z.read('Contents/section0.xml'))
        text='\n'.join(t.text or '' for t in section.findall('.//hp:t',ns))
        assert '담당자 입력시험' in text
        assert '02-450-1234' in text
        assert '[별첨] 시스템 구성도' in text
        assert section[-2].get('pageBreak')=='1'
        assert '[별첨] 시스템 구성도' in ''.join(section[-2].itertext())
        assert section[-1].find('.//hc:img',ns).get('binaryItemIDRef')=='systemDiagram'
        pic=section[-1].find('.//hp:pic',ns)
        size=pic.find('hp:sz',ns)
        width,height=int(size.get('width')),int(size.get('height'))
        assert width<=47060 and height<=60000
        assert abs(width/height-payload['form']['diagram']['width']/payload['form']['diagram']['height'])<0.001
        package=ET.fromstring(z.read('Contents/content.hpf'))
        item=package.find(".//opf:item[@id='systemDiagram']",ns)
        assert item is not None
        assert item.get('href')=='BinData/system-diagram.png'
        assert z.read(item.get('href'))==(root/'static/brand-bi.png').read_bytes()

check((root/'검증자료/구성도_첨부_검증.hwpx').read_bytes())
check(generate(validate_document(payload)))
with ZipFile(root/'검증자료/담당자_입력_검증.hwpx') as z:
    assert 'BinData/system-diagram.png' not in z.namelist()
    assert '[별첨] 시스템 구성도' not in z.read('Contents/section0.xml').decode()
print('Browser and Python HWPX: officer values, final-page image, manifest link, aspect ratio and image bytes verified.')

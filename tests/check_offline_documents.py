import json
from pathlib import Path
import xml.etree.ElementTree as ET
from zipfile import ZipFile, ZIP_STORED

folder=Path(__file__).resolve().parents[1]/'검증자료/offline-test'
ns={'hp':'http://www.hancom.co.kr/hwpml/2011/paragraph'}
for i in range(10):
    payload=json.loads((folder/f'case-{i}.json').read_text(encoding='utf-8'))
    with ZipFile(folder/f'case-{i}.hwpx') as z:
        assert z.testzip() is None
        assert z.infolist()[0].filename=='mimetype'
        assert z.infolist()[0].compress_type==ZIP_STORED
        for name in z.namelist():
            if name.endswith(('.xml','.hpf','.rdf')):ET.fromstring(z.read(name))
        root=ET.fromstring(z.read('Contents/section0.xml'))
        text='\n'.join(t.text or '' for t in root.findall('.//hp:t',ns))
        for value in [payload['basic']['name'],payload['form']['purpose'],payload['form']['tasks'],payload['form']['workflow'],payload['form']['effect'],payload['form']['notes']]:
            assert value.strip() in text,(i,value)
        assert '담당자 A' in text
        assert '[작성예시]' not in text
        tables=root.findall('.//hp:tbl',ns)
        assert len(tables)==4
        assert int(tables[3].get('rowCnt'))==len(payload['form']['budgets'])+2
        assert str(int(payload['form']['year'])-2)+'년' in text
        for p in root:
            if '3. 예산편성 세부내역' in ''.join(p.itertext()):assert p.get('pageBreak')=='1'
        for cell in tables[3].findall('hp:tr',ns)[0].findall('hp:tc',ns):assert cell.get('header')=='1'
print('브라우저 엔진 생성 HWPX 10건: ZIP·XML·입력값·연도·예산 행·쪽 나눔 검증 통과')

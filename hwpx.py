"""원본 HWPX 표 구조를 보존하며 요청서 생성. 결과는 메모리에서 반환."""
import copy
import io
import math
from pathlib import Path
import re
import xml.etree.ElementTree as ET
from zipfile import ZipFile, ZIP_STORED
from domain import BUSINESS_TYPES, AUDIENCES, SUBTYPES, fmt
from diagram import append_diagram

HP = 'http://www.hancom.co.kr/hwpml/2011/paragraph'
NS = {'hp': HP}
TEMPLATE = Path(__file__).parent / 'assets' / 'request-template.hwpx'

def tag(name):
    return '{' + HP + '}' + name

def xml_bytes(root):
    return ET.tostring(root, encoding='utf-8', xml_declaration=True)

def register_namespaces(raw):
    for _, (prefix, uri) in ET.iterparse(io.BytesIO(raw), events=['start-ns']):
        if not re.fullmatch(r'ns\d+', prefix):
            ET.register_namespace(prefix, uri)

def fill_cell(cell, content):
    sub = cell.find('hp:subList', NS)
    old = sub.find('hp:p', NS)
    attrs = dict(old.attrib) if old is not None else {'paraPrIDRef':'62','styleIDRef':'0'}
    old_run = old.find('hp:run', NS) if old is not None else None
    char_id = old_run.get('charPrIDRef','62') if old_run is not None else '62'
    sub.clear()
    sub.attrib.update({'id':'','textDirection':'HORIZONTAL','lineWrap':'BREAK','vertAlign':'CENTER',
        'linkListIDRef':'0','linkListNextIDRef':'0','textWidth':'0','textHeight':'0','hasTextRef':'0','hasNumRef':'0'})
    for line in str(content).split('\n'):
        p = ET.SubElement(sub, tag('p'), {**attrs,'id':'2147483648','pageBreak':'0','columnBreak':'0','merged':'0'})
        run = ET.SubElement(p, tag('run'), {'charPrIDRef':char_id})
        ET.SubElement(run, tag('t')).text = line or ' '

def cells(table):
    return table.findall('./hp:tr/hp:tc', NS)

def resize_table(table):
    """빈 양식의 고정 높이 대신 내용에 맞는 최소 높이 지정. 페이지 분할 허용."""
    row_heights = []
    table.set('pageBreak', 'CELL')
    table.set('noAdjust', '0')
    for row in table.findall('hp:tr', NS):
        height = 1800
        for cell in row.findall('hp:tc', NS):
            size = cell.find('hp:cellSz', NS)
            width = int(size.get('width', '10000'))
            capacity = max(5, int(width / 1100))
            lines = sum(max(1, math.ceil(len(''.join(p.itertext())) / capacity)) for p in cell.findall('./hp:subList/hp:p', NS))
            height = max(height, lines * 1550 + 600)
        row_heights.append(height)
        for cell in row.findall('hp:tc', NS):
            # 병합된 헤더 높이는 원본 값을 유지한다.
            span = cell.find('hp:cellSpan', NS)
            if span is None or span.get('rowSpan','1') == '1':
                cell.find('hp:cellSz', NS).set('height', str(height))
    size = table.find('hp:sz', NS)
    if size is not None:
        size.set('height', str(sum(row_heights)))

def generate(data):
    with ZipFile(TEMPLATE) as source:
        raw = source.read('Contents/section0.xml')
        register_namespaces(raw)
        root = ET.fromstring(raw)
        tables = root.findall('.//hp:tbl', NS)
        if len(tables) != 4:
            raise RuntimeError('지원하는 양식 구조가 아닙니다.')
        header, overview, info, budget = tables
        hc = cells(header)
        fill_cell(hc[1], '부서 : ' + data['department'])
        fill_cell(hc[2], '담당팀명 : ' + data['team'])
        fill_cell(hc[3], '담당 : ' + data.get('officer','') + ('\n(☏ '+data['phone']+')' if data.get('phone') else ''))
        oc = cells(overview)
        values = [data['name'],data['purpose'],fmt(data['amount'])+'천원',data['cost_basis'],data['contract'],data['effect']]
        for index, value in zip([1,3,5,7,9,11], values):
            fill_cell(oc[index], value)
        ic = cells(info)
        type_lines = []
        for label in BUSINESS_TYPES:
            selected = data['business_type'] == label
            line = ('☑ ' if selected else '□ ') + label
            if label in BUSINESS_TYPES[1:3]:
                line += '\n  ' + '  '.join(('☑ ' if selected and s in data['subtypes'] else '□ ') + s for s in SUBTYPES)
            type_lines.append(line)
        fill_cell(ic[1], '\n'.join(type_lines))
        fill_cell(ic[3], '\n'.join(('☑ ' if data['audience']==a else '□ ')+a for a in AUDIENCES))
        details = [f"사업기간 : {data['start_date']} ~ {data['end_date']}", '과업내용 요약',data['tasks'],
            '현행업무처리절차',data['workflow']]
        if data['improvement']:
            details.extend(['문제점 및 개선방향',data['improvement']])
        if data['notes']:
            details.extend(['그 밖의 참고사항',data['notes']])
        fill_cell(ic[5], '\n'.join(details))
        bc = cells(budget)
        for index, year in zip([4,5,6], range(data['year']-2, data['year']+1)):
            fill_cell(bc[index], f'{year}년')
        base_row = budget.findall('hp:tr', NS)[2]
        budget.remove(base_row)
        for index, row in enumerate(data['budgets']):
            new_row = copy.deepcopy(base_row)
            values = [row['unit'],row['detail'],fmt(row['past2']),fmt(row['past1']),
                f"국) {fmt(row['national'])}\n시) {fmt(row['city'])}\n구) {fmt(row['district'])}",row['remark']]
            for cell, value in zip(new_row.findall('hp:tc', NS), values):
                cell.find('hp:cellAddr', NS).set('rowAddr', str(index+2))
                fill_cell(cell, value)
            budget.append(new_row)
        budget.set('rowCnt', str(len(data['budgets'])+2))
        for table in tables:
            resize_table(table)
        # 예산 표와 제목이 서로 다른 쪽으로 갈라지지 않도록 예산 내역을 새 쪽에서 시작한다.
        for paragraph in root:
            if '3. 예산편성 세부내역' in ''.join(paragraph.itertext()):
                paragraph.set('pageBreak','1')
        for header_row in budget.findall('hp:tr', NS)[:2]:
            for cell in header_row.findall('hp:tc', NS):
                cell.set('header','1')
        # 原양식의 캐시된 위치정보는 내용 변경 후 유효하지 않다.
        for parent in root.iter():
            for child in list(parent):
                if child.tag == tag('linesegarray'):
                    parent.remove(child)
        if data.get('diagram'):
            append_diagram(root, data['diagram'])
        preview = '\n'.join(t.text or '' for t in root.iter(tag('t')))
        output = io.BytesIO()
        with ZipFile(output, 'w') as target:
            for item in source.infolist():
                if item.filename == 'Contents/section0.xml':
                    content = xml_bytes(root)
                elif item.filename == 'Preview/PrvText.txt':
                    content = preview.encode('utf-8')
                elif item.filename == 'Contents/content.hpf' and data.get('diagram'):
                    package = ET.fromstring(source.read(item.filename))
                    opf = 'http://www.idpf.org/2007/opf/'
                    ET.SubElement(package.find(f'{{{opf}}}manifest'),f'{{{opf}}}item',{'id':'systemDiagram','href':'BinData/system-diagram.png','media-type':'image/png','isEmbeded':'1'})
                    content = xml_bytes(package)
                else:
                    content = source.read(item.filename)
                if item.filename == 'mimetype':
                    item.compress_type = ZIP_STORED
                target.writestr(item, content)
            if data.get('diagram'):
                target.writestr('BinData/system-diagram.png',data['diagram']['data'])
        return output.getvalue()

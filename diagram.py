"""PNG 구성도 검증 및 HWPX 별첨 그림 구성."""
import base64
import binascii
import struct
import xml.etree.ElementTree as ET

MAX_BYTES = 10 * 1024 * 1024

def validate_diagram(value):
    if value is None:
        return None
    if not isinstance(value, dict) or value.get('mime') != 'image/png':
        raise ValueError('PNG·JPG 구성도 이미지 1장을 다시 첨부해 주세요.')
    encoded = value.get('base64', '')
    if not isinstance(encoded, str) or len(encoded) > ((MAX_BYTES + 2) // 3) * 4:
        raise ValueError('구성도는 10MB 이하로 첨부해 주세요.')
    try:
        raw = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError):
        raise ValueError('구성도 이미지 데이터를 읽을 수 없습니다.') from None
    if len(raw) < 33 or len(raw) > MAX_BYTES or raw[:8] != b'\x89PNG\r\n\x1a\n' or raw[12:16] != b'IHDR':
        raise ValueError('올바른 구성도 이미지가 아닙니다.')
    width, height = struct.unpack('>II', raw[16:24])
    if not width or not height or width > 10000 or height > 10000 or width * height > 16000000 or width != value.get('width') or height != value.get('height'):
        raise ValueError('구성도 이미지의 크기를 확인해 주세요. 최대 1,600만 화소입니다.')
    return {'name': str(value.get('name', '시스템 구성도'))[:150], 'width': width, 'height': height, 'data': raw}

def append_diagram(root, diagram):
    hp = 'http://www.hancom.co.kr/hwpml/2011/paragraph'
    hc = 'http://www.hancom.co.kr/hwpml/2011/core'
    ET.register_namespace('hc', hc)
    ow, oh = diagram['width'] * 75, diagram['height'] * 75
    scale = min(47060 / ow, 60000 / oh, 1)
    width, height = max(1, round(ow * scale)), max(1, round(oh * scale))
    heading = ET.SubElement(root, f'{{{hp}}}p', {'id':'2147483648','paraPrIDRef':'55','styleIDRef':'0','pageBreak':'1','columnBreak':'0','merged':'0'})
    run = ET.SubElement(heading, f'{{{hp}}}run', {'charPrIDRef':'61'})
    ET.SubElement(run, f'{{{hp}}}t').text = '[별첨] 시스템 구성도'
    paragraph = ET.SubElement(root, f'{{{hp}}}p', {'id':'2147483648','paraPrIDRef':'54','styleIDRef':'0','pageBreak':'0','columnBreak':'0','merged':'0'})
    run = ET.SubElement(paragraph, f'{{{hp}}}run', {'charPrIDRef':'62'})
    picture = ET.SubElement(run, f'{{{hp}}}pic', {'id':'1987654321','zOrder':'12','numberingType':'PICTURE','textWrap':'TOP_AND_BOTTOM','textFlow':'BOTH_SIDES','lock':'0','dropcapstyle':'None','href':'','groupLevel':'0','instid':'1987654322','reverse':'0'})
    def sub(name, attrs, parent=picture, namespace=hp):
        return ET.SubElement(parent, f'{{{namespace}}}{name}', {k:str(v) for k,v in attrs.items()})
    sub('offset', {'x':0,'y':0})
    sub('orgSz', {'width':ow,'height':oh})
    sub('curSz', {'width':width,'height':height})
    sub('flip', {'horizontal':0,'vertical':0})
    sub('rotationInfo', {'angle':0,'centerX':width//2,'centerY':height//2,'rotateimage':1})
    info = sub('renderingInfo', {})
    sub('transMatrix', {'e1':1,'e2':0,'e3':0,'e4':0,'e5':1,'e6':0}, info, hc)
    sub('scaMatrix', {'e1':width/ow,'e2':0,'e3':0,'e4':0,'e5':height/oh,'e6':0}, info, hc)
    sub('rotMatrix', {'e1':1,'e2':0,'e3':0,'e4':0,'e5':1,'e6':0}, info, hc)
    rect = sub('imgRect', {})
    for name, x, y in [('pt0',0,0),('pt1',ow,0),('pt2',ow,oh),('pt3',0,oh)]:
        sub(name, {'x':x,'y':y}, rect, hc)
    sub('imgClip', {'left':0,'right':ow,'top':0,'bottom':oh})
    sub('inMargin', {'left':0,'right':0,'top':0,'bottom':0})
    sub('imgDim', {'dimwidth':ow,'dimheight':oh})
    sub('img', {'binaryItemIDRef':'systemDiagram','bright':0,'contrast':0,'effect':'REAL_PIC','alpha':0}, namespace=hc)
    sub('effects', {})
    sub('sz', {'width':width,'widthRelTo':'ABSOLUTE','height':height,'heightRelTo':'ABSOLUTE','protect':0})
    sub('pos', {'treatAsChar':1,'affectLSpacing':0,'flowWithText':1,'allowOverlap':0,'holdAnchorAndSO':0,'vertRelTo':'PARA','horzRelTo':'COLUMN','vertAlign':'TOP','horzAlign':'LEFT','vertOffset':0,'horzOffset':0})
    sub('outMargin', {'left':0,'right':0,'top':0,'bottom':0})
    sub('shapeComment', {}).text = '시스템 구성도'

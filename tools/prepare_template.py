"""원본의 빈 양식만 추출한다. 작성예시·이미지·기존 문서 메타데이터 제거."""
import argparse
import io
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
from zipfile import ZipFile, ZIP_STORED
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from hwpx import register_namespaces, xml_bytes, HP, NS

def prepare(source_path, destination):
    with ZipFile(source_path) as source:
        raw = source.read('Contents/section0.xml')
        register_namespaces(raw)
        section = ET.fromstring(raw)
        cut = next((i for i,p in enumerate(section) if '[작성예시]' in ''.join(p.itertext())), None)
        if cut is None:
            raise ValueError('원본의 빈 양식과 작성예시 경계를 찾지 못했습니다.')
        for child in list(section)[cut:]:
            section.remove(child)
        if len(section.findall('.//hp:tbl', NS)) != 4:
            raise ValueError('지원하지 않는 원본 양식입니다.')
        removed = {n for n in source.namelist() if n.startswith('BinData/') or n == 'Preview/PrvImage.png'}
        result = {}
        for item in source.infolist():
            name = item.filename
            if name in removed:
                continue
            raw = source.read(name)
            if name == 'Contents/section0.xml':
                raw = xml_bytes(section)
            elif name == 'Preview/PrvText.txt':
                raw = '\n'.join(t.text or '' for t in section.iter('{'+HP+'}t')).encode('utf-8')
            elif name.endswith(('.xml','.hpf','.rdf')):
                register_namespaces(raw)
                root = ET.fromstring(raw)
                for parent in root.iter():
                    for child in list(parent):
                        local = child.tag.split('}')[-1]
                        values = list(child.attrib.values())
                        if any(v in removed or v.lstrip('/') in removed for v in values) or local in ['binDataList','binData']:
                            parent.remove(child)
                if name == 'Contents/content.hpf':
                    metadata = root.find('{http://www.idpf.org/2007/opf/}metadata')
                    if metadata is not None:
                        metadata.clear()
                        ET.SubElement(metadata, '{http://www.idpf.org/2007/opf/}title').text = '정보화사업 예산타당성 검토요청서'
                        ET.SubElement(metadata, '{http://www.idpf.org/2007/opf/}language').text = 'ko'
                raw = xml_bytes(root)
            result[name] = (item, raw)
        destination = Path(destination)
        destination.parent.mkdir(parents=True,exist_ok=True)
        with ZipFile(destination, 'w') as target:
            for name, (item, raw) in result.items():
                if name == 'mimetype':
                    item.compress_type = ZIP_STORED
                target.writestr(item, raw)
    return destination

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('source')
    parser.add_argument('destination')
    args = parser.parse_args()
    print(prepare(args.source,args.destination))

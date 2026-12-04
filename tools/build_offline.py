"""빈 HWPX 양식을 브라우저용 데이터와 단일 HTML에 포함한다."""
import base64
import json
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]

def build():
    with ZipFile(ROOT/'assets/request-template.hwpx') as z:
        files = {name:base64.b64encode(z.read(name)).decode('ascii') for name in z.namelist()}
    original = ROOT/'assets/original-request-form.hwpx'
    original_data = {'name':'붙임1_정보화사업 예산타당성 검토요청서(서식)_27년도 사업.hwpx',
                     'base64':base64.b64encode(original.read_bytes()).decode('ascii')}
    data = 'globalThis.GWANGJIN_TEMPLATE = '+json.dumps(files,ensure_ascii=True,separators=(',',':'))+';\n'
    data += 'globalThis.GWANGJIN_ORIGINAL_FORM = '+json.dumps(original_data,ensure_ascii=True,separators=(',',':'))+';\n'
    sw_forms = {}
    for key, filename, name, mime in [
        ('request','sw-review-request.hwpx','붙임2_과업내용(확정_변경) 심의요청서.hwpx','application/hwp+zip'),
        ('impact','sw-impact-assessment.hwpx','붙임3_소프트웨어사업 영향평가 결과서.hwpx','application/hwp+zip'),
    ]:
        sw_forms[key] = {'name':name,'mime':mime,'base64':base64.b64encode((ROOT/'assets'/filename).read_bytes()).decode('ascii')}
    data += 'globalThis.GWANGJIN_SW_FORMS = '+json.dumps(sw_forms,ensure_ascii=True,separators=(',',':'))+';\n'
    consult_forms = {}
    for key, filename, name in [
        ('request','consult-request.hwpx','(양식)3_정보화사업 사전협의 신청서_25년 개정판.hwpx'),
        ('self_review','consult-self-review.hwpx','(양식)4_사전협의 자체검토결과서_25년 개정판.hwpx'),
        ('duration','consult-duration.hwpx','(양식)5_소프트웨어 개발사업의 적정 사업기간 산정서.hwpx'),
        ('cloud','consult-cloud.hwpx','(양식)6_클라우드컴퓨팅서비스 이용 검토서.hwpx'),
    ]:
        consult_forms[key] = {'name':name,'mime':'application/hwp+zip','base64':base64.b64encode((ROOT/'assets'/filename).read_bytes()).decode('ascii')}
    data += 'globalThis.GWANGJIN_CONSULT_FORMS = '+json.dumps(consult_forms,ensure_ascii=True,separators=(',',':'))+';\n'
    (ROOT/'static/template-data.js').write_text(data,encoding='utf-8')
    html = (ROOT/'static/index.html').read_text(encoding='utf-8')
    favicon_data = base64.b64encode((ROOT/'static/favicon.svg').read_bytes()).decode('ascii')
    html = html.replace('href="./favicon.svg"', 'href="data:image/svg+xml;base64,'+favicon_data+'"')
    bi_data = base64.b64encode((ROOT/'static/brand-bi.png').read_bytes()).decode('ascii')
    html = html.replace('src="./brand-bi.png"', 'src="data:image/png;base64,'+bi_data+'"')
    css = (ROOT/'static/style.css').read_text(encoding='utf-8')
    title_font = base64.b64encode((ROOT/'static/fonts/black-han-sans.ttf').read_bytes()).decode('ascii')
    css = css.replace("./fonts/black-han-sans.ttf", 'data:font/ttf;base64,'+title_font)
    html = html.replace('<link rel="stylesheet" href="./style.css">','<style>\n'+css+'\n</style>')
    for name in ['template-data.js','diagram.js','offline.js','request-form.js','sw-review.js','consultation.js','consult-review.js','app.js']:
        code = (ROOT/'static'/name).read_text(encoding='utf-8').replace('</script','<\\/script')
        # defer는 외부 스크립트에만 적용되므로 DOMContentLoaded 시점에 본문 실행.
        if name=='app.js':
            code = "document.addEventListener('DOMContentLoaded',()=>{\n"+code+"\n});"
        html = html.replace(f'<script src="./{name}" defer></script>','<script>\n'+code+'\n</script>')
    (ROOT/'광진구_정보화사업_관리_도우미.html').write_text(html,encoding='utf-8')
    pages = ROOT/'docs'
    pages.mkdir(exist_ok=True)
    (pages/'index.html').write_text(html,encoding='utf-8')
    (pages/'favicon.svg').write_bytes((ROOT/'static/favicon.svg').read_bytes())
    (pages/'.nojekyll').write_text('',encoding='utf-8')
    print('독립 실행 HTML 생성 완료')

if __name__=='__main__':
    build()

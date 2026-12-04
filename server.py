"""Python 3.10+ 표준 라이브러리만 사용하는 로컬 업무 도구."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import secrets
import threading
from urllib.parse import quote, urlsplit
from urllib.request import build_opener, ProxyHandler
import webbrowser
from domain import assess, validate_document, ValidationError
from hwpx import generate, TEMPLATE

BASE = Path(__file__).parent
TOKEN = secrets.token_urlsafe(32)

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass  # 입력값·접속 이력 저장 안 함

    def send(self, status, content, mime='application/json; charset=utf-8', extra=None):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(content)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'")
        for key, value in (extra or {}).items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(content)

    def json(self, status, value):
        self.send(status, json.dumps(value,ensure_ascii=False).encode('utf-8'))

    def valid_host(self):
        return self.headers.get('Host') == f'127.0.0.1:{self.server.server_port}'

    def do_GET(self):
        if not self.valid_host():
            return self.json(403, {'message':'로컬 주소로 접속해 주세요.'})
        path = urlsplit(self.path).path
        files = {'/':('index.html','text/html; charset=utf-8'),
                 '/app.js':('app.js','text/javascript; charset=utf-8'),
                 '/offline.js':('offline.js','text/javascript; charset=utf-8'),
                 '/diagram.js':('diagram.js','text/javascript; charset=utf-8'),
                 '/request-form.js':('request-form.js','text/javascript; charset=utf-8'),
                 '/sw-review.js':('sw-review.js','text/javascript; charset=utf-8'),
                 '/consultation.js':('consultation.js','text/javascript; charset=utf-8'),
                 '/consult-review.js':('consult-review.js','text/javascript; charset=utf-8'),
                 '/brand-bi.png':('brand-bi.png','image/png'),
                 '/favicon.svg':('favicon.svg','image/svg+xml'),
                 '/fonts/black-han-sans.ttf':('fonts/black-han-sans.ttf','font/ttf'),
                 '/fonts/OFL-BlackHanSans.txt':('fonts/OFL-BlackHanSans.txt','text/plain; charset=utf-8'),
                 '/template-data.js':('template-data.js','text/javascript; charset=utf-8'),
                 '/style.css':('style.css','text/css; charset=utf-8')}
        if path == '/api/config':
            return self.json(200, {'appId':'gwangjin-helper','token':TOKEN,'templateReady':TEMPLATE.exists()})
        if path not in files:
            return self.json(404, {'message':'페이지를 찾을 수 없습니다.'})
        name, mime = files[path]
        self.send(200, (BASE/'static'/name).read_bytes(), mime)

    def do_POST(self):
        origin = f'http://127.0.0.1:{self.server.server_port}'
        if not self.valid_host() or self.headers.get('Origin') not in [None, origin] or not secrets.compare_digest(self.headers.get('X-App-Token',''),TOKEN):
            return self.json(403, {'message':'프로그램 시작 화면에서 다시 접속해 주세요.'})
        if self.headers.get_content_type() != 'application/json':
            return self.json(415, {'message':'JSON 입력만 지원합니다.'})
        self.connection.settimeout(15)
        try:
            length = int(self.headers.get('Content-Length','0'))
            if not 0 < length <= 16_000_000:
                return self.json(413, {'message':'입력 데이터 크기를 확인해 주세요.'})
            payload = json.loads(self.rfile.read(length))
        except (ValueError, TimeoutError):
            return self.json(400, {'message':'입력 정보를 읽을 수 없습니다.'})
        try:
            if self.path == '/api/assess':
                return self.json(200, assess(payload))
            if self.path == '/api/validate':
                validate_document(payload)
                return self.json(200, {'valid':True})
            if self.path == '/api/document':
                data = validate_document(payload)
                content = generate(data)
                filename = '예산타당성_검토요청서_' + ''.join(c for c in data['name'] if c not in '\\/:*?"<>|')[:70] + '_초안.hwpx'
                return self.send(200, content, 'application/hwp+zip', {'Content-Disposition': "attachment; filename=request.hwpx; filename*=UTF-8''"+quote(filename)})
            return self.json(404, {'message':'요청한 기능이 없습니다.'})
        except ValidationError as error:
            return self.json(422, {'message':str(error), 'errors':error.errors})
        except Exception:
            return self.json(500, {'message':'문서 생성 중 오류가 발생했습니다. 양식 파일이 있는지 확인한 뒤 다시 시도해 주세요.'})

def main():
    parser = argparse.ArgumentParser(description='광진구 정보화사업 관리 도우미')
    parser.add_argument('--port', type=int, default=8765)
    parser.add_argument('--no-browser', action='store_true')
    args = parser.parse_args()
    if not TEMPLATE.exists():
        raise SystemExit('assets/request-template.hwpx 양식 파일이 없습니다. 전체 폴더를 다시 압축 해제해 주세요.')
    url = f'http://127.0.0.1:{args.port}'
    try:
        server = ThreadingHTTPServer(('127.0.0.1',args.port),Handler)
    except OSError:
        try:
            with build_opener(ProxyHandler({})).open(url+'/api/config',timeout=2) as response:
                existing = json.load(response)
            if existing.get('appId') == 'gwangjin-helper':
                print(f'이미 실행 중인 도우미를 사용합니다: {url}',flush=True)
                if not args.no_browser:
                    webbrowser.open(url)
                return
        except Exception:
            pass
        raise SystemExit('실행 포트를 사용할 수 없습니다. 이미 열린 도우미 창을 확인하거나 --port 8766으로 실행해 주세요.')
    server.daemon_threads = True
    url = f'http://127.0.0.1:{server.server_port}'
    print(f'광진구 정보화사업 관리 도우미\n실행 주소: {url}\n사용 중에는 이 실행 창을 닫지 마세요. 창을 닫으면 판별·다운로드가 중단됩니다.\n종료: 이 창에서 Ctrl+C\n입력값은 저장하지 않습니다.',flush=True)
    if not args.no_browser:
        threading.Timer(0.7, lambda:webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()

if __name__ == '__main__':
    main()

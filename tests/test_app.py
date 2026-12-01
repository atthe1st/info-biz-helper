import copy
import io
import json
from pathlib import Path
import sys
import threading
import unittest
from decimal import Decimal
from http.client import HTTPConnection
from zipfile import ZipFile, ZIP_STORED
import xml.etree.ElementTree as ET
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from domain import assess, validate_document, ValidationError, fmt, KINDS
from hwpx import generate, TEMPLATE, NS
from server import Handler, ThreadingHTTPServer, TOKEN

def sample():
    return {'basic':{'name':'가명 정보화시스템 개선','amount':'50000','description':'민원 안내 검색 기능을 개발합니다.'},
        'answers':{'scope':'yes','kinds':['development'],'confirmed':True},
        'form':{'department':'예시부서','team':'예시팀','officer':'담당자 A','phone':'02-450-0000','purpose':'민원 안내 개선','cost_basis':'개발비 50,000천원',
        'contract':'검토한 계약방법','effect':'검색 편의 개선','business_type':'기존 정보시스템 보강','audience':'직원+구민(내·외부)',
        'subtypes':['S/W 개발'],'start_date':'2027-01-01','end_date':'2027-12-31','tasks':'검색 기능 개발',
        'workflow':'기존 정보를 수동 검색','improvement':'','notes':'','year':'2027','reviewed':True,
        'budgets':[{'unit':'정보화','detail':'개발비 50,000천원','past2':'','past1':'1000','national':'0','city':'0','district':'50000','remark':''}]}}

class AssessmentTests(unittest.TestCase):
    def test_twenty_provisional_cases(self):
        # 담당자가 확정한 실제 사례가 아닌 구현 검증용 20개 조합.
        cases=[(['office_hw'],'excluded'),(['office_sw'],'excluded'),(['fees'],'excluded'),(['similar'],'excluded'),
            (['office_hw','office_sw'],'excluded'),(['office_hw','fees'],'excluded'),(['office_sw','fees'],'excluded'),
            (['office_hw','office_sw','fees'],'excluded'),(['isp'],'target'),(['development'],'target'),
            (['database'],'target'),(['infrastructure'],'target'),(['maintenance'],'target'),(['other'],'target'),
            (['development','database'],'target'),(['office_hw','development'],'target'),(['office_sw','development'],'target'),
            (['fees','maintenance'],'target'),(['similar','database'],'target'),(['office_hw','fees','infrastructure'],'target')]
        for kinds, expected in cases:
            with self.subTest(kinds=kinds):
                p=sample();p['answers'].update(kinds=kinds,similar_basis='1',similar_reason='일반 사무기기 구매와 동일한 용도',other_detail='정보화 운영 과업',mixed_confirm='yes')
                self.assertEqual(assess(p)['status'],expected)

    def test_out_of_scope(self):
        p=sample();p['answers']={'scope':'no'}
        self.assertEqual(assess(p)['status'],'excluded')

    def test_missing_and_ambiguous_answers_block(self):
        mutations=[{'scope':''},{'kinds':[]},{'kinds':['similar']},{'kinds':['other']},
            {'kinds':['office_hw','development']},{'confirmed':False},{'kinds':['unknown']}]
        for mutation in mutations:
            with self.subTest(mutation=mutation):
                p=sample();p['answers'].update(mutation)
                with self.assertRaises(ValidationError):assess(p)

    def test_budget_amount_does_not_change_classification(self):
        for amount in ['0','1','30000','500000','999999999999']:
            p=sample();p['basic']['amount']=amount
            self.assertEqual(assess(p)['status'],'target')

class ValidationTests(unittest.TestCase):
    def test_document_invalid_data(self):
        cases=[('department',''),('year','1999'),('end_date','2026-01-01'),('start_date','bad'),
               ('audience','unknown'),('business_type','unknown'),('reviewed',False),('purpose','\x00')]
        for key,value in cases:
            with self.subTest(key=key):
                p=sample();p['form'][key]=value
                with self.assertRaises(ValidationError):validate_document(p)

    def test_amounts_and_precision(self):
        for amount in ['-1','NaN','Infinity','1e3','1,000','0.0001',True]:
            p=sample();p['basic']['amount']=amount
            with self.subTest(amount=amount),self.assertRaises(ValidationError):validate_document(p)
        p=sample();p['basic']['amount']='0.003';p['form']['budgets'][0].update(national='0.001',city='0.001',district='0.001')
        self.assertEqual(validate_document(p)['amount'],Decimal('0.003'))
        self.assertEqual(fmt(Decimal('50000')),'50,000')
        self.assertEqual(fmt(Decimal('0.001')),'0.001')

    def test_budget_sum_and_max_rows(self):
        p=sample();p['form']['budgets'][0]['district']='49999'
        with self.assertRaises(ValidationError):validate_document(p)
        p=sample();p['form']['budgets']*=21
        with self.assertRaises(ValidationError):validate_document(p)

    def test_excluded_cannot_download(self):
        p=sample();p['answers']['kinds']=['office_hw']
        with self.assertRaises(ValidationError):validate_document(p)

class DocumentTests(unittest.TestCase):
    def test_sanitized_template(self):
        with ZipFile(TEMPLATE) as z:
            self.assertFalse(any(n.startswith('BinData/') for n in z.namelist()))
            raw=b'\n'.join(z.read(n) for n in z.namelist())
            for forbidden in ['[작성예시]','김진윤','450-7213','Fasoo_Trace_ID','광진GPT']:
                self.assertNotIn(forbidden.encode(),raw)

    def test_ten_document_scenarios(self):
        variants=[]
        for i in range(10):
            p=sample()
            if i==1:p['form']['purpose']='긴 사업목적 설명입니다. '*200
            if i==2:p['form']['tasks']='개발 내용\n테스트 내용\n배포 내용\n'*20
            if i==3:
                p['form']['improvement']='개선방향을 입력합니다.';p['form']['notes']='참고사항입니다.'
            if i==4:
                p['basic']['name']='안내 <시스템> & "개선"';p['form']['effect']='정확성 & 접근성 <개선>'
            if i==5:
                p['form']['year']='2028'
            if i==6:
                p['form']['budgets']*=2;p['basic']['amount']='100000'
            if i==7:
                p['form']['budgets']*=20;p['basic']['amount']='1000000'
            if i==8:
                p['basic']['amount']='0.003';p['form']['budgets'][0].update(national='0.001',city='0.001',district='0.001')
            if i==9:
                p['form']['audience']='구민(외부)';p['form']['business_type']='정보시스템 신규 구축';p['form']['subtypes']=['H/W장비 도입','S/W 개발']
            variants.append(p)
        for index,p in enumerate(variants):
            with self.subTest(index=index):
                result=generate(validate_document(p))
                with ZipFile(io.BytesIO(result)) as z:
                    self.assertIsNone(z.testzip())
                    self.assertEqual(z.infolist()[0].filename,'mimetype')
                    self.assertEqual(z.getinfo('mimetype').compress_type,ZIP_STORED)
                    for name in z.namelist():
                        if name.endswith(('.xml','.hpf','.rdf')):ET.fromstring(z.read(name))
                    root=ET.fromstring(z.read('Contents/section0.xml'))
                    text='\n'.join(t.text or '' for t in root.findall('.//hp:t',NS))
                    for value in [p['basic']['name'],p['form']['purpose'],p['form']['tasks'],p['form']['workflow'],p['form']['effect']]:
                        self.assertIn(value.strip(),text)
                    self.assertNotIn('[작성예시]',text)
                    self.assertIn('담당자 A',text)
                    table=root.findall('.//hp:tbl',NS)[3]
                    self.assertEqual(int(table.get('rowCnt')),len(p['form']['budgets'])+2)
                    self.assertIn(str(int(p['form']['year'])-2)+'년',text)
                    for row in p['form']['budgets']:
                        self.assertIn(row['unit'],text);self.assertIn(row['detail'],text)

class ServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
        cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True)
        cls.thread.start()
    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown();cls.server.server_close();cls.thread.join()
    def request(self,path,body=None,headers=None):
        c=HTTPConnection('127.0.0.1',self.server.server_port,timeout=10)
        c.request('POST' if body is not None else 'GET',path,json.dumps(body) if body is not None else None,headers=headers or {})
        r=c.getresponse();status=r.status;data=r.read();c.close();return status,data
    def test_config_and_static(self):
        status,data=self.request('/api/config');self.assertEqual(status,200);self.assertTrue(json.loads(data)['templateReady'])
        self.assertEqual(self.request('/')[0],200)
        self.assertEqual(self.request('/../server.py')[0],404)
        self.assertEqual(self.request('/assets/request-template.hwpx')[0],404)
    def test_csrf_host_and_origin(self):
        self.assertEqual(self.request('/api/assess',sample(),{'Content-Type':'application/json'})[0],403)
        for headers in [{'Host':'attacker.example'}, {'Origin':'https://attacker.example'}]:
            self.assertEqual(self.request('/api/assess',sample(),{'Content-Type':'application/json','X-App-Token':TOKEN,**headers})[0],403)
    def test_end_to_end_download(self):
        headers={'Content-Type':'application/json','X-App-Token':TOKEN}
        self.assertEqual(self.request('/api/assess',sample(),headers)[0],200)
        self.assertEqual(self.request('/api/validate',sample(),headers)[0],200)
        status,data=self.request('/api/document',sample(),headers)
        self.assertEqual(status,200)
        with ZipFile(io.BytesIO(data)) as z:self.assertIsNone(z.testzip())
        p=sample();p['form']['purpose']=''
        self.assertEqual(self.request('/api/document',p,headers)[0],422)

if __name__=='__main__':unittest.main()

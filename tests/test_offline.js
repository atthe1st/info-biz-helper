'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
vm.runInThisContext(fs.readFileSync(path.join(root,'static/template-data.js'),'utf8'));
vm.runInThisContext(fs.readFileSync(path.join(root,'static/offline.js'),'utf8'));
const sample=()=>({basic:{name:'가명 정보화시스템 개선',amount:'50000',description:'민원 안내 검색 기능을 개발합니다.'},answers:{scope:'yes',kinds:['development'],confirmed:true},form:{department:'예시부서',team:'예시팀',officer:'담당자 A',phone:'02-450-0000',purpose:'민원 안내 개선',cost_basis:'개발비 50,000천원',contract:'검토한 계약방법',effect:'검색 편의 개선',business_type:'기존 정보시스템 보강',audience:'직원+구민(내·외부)',subtypes:['S/W 개발'],start_date:'2027-01-01',end_date:'2027-12-31',tasks:'검색 기능 개발',workflow:'기존 정보를 수동 검색',improvement:'',notes:'',year:'2027',reviewed:true,budgets:[{unit:'정보화',detail:'개발비 50,000천원',past2:'',past1:'1000',national:'0',city:'0',district:'50000',remark:''}]}});
const api=globalThis.GwangjinOffline;
const cases=[[['office_hw'],'excluded'],[['office_sw'],'excluded'],[['fees'],'excluded'],[['similar'],'excluded'],[['office_hw','office_sw'],'excluded'],[['office_hw','fees'],'excluded'],[['office_sw','fees'],'excluded'],[['office_hw','office_sw','fees'],'excluded'],[['isp'],'target'],[['development'],'target'],[['database'],'target'],[['infrastructure'],'target'],[['maintenance'],'target'],[['other'],'target'],[['development','database'],'target'],[['office_hw','development'],'target'],[['office_sw','development'],'target'],[['fees','maintenance'],'target'],[['similar','database'],'target'],[['office_hw','fees','infrastructure'],'target']];
for(const [kinds,expected] of cases){const p=sample();Object.assign(p.answers,{kinds,similar_basis:'1',similar_reason:'일반 사무기기와 유사한 용도',other_detail:'그 밖의 정보화 과업',mixed_confirm:'yes'});assert.equal(api.assess(p).status,expected);}
for(const mutation of [{confirmed:false},{kinds:[]},{kinds:['similar']},{kinds:['office_hw','development']},{kinds:['other']}]){const p=sample();Object.assign(p.answers,mutation);assert.throws(()=>api.assess(p));}
for(const amount of ['NaN','Infinity','-1','1,000','0.0001']){const p=sample();p.basic.amount=amount;assert.throws(()=>api.validate(p));}
for(const [key,value] of [['department',''],['purpose',''],['year','1999'],['start_date','2027-02-30'],['end_date','2026-12-31'],['reviewed',false]]){const p=sample();p.form[key]=value;assert.throws(()=>api.validate(p));}
const p=sample();p.form.budgets[0].district='49999';assert.throws(()=>api.validate(p));
const output=path.join(root,'검증자료','offline-test');fs.mkdirSync(output,{recursive:true});
for(let i=0;i<10;i++){const p=sample();if(i===1)p.form.purpose='긴 사업목적입니다. '.repeat(200);if(i===2)p.form.tasks='여러 줄 과업\n'.repeat(50);if(i===3){p.form.improvement='개선';p.form.notes='참고사항';}if(i===4){p.basic.name='안내 <시스템> & "개선"';p.form.effect='접근성 & <정확성>';p.form.notes='가격 $1 / $11 / $&';}if(i===5)p.form.year='2028';if(i===6){p.form.budgets.push({...p.form.budgets[0]});p.basic.amount='100000';}if(i===7){p.form.budgets=Array.from({length:20},()=>({...p.form.budgets[0]}));p.basic.amount='1000000';}if(i===8){p.basic.amount='0.003';Object.assign(p.form.budgets[0],{national:'0.001',city:'0.001',district:'0.001'});}if(i===9){p.form.audience='구민(외부)';p.form.business_type='정보시스템 신규 구축';p.form.subtypes=['H/W장비 도입','S/W 개발'];}const bytes=api.documentBytes(p);fs.writeFileSync(path.join(output,`case-${i}.hwpx`),bytes);fs.writeFileSync(path.join(output,`case-${i}.json`),JSON.stringify(p));}
// 네트워크 호출 없이 API 계약을 끝까지 사용한다.
(async()=>{const p=sample();assert.equal((await api.request('/api/assess',p)).status,'target');assert.equal((await api.request('/api/validate',p)).valid,true);const file=await api.request('/api/document',p);assert.ok(file.blob.size>10000);assert.ok(file.disposition.includes('.hwpx'));console.log('Offline: 20 assessment cases, validation checks, 10 HWPX scenarios and API flow passed.');})();

'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../static/consult-review.js'),'utf8'));
const c=globalThis.GwangjinConsult;
function sample(){const s=c.initial();s.basic={name:'사전협의 가명 사업',amount:'150000',development:'120000',description:'신청 사업 범위를 확인한 정보화사업',kind:'new'};Object.assign(s.answers,{scope:'yes',information:'yes',new_tasks:['none'],types:['development'],exemptions:['none'],confirmed:true});return s;}
let cases=0;
const status=(s,expected)=>{assert.equal(c.assess(s).status,expected);cases++;};
status(sample(),'target');
for(const [amount,expected] of [['99999.999','excluded'],['100000','target'],['100000.001','target']]){const s=sample();Object.assign(s.basic,{kind:'continuing',amount,development:'0'});status(s,expected);}
for(const [development,expected] of [['199999.999','excluded'],['200000','target'],['200000.001','target']]){const s=sample();Object.assign(s.basic,{kind:'continuing',amount:'250000',development});s.answers.types=['maintenance'];status(s,expected);}
for(const key of ['isp','isp_result','website','cloud','other_new']){const s=sample();Object.assign(s.basic,{kind:'continuing',amount:'30000',development:'1000'});Object.assign(s.answers,{new_tasks:[key],new_detail:'해당 연도 신규 시스템 과업'});status(s,'target');}
for(const key of ['purchase','network','content','database','management']){const s=sample();s.basic.development='0';Object.assign(s.answers,{types:[key],adds_function:'no'});status(s,'excluded');s.answers.adds_function='yes';status(s,'target');}
for(const key of ['maintenance','replacement']){const s=sample();s.basic.development='1000';s.answers.types=[key];status(s,'excluded');}
for(const [key] of c.exemptions.filter(t=>t[0]!=='none')){const s=sample();s.basic.development='0';Object.assign(s.answers,{types:['other'],exemptions:[key],exempt_other:'no'});status(s,'excluded');}
const mixed=sample();Object.assign(mixed.answers,{types:['maintenance','development'],mixed_confirm:true});status(mixed,'target');assert.equal(c.assess(mixed).mixed,true);mixed.answers.mixed_confirm=false;assert.throws(()=>c.assess(mixed));
const combined=sample();Object.assign(combined.answers,{exemptions:['security'],exempt_other:'yes',mixed_detail:'별도의 신규 업무시스템 개발',mixed_confirm:true});status(combined,'target');combined.answers.mixed_detail='';assert.throws(()=>c.assess(combined));
const cloud=sample();Object.assign(cloud.basic,{kind:'continuing',amount:'50000',development:'0'});Object.assign(cloud.answers,{new_tasks:['cloud'],types:['maintenance'],mixed_confirm:true});status(cloud,'target');
const contradiction=sample();Object.assign(contradiction.answers,{new_tasks:['website'],exemptions:['web_quality'],exempt_other:'no'});assert.throws(()=>c.assess(contradiction));
const costConflict=sample();Object.assign(costConflict.answers,{exemptions:['rental_only'],exempt_other:'no'});assert.throws(()=>c.assess(costConflict));
const outside=sample();outside.answers.scope='no';status(outside,'outside');
const notInfo=sample();notInfo.answers.information='no';status(notInfo,'excluded');
const follow=c.initial();follow.answers.mode='followup';status(follow,'guidance');
for(const [field,value] of [['amount',''],['amount','-1'],['amount','NaN'],['amount','1,000'],['amount','100000.0001'],['development','200000'],['kind','unknown']]){const s=sample();s.basic[field]=value;assert.throws(()=>c.assess(s));}
for(const [field,value] of [['scope',''],['new_tasks',[]],['new_tasks',['none','isp']],['types',[]],['types',['unknown']],['exemptions',[]],['exemptions',['none','api']],['confirmed',false],['types',null]]){const s=sample();s.answers[field]=value;assert.throws(()=>c.assess(s));}
const state=sample();state.answers.confirmed=true;c.update(state,{dataset:{consultArray:'new_tasks'},value:'isp',checked:true});assert.deepEqual(state.answers.new_tasks,['isp']);assert.equal(state.answers.confirmed,false);c.update(state,{dataset:{consultArray:'new_tasks'},value:'none',checked:true});assert.deepEqual(state.answers.new_tasks,['none']);
console.log(`Consultation: ${cases} classification cases, 1억·2억 boundaries, mixed cases, exclusions, validation and follow-up separation passed.`);

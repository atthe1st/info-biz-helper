'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../static/sw-review.js'),'utf8'));
const sw=globalThis.GwangjinSW;
const sample=(kinds=['development'])=>{const s=sw.initial();s.basic={name:'가명 SW사업',description:'SW 관련 과업을 확인한 예시 사업',amount:'1000'};Object.assign(s.answers,{scope:'yes',kinds,confirmed:true});return s;};
let count=0;
for(const type of ['development','purchase','operation','consulting','data','sw_infrastructure','sw_content']){assert.equal(sw.assess(sample([type])).status,'target');count++;}
for(const type of ['hardware','video','network_fee']){assert.equal(sw.assess(sample([type])).status,'excluded');count++;}
for(const positive of ['development','purchase','operation'])for(const negative of ['hardware','video','network_fee']){const s=sample([positive,negative]);s.answers.mixed_confirm=true;assert.equal(sw.assess(s).status,'target');assert.equal(sw.assess(s).mixed,true);count++;}
for(const other_sw of ['yes','no']){const s=sample(['other']);Object.assign(s.answers,{other_sw,other_detail:'담당 부서에 확인한 구체적 과업 설명'});assert.equal(sw.assess(s).status,other_sw==='yes'?'target':'excluded');count++;}
for(const amount of ['','0','0.001','100000','999999999999']){const s=sample(['purchase']);s.basic.amount=amount;assert.equal(sw.assess(s).status,'target');}
for(const kinds of [[],['unknown'],['hardware','development']])assert.throws(()=>sw.assess(sample(kinds)));
const other=sample(['other']);other.answers.other_detail='과업 설명';assert.throws(()=>sw.assess(other));
const unanswered=sample();unanswered.answers.confirmed=false;assert.throws(()=>sw.assess(unanswered));
const missing=sample();missing.basic.name='';assert.throws(()=>sw.assess(missing));
const unsupported=sample();unsupported.answers.kinds='development';assert.throws(()=>sw.assess(unsupported));
const outside=sample();outside.answers.scope='no';assert.equal(sw.assess(outside).status,'outside');
const after=sample();after.answers.phase='after';assert.equal(sw.assess(after).status,'guidance');assert.ok(!['target','excluded'].includes(sw.assess(after).status));
const renderOther=sw.initial();renderOther.answers.phase='after';const esc=v=>String(v??'').replace(/[<>]/g,'');const heading=(a,b,c)=>a+b+c;const html=sw.render(renderOther,{esc,heading});assert.ok(html.includes('계약 후 과업내용 변경'));assert.ok(!html.includes('id="sw-wizard"'));
console.log(`SW review: ${count} classification cases, amount independence, mixed/other confirmation, scope and post-contract guidance passed.`);

/* 실제 배포 HTML의 스크립트로 네트워크 없는 화면 흐름을 검증한다.
   DOM 대역을 사용하므로 실제 브라우저의 레이아웃 검증은 별도이다. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'광진구_정보화사업_관리_도우미.html'),'utf8');
assert.ok(!/<script\s+src=/.test(html));assert.ok(!/<link\s+rel="stylesheet"/.test(html));
let downloads=0,fetches=0;const savedBlobs=[],savedNames=[];
const events={},appEvents={};
const element=(id)=>({id,innerHTML:'',attributes:{},setAttribute(k,v){this.attributes[k]=v;},focus(){},addEventListener(type,fn){(id==='app'?appEvents:events)[id+':'+type]=fn;},classList:{toggle(){}}});
const elements=Object.fromEntries(['app','steps','main','reset','tab-budget','tab-sw','tab-consult','sidebar-title','sidebar-sub','current-work-label','budget-side-note','page-header'].map(id=>['#'+id,element(id)]));
const document={querySelector(s){if(elements[s])return elements[s];if(elements['#app'].innerHTML.includes(`id="${s.slice(1)}"`))return element(s.slice(1));return null;},querySelectorAll(){return [];},addEventListener(type,fn){events[type]=fn;},createElement(){return {click(){downloads++;savedNames.push(this.download);},remove(){}};},body:{append(){}},activeElement:null};
const ctx=vm.createContext({document,window:{location:{protocol:'file:'},scrollX:0,scrollY:0,scrollTo({top=this.scrollY,left=this.scrollX}){this.scrollY=top;this.scrollX=left;},addEventListener(){}},console,TextEncoder,TextDecoder,Blob,atob,Intl,URL:{createObjectURL(blob){savedBlobs.push(blob);return 'blob:example';},revokeObjectURL(){}},setTimeout(){return 1;},clearTimeout(){},confirm(){return true;},fetch(){fetches++;throw Error('Network must not be called.');}});
for(const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g)){
 let code=match[1];
 if(code.includes("document.addEventListener('DOMContentLoaded'"))code=code.replace(/\n\}\);\s*$/, '\nObject.defineProperty(globalThis,"state",{get:()=>state,set:v=>{state=v}});Object.defineProperty(globalThis,"swState",{get:()=>swState,set:v=>{swState=v}});Object.defineProperty(globalThis,"consultState",{get:()=>consultState,set:v=>{consultState=v}});Object.assign(globalThis,{loadSample,act,initial,swAction,handleDiagramInput,consultAction});\n});');
 vm.runInContext(code,ctx);
}
events.DOMContentLoaded();
const run=code=>vm.runInContext(code,ctx),submit=()=>appEvents['app:submit']({preventDefault(){}});
(async()=>{
 run('Math.random=()=>0');
 assert.ok(elements['#app'].innerHTML.includes('우리 사업도 검토 대상일까요?'));
 const beforeBodyClick=elements['#app'].innerHTML;
 events.click({target:{closest(selector){return selector.split(',').includes('[data-work]')?{dataset:{work:'budget'}}:null;}}});
 assert.equal(elements['#app'].innerHTML,beforeBodyClick,'본문 클릭은 업무 탭 전환이 아닙니다.');

 assert.ok(elements['#app'].innerHTML.includes('예산 편성 전 (8~9월경)'));
 assert.ok(elements['#app'].innerHTML.includes('예산이 수반되는 모든 정보화사업'));
 assert.ok(elements['#app'].innerHTML.includes('사업계획서 또는 사업설명서'));
 assert.ok(elements['#app'].innerHTML.includes('SW사업 대가 산정 가이드 등 적용'));
 assert.ok(elements['#app'].innerHTML.includes('요약 설명'));
 assert.ok(!elements['#app'].innerHTML.includes('>업무 안내<'));
 assert.ok(elements['#app'].innerHTML.includes('aria-label="예산타당성 검토요청서 양식 다운로드"'));
 const initialBudget=run('JSON.stringify(state)');await run("act('download-template')");
 assert.equal(run('JSON.stringify(state)'),initialBudget);
 assert.ok(Buffer.from(await savedBlobs[0].arrayBuffer()).equals(fs.readFileSync(path.join(root,'assets/original-request-form.hwpx'))));
 downloads=0;savedBlobs.length=0;savedNames.length=0;
 const beforeConsultBudget=run('JSON.stringify(state)'),beforeConsultSW=run('JSON.stringify(swState)');
 events.keydown({key:'End',preventDefault(){},target:{closest(){return {dataset:{work:'budget'}};}}});
 assert.equal(elements['#tab-consult'].attributes['aria-selected'],'true');
 assert.equal(elements['#tab-budget'].attributes['aria-selected'],'false');
 assert.equal(elements['#main'].attributes['aria-labelledby'],'tab-consult');
 assert.equal(elements['#reset'].hidden,false);
 assert.equal(elements['#current-work-label'].textContent,'정보화사업 사전협의');
 assert.ok(elements['#app'].innerHTML.includes('정보화 신규사업 또는 1억원 이상 계속사업'));
 assert.ok(elements['#app'].innerHTML.includes('제13조 (사전협의 신청)'));
 assert.ok(elements['#app'].innerHTML.includes('기관 제출 안내'));
 for(const [key,file] of [['request','consult-request.hwpx'],['self_review','consult-self-review.hwpx'],['duration','consult-duration.hwpx'],['cloud','consult-cloud.hwpx']]){
  await run("act('consult-download','"+key+"')");
  assert.equal(savedBlobs[savedBlobs.length-1].type,'application/hwp+zip');
  assert.ok(Buffer.from(await savedBlobs[savedBlobs.length-1].arrayBuffer()).equals(fs.readFileSync(path.join(root,'assets',file))));
 }
 assert.equal(downloads,4);
 await run("act('preview-review')");
 run('window.scrollY=690');await run("consultAction('sample')");assert.equal(run('window.scrollY'),690);
 await submit();assert.equal(run('consultState.step'),1);
 await submit();assert.equal(run('consultState.step'),1);assert.ok(elements['#app'].innerHTML.includes('전체 사업 내용과 선택한 답변'));
 appEvents['app:change']({target:{type:'checkbox',checked:true,dataset:{consultField:'answers.confirmed'}}});
 await submit();assert.equal(run('consultState.step'),2);assert.equal(run('consultState.result.status'),'target');
 assert.ok(elements['#app'].innerHTML.includes('사전협의 신청 대상입니다'));
 assert.ok(elements['#app'].innerHTML.includes('준비 서류 및 양식 다운로드'));
 await run("consultAction('followup')");assert.equal(run('consultState.step'),0);
 assert.ok(elements['#app'].innerHTML.includes('기존 사전협의 후 변경·재신청'));assert.ok(!elements['#app'].innerHTML.includes('id="consult-wizard"'));
 await run("consultAction('application')");assert.ok(elements['#app'].innerHTML.includes('id="consult-wizard"'));

 assert.equal(run('JSON.stringify(state)'),beforeConsultBudget);assert.equal(run('JSON.stringify(swState)'),beforeConsultSW);
 downloads=0;savedBlobs.length=0;savedNames.length=0;
 events.keydown({key:'ArrowLeft',preventDefault(){},target:{closest(){return {dataset:{work:'consult'}};}}});
 assert.equal(elements['#tab-sw'].attributes['aria-selected'],'true');
 await run("act('switch-work','budget')");


 await run("act('switch-work','sw')");
 assert.equal(elements['#current-work-label'].textContent,'SW사업 과업심의');
 assert.equal(elements['#tab-sw'].attributes['aria-selected'],'true');
 assert.equal(elements['#reset'].hidden,false);
 assert.ok(elements['#app'].innerHTML.includes('요약 설명'));
 assert.ok(!elements['#app'].innerHTML.includes('>업무 안내<'));
 assert.ok(elements['#app'].innerHTML.includes('aria-label="과업내용 확정 심의요청서 양식 다운로드"'));
 assert.ok(elements['#app'].innerHTML.includes('aria-label="소프트웨어사업 영향평가 결과서 양식 다운로드"'));
 const initialSW=run('JSON.stringify(swState)');
 await run("swAction('download-form','request')");await run("swAction('download-form','impact')");
 assert.equal(run('JSON.stringify(swState)'),initialSW);assert.equal(run('swState.step'),0);
 assert.ok(Buffer.from(await savedBlobs[0].arrayBuffer()).equals(fs.readFileSync(path.join(root,'assets/sw-review-request.hwpx'))));
 assert.ok(Buffer.from(await savedBlobs[1].arrayBuffer()).equals(fs.readFileSync(path.join(root,'assets/sw-impact-assessment.hwpx'))));
 downloads=0;savedBlobs.length=0;savedNames.length=0;

 await run("act('preview-review')");
 run('window.scrollY=640;window.scrollX=12');await run("swAction('sample')");assert.equal(run('window.scrollY'),640);assert.equal(run('window.scrollX'),12);await submit();assert.equal(run('swState.step'),1);
 await submit();assert.equal(run('swState.step'),1);assert.ok(elements['#app'].innerHTML.includes('사업 전체의 과업을 확인'));
 appEvents['app:change']({target:{type:'checkbox',checked:true,dataset:{swField:'answers.confirmed'}}});
 await submit();assert.equal(run('swState.step'),2);assert.equal(run('swState.result.status'),'target');
 assert.ok(elements['#app'].innerHTML.includes('발주 전 과업심의 대상입니다'));
 assert.ok(elements['#app'].innerHTML.includes('준비 서류 및 양식 다운로드'));
 const swSnapshot=run('JSON.stringify(swState)');
 await run("swAction('download-form','request')");
 await run("swAction('download-form','impact')");
 assert.equal(downloads,2);assert.equal(run('JSON.stringify(swState)'),swSnapshot);
 assert.equal(savedNames[0],'붙임2_과업내용(확정_변경) 심의요청서.hwpx');
 assert.equal(savedNames[1],'붙임3_소프트웨어사업 영향평가 결과서.hwpx');
 assert.equal(savedBlobs[0].type,'application/hwp+zip');assert.equal(savedBlobs[1].type,'application/hwp+zip');
 assert.ok(Buffer.from(await savedBlobs[0].arrayBuffer()).equals(fs.readFileSync(path.join(root,'assets/sw-review-request.hwpx'))));
 assert.ok(Buffer.from(await savedBlobs[1].arrayBuffer()).equals(fs.readFileSync(path.join(root,'assets/sw-impact-assessment.hwpx'))));

 await run("swAction('after')");assert.equal(run('swState.step'),0);
 assert.ok(elements['#app'].innerHTML.includes('계약 후 과업내용 변경'));assert.ok(!elements['#app'].innerHTML.includes('id="sw-wizard"'));
 await run("swAction('before')");
 assert.ok(elements['#app'].innerHTML.includes('id="sw-wizard"'));

 await run("act('switch-work','budget')");
 assert.ok(elements['#app'].innerHTML.includes('예산 편성 전 (8~9월경)'));
 assert.equal(elements['#tab-budget'].attributes['aria-selected'],'true');

 await run("act('preview-review')");
 run('window.scrollY=720;loadSample()');assert.equal(run('window.scrollY'),720);await submit();assert.equal(run('state.step'),1);
 // 사용자가 확인하지 않으면 네트워크 오류 대신 입력 안내가 표시되어야 한다.
 await submit();assert.equal(run('state.step'),1);assert.ok(elements['#app'].innerHTML.includes('사업 전체를 설명하는지 확인'));
 run('state.answers.confirmed=true');await submit();assert.equal(run('state.step'),2);assert.ok(elements['#app'].innerHTML.includes('검토 대상입니다'));
 await run("act('write')");assert.equal(run('state.step'),3);
 const enteredName=run('state.basic.name');
 await run("act('switch-work','sw')");
 await run("act('switch-work','budget')");
 assert.equal(run('state.step'),3);assert.equal(run('state.basic.name'),enteredName);
 const savedBudget=run('JSON.stringify(state)'),savedSW=run('JSON.stringify(swState)');
 await run("act('switch-work','consult')");await run("act('switch-work','budget')");
 assert.equal(run('JSON.stringify(state)'),savedBudget);assert.equal(run('JSON.stringify(swState)'),savedSW);


 await run("act('preview-review')");
 assert.ok(elements['#app'].innerHTML.includes('정보화사업 예산타당성 검토요청서'));
 assert.ok(elements['#app'].innerHTML.includes('1. 사업개요'));
 assert.ok(elements['#app'].innerHTML.includes('2. 정보화사업 추진내용'));
 assert.ok(elements['#app'].innerHTML.includes('3. 예산편성 세부내역'));
 assert.ok(elements['#app'].innerHTML.includes('예산타당성 검토요청서 다운로드'));
 await run("act('download-template')");assert.equal(downloads,3);assert.equal(run('state.step'),3);
 assert.equal(run('state.form.reviewed'),false);assert.equal(run('state.downloaded'),false);
 const downloadedOriginal=Buffer.from(await savedBlobs[2].arrayBuffer());
 assert.ok(downloadedOriginal.equals(fs.readFileSync(path.join(root,'assets/original-request-form.hwpx'))));
 await run("act('add-row')");assert.equal(run('state.form.budgets.length'),2);
 await run("act('remove-row',1)");assert.equal(run('state.form.budgets.length'),1);


 appEvents['app:input']({target:{type:'text',value:'담당자 입력시험',dataset:{section:'form',key:'officer'}}});
 appEvents['app:input']({target:{type:'text',value:'02-450-1234',dataset:{section:'form',key:'phone'}}});
 const image=fs.readFileSync(path.join(root,'static/brand-bi.png'));
 ctx.fixtureDiagram={name:'구성도 시험.png',mime:'image/png',width:image.readUInt32BE(16),height:image.readUInt32BE(20),base64:image.toString('base64')};
 run('GwangjinDiagram.load=async()=>{throw Error("지원하지 않는 이미지입니다.")};window.scrollY=810');
 await run('handleDiagramInput({files:[{}]})');assert.equal(run('window.scrollY'),810);
 run('state.form.reviewed=true');await submit();assert.equal(run('state.step'),3);
 assert.ok(elements['#app'].innerHTML.includes('지원하지 않는 이미지'));
 await run("act('remove-diagram')");assert.equal(run('state.diagramError'),'');
 run('GwangjinDiagram.load=async()=>fixtureDiagram;window.scrollY=810');
 await run('handleDiagramInput({files:[{}]})');assert.equal(run('window.scrollY'),810);
 assert.equal(run('state.form.diagram.name'),'구성도 시험.png');
 assert.ok(elements['#app'].innerHTML.includes('첨부한 시스템 구성도 미리보기'));
 run('state.form.reviewed=true');await submit();assert.equal(run('state.step'),4);
 assert.ok(elements['#app'].innerHTML.includes('담당자 입력시험'));assert.ok(elements['#app'].innerHTML.includes('시스템 구성도 별첨'));
 await run("act('download')");assert.equal(downloads,4);assert.equal(fetches,0);assert.equal(run('state.downloaded'),true);
 assert.ok(elements['#app'].innerHTML.includes('HWPX 초안을 생성했습니다'));
 run('state=initial();state.basic={name:"사무기기 구매",amount:"1000",description:"컴퓨터 구매"};state.answers={scope:"yes",kinds:["office_hw"],confirmed:true};state.step=1');await submit();assert.equal(run('state.result.status'),'excluded');assert.ok(!elements['#app'].innerHTML.includes('요청서 작성하기'));
 await run("act('switch-work','sw')");
 await run("act('preview-review')");
 run('swState=GwangjinSW.initial();swState.basic={name:"단순 장비 구매",description:"SW 과업 없는 장비 도입",amount:""};swState.answers={phase:"before",scope:"yes",kinds:["hardware"],confirmed:true};swState.step=1');
 await submit();assert.equal(run('swState.result.status'),'excluded');
 assert.ok(!elements['#app'].innerHTML.includes('준비 서류 및 양식 다운로드'));
 // 요약은 검토 진행 중에도 열 수 있고 원본 양식을 받을 수 있어야 한다.
 assert.ok(elements['#page-header'].innerHTML.includes('data-action="preview-summary"'));
 assert.ok(elements['#app'].innerHTML.includes('aria-label="대상 검토"'));
 await run("swAction('back')");assert.equal(run('swState.step'),1);
 const previousDownloads=downloads;await run("swAction('download-form','request')");
 assert.equal(downloads,previousDownloads+1);assert.equal(run('swState.step'),1);
 for(const work of ['budget','sw','consult']){
  run('state.step=0;swState.step=0;consultState.step=0');await run("act('switch-work','"+work+"')");
  assert.equal(elements['#main'].attributes['data-preview-view'],'summary');
  assert.ok(!elements['#app'].innerHTML.includes('<form'));
  await run("act('preview-review')");
  assert.ok(elements['#app'].innerHTML.includes('aria-label="대상 검토"'));
 }
 // 난수 구간별로 세 탭의 예시 3종을 모두 선택하여 후속 판별·작성도 확인한다.
 for(const work of ['budget','sw','consult']){
  await run("act('switch-work','"+work+"')");
  const overviewFacts=elements['#app'].innerHTML.match(/<dl class="intro-facts">[\s\S]*?<\/dl>/)[0];
  await run("act('preview-review')");
  assert.ok(elements['#app'].innerHTML.includes('>샘플(예시) 자료 입력</button>'));
  assert.ok(!elements['#app'].innerHTML.includes('가명 예제로 체험'));
  const facts=overviewFacts;
  assert.deepEqual([...facts.matchAll(/<dt>(.*?)<\/dt>/g)].map(m=>m[1]),['검토시기','검토대상','제출서류']);
  const sampleNames=new Set();
  for(const random of [0,0.5,0.999999]){
   run('Math.random=()=>'+random+';window.scrollX=8;window.scrollY=640');
   await run(work==='budget'?"act('sample')":work==='sw'?"swAction('sample')":"consultAction('sample')");
   const key={budget:'state',sw:'swState',consult:'consultState'}[work];
   sampleNames.add(run(key+'.basic.name'));
   assert.equal(run(key+'.step'),0);assert.equal(run(key+'.answers.confirmed'),false);
   assert.equal(run('window.scrollX'),8);assert.equal(run('window.scrollY'),640);
   run(key+'.answers.confirmed=true');
   if(work==='budget'){
    assert.equal(run('GwangjinOffline.assess(state).status'),'target');
    run('state.form.reviewed=true;GwangjinOffline.validate(state)');
    assert.equal(run('state.form.budgets.reduce((sum,r)=>sum+Number(r.district),0)'),run('Number(state.basic.amount)'));
   }else assert.equal(run((work==='sw'?'GwangjinSW.assess(swState)':'GwangjinConsult.assess(consultState)')+'.status'),'target');
  }
  assert.equal(sampleNames.size,3);
  const key={budget:'state',sw:'swState',consult:'consultState'}[work],snapshot=run('JSON.stringify('+key+')');
  ctx.confirm=()=>false;
  await run(work==='budget'?"act('sample')":work==='sw'?"swAction('sample')":"consultAction('sample')");
  assert.equal(run('JSON.stringify('+key+')'),snapshot);ctx.confirm=()=>true;
 }
 console.log('Standalone HTML UI: missing confirmation, target, excluded, request validation and HWPX download passed; original form byte-for-byte verified; network calls: 0.');
})().catch(e=>{console.error(e);process.exitCode=1;});

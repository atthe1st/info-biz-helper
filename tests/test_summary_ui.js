/* 실제 배포 HTML의 스크립트로 네트워크 없는 화면 흐름을 검증한다.
   DOM 대역을 사용하므로 실제 브라우저의 레이아웃 검증은 별도이다. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'docs/index.html'),'utf8');
assert.ok(!/<script\s+src=/.test(html));assert.ok(!/<link\s+rel="stylesheet"/.test(html));
let downloads=0,fetches=0;const savedBlobs=[],savedNames=[];
const events={},appEvents={};
const element=(id)=>({id,innerHTML:'',attributes:{},setAttribute(k,v){this.attributes[k]=v;},focus(){},addEventListener(type,fn){(id==='app'?appEvents:events)[id+':'+type]=fn;},classList:{toggle(){}}});
const elements=Object.fromEntries(['app','steps','main','reset','tab-budget','tab-sw','tab-consult','sidebar-title','sidebar-sub','current-work-label','budget-side-note','page-header','progress-hint'].map(id=>['#'+id,element(id)]));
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
 for(const work of ['budget','sw','consult']){
  await run("act('switch-work','"+work+"')");
  assert.equal(elements['#main'].attributes['data-preview-view'],'summary');
  assert.ok(elements['#page-header'].innerHTML.includes('<h1>사업 추진 안내</h1>'));
  assert.ok(!elements['#page-header'].innerHTML.includes('정보화사업 추진에 필요한 안내와 대상 검토를 한곳에서'));
  assert.ok(!elements['#app'].innerHTML.includes('<form'));
  const wizardKey={budget:'state',sw:'swState',consult:'consultState'}[work],wizardBeforeFiles=run('JSON.stringify('+wizardKey+')');
  await run("act('preview-files')");
  assert.equal(elements['#main'].attributes['data-preview-view'],'files');
  assert.ok(elements['#page-header'].innerHTML.includes('<h1>제출서류 준비</h1>'));
  assert.ok(elements['#page-header'].innerHTML.includes('제출서류 검수(추가중)'));
  assert.ok(elements['#app'].innerHTML.includes('data-review-file-input="true"'));
  assert.ok(elements['#app'].innerHTML.includes('준비할 제출서류'));
  const reviewDocs=elements['#app'].innerHTML.match(/class="review-required-list">([\s\S]*?)<\/div><\/section>/)[1];
  const docLabels=work==='budget'?['예산타당성 검토요청서','사업계획서 또는 사업설명서','세부산출내역']:work==='sw'?['과업내용 확정 심의요청서','제안요청서 또는 과업지시서','예산산출내역서','SW사업 영향평가 결과서','기타 심의에 필요한 자료']:['사업계획서','제안요청서(과업지시서)','사전협의신청서','자체검토결과서','적정사업기간 종합산정서','클라우드이용 검토서'];
  assert.equal((reviewDocs.match(/<li>/g)||[]).length,docLabels.length);
  let previousDoc=-1;for(const label of docLabels){const found=reviewDocs.indexOf(label);assert.ok(found>previousDoc);previousDoc=found;}
  assert.ok(reviewDocs.includes('다운로드'));
  const visibleSelection=()=>elements['#app'].innerHTML.match(/id="review-selection-status"[^>]*>([\s\S]*?)<\/span>/)[1];
  assert.equal(visibleSelection(),'선택한 파일 없음');

  assert.ok(elements['#app'].innerHTML.includes('서버나 외부 AI로 전송되지'));
  const file=name=>({name,size:2048,lastModified:1,arrayBuffer(){throw Error('File contents must not be read.');},text(){throw Error('File contents must not be read.');}});
  const selectedFile=file(work+'-검토요청서.hwpx');
  run('window.scrollY=480');
  appEvents['app:change']({target:{dataset:{reviewFileInput:'true'},files:[selectedFile,file('<예시>.PDF'),file('구형양식.hwp'),{name:'빈파일.pdf',size:0}]}});
  assert.equal(run('window.scrollY'),480);
  assert.equal(visibleSelection(),'2개 선택됨');
  assert.ok(!elements['#app'].innerHTML.includes('선택한 파일 없음'));
  assert.equal((elements['#app'].innerHTML.match(/class="review-file-item"/g)||[]).length,2);
  assert.ok(elements['#app'].innerHTML.includes('&lt;예시&gt;.PDF'));
  assert.ok(!elements['#app'].innerHTML.includes('<예시>.PDF'));
  assert.ok(elements['#app'].innerHTML.includes('HWPX 또는 PDF 파일을 선택'));
  assert.ok(elements['#app'].innerHTML.includes('비어 있거나 확인할 수 없는 파일'));
  appEvents['app:change']({target:{dataset:{reviewFileInput:'true'},files:[selectedFile]}});
  assert.equal((elements['#app'].innerHTML.match(/class="review-file-item"/g)||[]).length,2);
  await run("act('preview-summary')");await run("act('preview-files')");
  assert.equal((elements['#app'].innerHTML.match(/class="review-file-item"/g)||[]).length,2);
  assert.equal(run('JSON.stringify('+wizardKey+')'),wizardBeforeFiles);
  const removeId=elements['#app'].innerHTML.match(/data-action="review-remove-file" data-index="(\d+)"/)[1];
  await run("act('review-remove-file',"+removeId+")");
  assert.equal((elements['#app'].innerHTML.match(/class="review-file-item"/g)||[]).length,1);
  assert.ok(visibleSelection().startsWith('1개 선택됨 · '));
  await run("act('review-clear-files')");assert.ok(elements['#app'].innerHTML.includes('아직 선택한 파일이 없습니다.'));
  assert.equal(visibleSelection(),'선택한 파일 없음');
  await run("act('preview-summary')");

  assert.ok(elements['#app'].innerHTML.includes('우리 사업도 검토 대상일까요?'));
  // 본문 항목과 다운로드가 요약 화면에 그대로 있어야 한다.
  for(const label of ['검토시기','검토대상','제출서류'])assert.ok(elements['#app'].innerHTML.includes('<dt>'+label+'</dt>'));
  const referenceMenus=[...elements['#app'].innerHTML.matchAll(/<summary>(.*?)<\/summary>/g)].map(m=>m[1]);
  assert.deepEqual(referenceMenus,work==='sw'?['검토 기준과 참고자료','계약 후 과업내용 변경 안내']:['검토 기준과 참고자료']);
  const referenceBlocks=[...elements['#app'].innerHTML.matchAll(/<details\b[\s\S]*?<\/details>/g)].map(m=>m[0]);
  const expectedContent=work==='sw'?['소프트웨어 진흥법 제50조','변경 사유, 범위, 계약금액·기간']:work==='consult'?['전자정부 성과관리 지침 원문 보기']:['일반 사무자동화용 기기의 구매'];
  expectedContent.forEach((text,i)=>assert.ok(referenceBlocks[i].includes(text),'해당 메뉴에 맞는 안내 내용이어야 합니다.'));
  if(work==='consult'){assert.ok(referenceBlocks[0].includes('서비스 중복'));assert.ok(!elements['#app'].innerHTML.includes('서류 준비 안내'));}
  for(const block of referenceBlocks){
   assert.ok(!block.includes('붙임3_참고자료'));
   assert.ok(!block.includes('유지관리사업 통합과업심의 자료준비 안내'));
   assert.ok(!block.includes('제공된 공공소프트웨어사업 과업심의 가이드'));
   assert.ok(!block.includes('제공 가이드 본문'));
  }
  const summaryBeforeClick=elements['#app'].innerHTML;
  events.click({target:{closest(selector){return selector.split(',').includes('[data-work]')?{dataset:{work}}:null;}}});
  assert.equal(elements['#app'].innerHTML,summaryBeforeClick,'펼침 메뉴 클릭으로 화면이 재생성되면 안 됩니다.');
  if(work==='budget'||work==='consult'){
   assert.ok(elements['#app'].innerHTML.includes('※ 일부 제외사업은 하단 참고'));
   assert.ok(elements['#app'].innerHTML.includes('class="excluded-businesses"'));
   const detailsId=work==='consult'?'consult-law':'budget-exclusions',titleId=work==='consult'?'consult-exclusions-title':'budget-exclusions-title';
   const detail=element(detailsId),title=element(titleId);
   let scrolled=false;title.scrollIntoView=()=>{scrolled=true;};
   elements['#'+detailsId]=detail;elements['#'+titleId]=title;
   const beforeJump=elements['#app'].innerHTML;await run("act('show-exclusions')");
   assert.equal(detail.open,true);assert.equal(scrolled,true);
   assert.equal(elements['#app'].innerHTML,beforeJump);
   assert.equal(elements['#main'].attributes['data-preview-view'],'summary');
  assert.ok(elements['#page-header'].innerHTML.includes('<h1>사업 추진 안내</h1>'));
  assert.ok(!elements['#page-header'].innerHTML.includes('정보화사업 추진에 필요한 안내와 대상 검토를 한곳에서'));
   delete elements['#'+detailsId];delete elements['#'+titleId];
   if(work==='consult')for(const text of ['1억원 미만인 계속사업','SW 개발비가 2억원 미만','해당 연도에 신규로 정보화를 추진하는 사업','노후장비 교체'])assert.ok(elements['#app'].innerHTML.includes(text));
  }
  const count=downloads;
  await run(work==='budget'?"act('download-template')":work==='sw'?"swAction('download-form','request')":"act('consult-download','request')");
  assert.equal(downloads,count+1);
  await run("act('preview-review')");
  assert.equal(elements['#main'].attributes['data-preview-view'],'review');
  assert.ok(elements['#page-header'].innerHTML.includes('<h1>검토 대상 확인</h1>'));
  const progressMarkup=elements['#steps'].innerHTML;
  assert.ok(!progressMarkup.includes('<button'));
  assert.ok(!progressMarkup.includes('data-step='));
  assert.ok(!progressMarkup.includes('data-sw-action='));
  assert.equal((progressMarkup.match(/<li /g)||[]).length,work==='budget'?5:3);
  assert.equal((progressMarkup.match(/aria-current="step"/g)||[]).length,1);
  assert.ok(elements['#progress-hint'].textContent.includes(work==='sw'?'과업 확인하기':'대상 확인하기'));

  const beforeNeutralClick=elements['#app'].innerHTML;
  events.click({target:{closest(selector){return selector.split(',').includes('[data-work]')?{dataset:{work}}:null;}}});
  assert.equal(elements['#app'].innerHTML,beforeNeutralClick,'본문 클릭이 업무 탭 전환으로 처리되면 안 됩니다.');

  assert.ok(elements['#app'].innerHTML.includes('<form'));
  run('window.scrollY=640');
  await run(work==='budget'?"act('sample')":work==='sw'?"swAction('sample')":"consultAction('sample')");
  assert.equal(run('window.scrollY'),640);
  const key={budget:'state',sw:'swState',consult:'consultState'}[work];
  const name=run(key+'.basic.name');
  await run("act('preview-summary')");assert.ok(!elements['#app'].innerHTML.includes('<form'));
  assert.equal(run(key+'.basic.name'),name);
  await run("act('preview-review')");assert.equal(run(key+'.basic.name'),name);
  await submit();assert.equal(run(key+'.step'),1);
  assert.ok(elements['#steps'].innerHTML.includes('progress-step done'));
  assert.ok(elements['#steps'].innerHTML.includes('aria-current="step"'));


  await submit();assert.equal(run(key+'.step'),1);
  run(key+'.answers.confirmed=true');await submit();assert.equal(run(key+'.step'),2);
  assert.equal(run(key+'.result.status'),'target');
  assert.ok(elements['#app'].innerHTML.includes('준비 서류 및 양식 다운로드'));
  const prepared=elements['#app'].innerHTML.match(/<ol class="preparation-files">([\s\S]*?)<\/ol>/)[1];
  const expectedFiles=work==='budget'?['예산타당성 검토요청서','사업계획서 또는 사업설명서','세부산출내역']:work==='sw'?['과업내용(확정·변경) 심의요청서','제안요청서 또는 과업지시서','예산산출내역서','소프트웨어사업 영향평가 결과서','기타 심의에 필요한 자료']:['사업계획서','제안요청서 또는 과업지시서','사전협의신청서','자체검토결과서','적정사업기간 종합산정서','클라우드이용 검토서'];
  assert.equal((prepared.match(/<li>/g)||[]).length,expectedFiles.length);
  let position=-1;for(const label of expectedFiles){const found=prepared.indexOf('<strong>'+label+'</strong>');assert.ok(found>position);position=found;}

  if(work==='budget'){await run("act('write')");assert.equal(run('state.step'),3);assert.ok(elements['#app'].innerHTML.includes('request-paper'));}
  const snapshot=run('JSON.stringify('+key+')');
  await run("act('preview-summary')");await run("act('preview-review')");
  assert.equal(run('JSON.stringify('+key+')'),snapshot);
 }
 await run("act('switch-work','budget')");await run("act('preview-files')");
 appEvents['app:change']({target:{dataset:{reviewFileInput:'true'},files:[{name:'예산전용.hwpx',size:1024}]}});
 await run("act('switch-work','sw')");await run("act('preview-files')");
 assert.ok(!elements['#app'].innerHTML.includes('예산전용.hwpx'));
 appEvents['app:change']({target:{dataset:{reviewFileInput:'true'},files:[{name:'과업전용.pdf',size:1024}]}});
 await run("act('switch-work','budget')");await run("act('preview-files')");
 assert.ok(elements['#app'].innerHTML.includes('예산전용.hwpx'));
 assert.ok(!elements['#app'].innerHTML.includes('과업전용.pdf'));
 assert.equal(fetches,0);
 console.log('Summary-first UI: all 3 summary defaults, downloads, review entry, scroll preservation, retained inputs, required confirmation and classification passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
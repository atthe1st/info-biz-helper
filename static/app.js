'use strict';
const $ = (s) => document.querySelector(s);
const esc = (v='') => String(v).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nextYear = new Date().getFullYear()+1;
const stages = ['사업 정보','대상 확인','판별 결과','요청서 작성','확인·다운로드'];
const workLabels={budget:'예산타당성 검토',sw:'SW사업 과업심의',consult:'정보화사업 사전협의'};
const kinds = [
 ['office_hw','일반 사무자동화용 기기 구매','컴퓨터·프린터 등 일반 사무기기 / 제3조제1호'],
 ['office_sw','시판 행정사무용 소프트웨어 구매','별도 개발 없는 행정사무용 제품 구매 / 제3조제2호'],
 ['fees','경상적 경비','통신 사용료·정보이용 수수료 등 / 이 경비만 필요한 경우 제3조제3호'],
 ['similar','위 제외 항목과 유사한 과업','유사한 항목과 이유를 추가 확인 / 제3조제4호'],
 ['isp','정보화전략계획(ISP)','정보화 계획 수립'],
 ['development','소프트웨어 개발·기능 추가','신규 개발 또는 기존 시스템의 기능 추가'],
 ['database','데이터베이스 구축','업무 데이터베이스 구축'],
 ['infrastructure','시스템·정보통신 환경 구축','일반 사무기기 구매와 구분되는 시스템·통신 환경'],
 ['maintenance','정보시스템 유지관리','기 구축 시스템 운영·유지보수'],
 ['other','그 밖의 정보화 과업','구체적인 과업 내용을 추가 입력']
];
const businessTypes=['정보화전략계획(ISP)','정보시스템 신규 구축','기존 정보시스템 보강','기 구축 정보시스템 유지관리','기타 정보화사업'];
const audiences=['직원(내부)','구민(외부)','직원+구민(내·외부)'];
const subtypes=['H/W장비 도입','S/W 개발','묶음(S/W) 구매'];
const blankBudget=()=>({unit:'',detail:'',past2:'',past1:'',national:'0',city:'0',district:'',remark:''});
const initial=()=>({step:0,basic:{name:'',amount:'',description:''},answers:{scope:'',kinds:[],similar_basis:'',similar_reason:'',other_detail:'',mixed_confirm:'',confirmed:false},form:{department:'',team:'',officer:'',phone:'',diagram:null,purpose:'',cost_basis:'',contract:'',effect:'',business_type:'',audience:'',subtypes:[],start_date:'',end_date:'',tasks:'',workflow:'',improvement:'',notes:'',year:String(nextYear),budgets:[blankBudget()],reviewed:false},result:null,errors:{},downloaded:false,diagramLoading:false,diagramError:''});
let state=initial(), token='', busy=false, activeWork='budget', swState=globalThis.GwangjinSW.initial(), consultationError='', consultState=globalThis.GwangjinConsult.initial();
const isMixed=()=>state.answers.kinds.some(k=>['office_hw','office_sw','fees','similar'].includes(k))&&state.answers.kinds.some(k=>!['office_hw','office_sw','fees','similar'].includes(k));
const formatMoney=v=>v===''||v===null?'—':new Intl.NumberFormat('ko-KR',{maximumFractionDigits:3}).format(Number(v));
// 천원 소수 셋째 자리까지를 정수 원으로 환산해 합계의 부동소수점 오차를 방지한다.
function won(v){const m=/^(\d{1,12})(?:\.(\d{1,3}))?$/.exec(String(v));return m?Number(m[1])*1000+Number((m[2]||'').padEnd(3,'0')):null;}
function total(){return state.form.budgets.reduce((sum,r)=>sum+['national','city','district'].reduce((s,k)=>s+(won(r[k])||0),0),0);}
function err(key){return state.errors[key]?`<p class="error" id="error-${esc(key)}">${esc(state.errors[key])}</p>`:'';}
function attrs(key){return state.errors[key]?`aria-invalid="true" aria-describedby="error-${esc(key)}"`:'';}
function field(section,key,label,{type='text',optional=false,hint='',value=null,options=null,max=5000}={}){
 const val=value===null?state[section][key]:value; const id=key;
 const common=`id="${esc(id)}" name="${esc(key)}" data-section="${section}" data-key="${esc(key)}" ${attrs(key)}`;
 let control;
 if(options)control=`<select ${common}><option value="">선택해 주세요</option>${options.map(x=>`<option ${val===x?'selected':''}>${esc(x)}</option>`).join('')}</select>`;
 else if(type==='textarea')control=`<textarea ${common} maxlength="${max}" rows="4">${esc(val)}</textarea>`;
 else control=`<input ${common} type="${type}" value="${esc(val)}" ${type==='text'?`maxlength="${max}"`:''} ${key==='amount'?'inputmode="decimal" placeholder="예: 50000"':''}>`;
 return `<div class="field"><label class="label" for="${id}">${esc(label)}<span class="${optional?'optional':'required'}">${optional?'선택':'필수'}</span></label>${control}${hint?`<p class="hint">${esc(hint)}</p>`:''}${err(key)}</div>`;
}
function errors(){const values=[...new Set(Object.values(state.errors))];return values.length?`<div class="notice error-box" role="alert" tabindex="-1" id="errors"><strong>입력 내용을 확인해 주세요.</strong><ul>${values.map(v=>`<li>${esc(v)}</li>`).join('')}</ul></div>`:'';}
function heading(eyebrow,title,lead){return `<p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p class="lead">${lead}</p>`;}
function actions(next,back=true){return `<div class="actions">${back?'<button type="button" class="button" data-action="back">이전</button>':'<span class="step-caption">입력 정보는 저장되지 않습니다.</span>'}<div class="actions-right"><button type="submit" class="button primary" ${busy?'disabled':''}>${busy?'처리 중…':next}</button></div></div>`;}
function law(){return `<details><summary>적용 기준: 규칙 제3조 확인</summary><p>이 규칙은 구 본청과 소속기관에서 시행하는 모든 정보화사업에 적용한다. 다만, 다음 각 호의 어느 하나에 해당하는 사업은 제외한다.</p><ol><li>컴퓨터, 프린터 등 일반 사무자동화용 기기의 구매</li><li>시중에서 판매되는 행정사무용 소프트웨어의 구매</li><li>정보통신 사용료 및 정보이용 수수료 등 경상적 경비만 필요한 사업</li><li>그 밖에 제1호부터 제3호까지의 사업과 유사한 정보화사업의 추진</li></ol><p class="version">서울특별시 광진구 정보화사업 추진 절차에 관한 규칙 제3조<br>제677호 · 시행일 2024. 7. 22.<br>법령의 개정 여부는 자동 갱신하지 않습니다.</p></details>`;}
function budgetReference(){return law().replace('<details>','<details id="budget-exclusions">').replace('<summary>적용 기준: 규칙 제3조 확인</summary>','<summary>검토 기준과 참고자료</summary>').replace('<ol>','<p>사업명이나 예산액만으로 판단하지 않고 실제로 포함되는 과업을 확인합니다. 아래 제외 과업과 개발·구축 등의 과업이 섞여 있으면 모두 선택해 주세요.</p><h3 class="excluded-title" id="budget-exclusions-title" tabindex="-1">제외 대상 사업</h3><ol class="excluded-businesses">').replace('<p class="version">','<p>유사한 사업을 선택한 경우에는 비교할 항목과 구체적인 이유를 추가로 확인합니다.</p><p class="version">');}

function budgetIntroduction(){return `<section class="budget-intro" aria-labelledby="budget-intro-title"><div class="intro-heading"><span class="pill">요약 설명</span><h1 id="budget-intro-title">1. 예산타당성 검토</h1></div><dl class="intro-facts"><div><dt>검토시기</dt><dd><strong>예산 편성 전 (8~9월경)</strong></dd></div><div><dt>검토대상</dt><dd><strong>예산이 수반되는 모든 정보화사업</strong><div class="exclusion-shortcut"><span>※ 일부 제외사업은 하단 참고</span><button type="button" class="button small" data-action="show-exclusions" aria-controls="budget-exclusions" aria-label="하단 제외 대상 사업 바로가기">바로가기</button></div></dd></div><div><dt>제출서류</dt><dd><ol><li>예산타당성 검토요청서 <button type="button" class="button primary small summary-download" data-action="download-template" aria-label="예산타당성 검토요청서 양식 다운로드">다운로드</button></li><li>사업계획서 또는 사업설명서 <span class="intro-separate">별도 준비</span></li><li>세부산출내역 <span class="intro-detail">(SW사업 대가 산정 가이드 등 적용)</span> <a class="button primary small summary-download" href="https://www.sw.or.kr/" target="_blank" rel="noopener noreferrer" aria-label="SW사업 대가 산정 가이드 관련 링크 (새 창)">관련 링크</a></li></ol></dd></div></dl></section>`+budgetReference();}
function swScreen(){return globalThis.GwangjinSW.render(swState,{esc,heading});}
function basicScreen(){return budgetIntroduction()+'<div class="basic-section-heading"><h2>사업 정보를 입력해 주세요</h2><p>사업의 실제 과업을 확인해 검토 대상을 안내하고, 대상 사업의 요청서 초안을 작성합니다.</p></div>'+
 `<form id="wizard" novalidate>${errors()}<section class="card"><div class="card-head"><div><h2>사업 기본 정보</h2><p>사업명과 금액만으로 판단하지 않고, 다음 단계에서 과업을 확인합니다.</p></div><button type="button" class="sample-link" data-action="sample">샘플(예시) 자료 입력</button></div>${field('basic','name','정보화사업명',{max:150,hint:'추진하려는 사업의 이름을 입력해 주세요.'})}${field('basic','amount','총사업비 (천원)',{hint:'부가세를 포함한 금액을 입력해 주세요. 50,000천원 = 5천만원 / 0.001천원 = 1원'})}${field('basic','description','사업 내용',{type:'textarea',hint:'무엇을 구매·개발·구축·유지관리하는지 구체적으로 적어 주세요.'})}</section><div class="notice mint"><strong>작성 전 확인</strong><p>로그인과 임시 저장이 없습니다. 새로고침하거나 창을 닫으면 작성 내용이 사라집니다. 시범 사용에는 가명·예시 자료를 사용해 주세요.</p></div>${actions('대상 확인하기',false)}</form>`;}
function radio(key,value,title,detail=''){return `<label class="choice"><input type="radio" name="${key}" data-section="answers" data-key="${key}" value="${esc(value)}" ${state.answers[key]===value?'checked':''}><span><strong>${title}</strong>${detail?`<small>${detail}</small>`:''}</span></label>`;}
function questionScreen(){const a=state.answers;return heading('대상 확인','어떤 과업이 포함되나요?','사업 전체에 포함된 과업을 선택해 주세요. 금액 기준은 적용하지 않습니다.')+
 `<form id="wizard" novalidate>${errors()}<section class="card"><fieldset><legend>사업 시행기관</legend>${radio('scope','yes','광진구 본청 또는 소속기관에서 시행합니다.')}${radio('scope','no','광진구 본청·소속기관이 시행하는 사업이 아닙니다.')}${err('scope')}</fieldset>${a.scope==='yes'?`<hr class="divider"><fieldset><legend>실제로 포함되는 과업 <span class="required">모두 선택</span></legend><p class="hint">제외 항목과 개발·구축 등이 섞여 있으면 함께 선택해 주세요. 소프트웨어라는 이유만으로 시판 행정사무용 제품으로 분류하지 않습니다.</p><div class="choices-grid">${kinds.map(([key,title,detail])=>`<label class="choice"><input type="checkbox" name="kinds" data-array="kinds" value="${key}" ${a.kinds.includes(key)?'checked':''}><span><strong>${title}</strong><small>${detail}</small></span></label>`).join('')}</div>${err('kinds')}</fieldset>${a.kinds.includes('similar')?`<div class="notice warning"><strong>제3조제4호 추가 확인</strong><p>‘유사한 사업’의 해당 여부를 이 프로그램이 임의로 추정하지 않습니다. 비교할 항목과 구체적인 이유를 입력해 주세요.</p></div><fieldset><legend>어느 항목과 유사한가요?</legend>${radio('similar_basis','1','제1호: 일반 사무자동화용 기기 구매')}${radio('similar_basis','2','제2호: 시판 행정사무용 소프트웨어 구매')}${radio('similar_basis','3','제3호: 경상적 경비만 필요한 사업')}${err('similar_basis')}</fieldset>${field('answers','similar_reason','유사하다고 판단한 이유',{type:'textarea',max:1000})}`:''}${a.kinds.includes('other')?field('answers','other_detail','그 밖의 정보화 과업 내용',{type:'textarea',max:1000}):''}${isMixed()?`<div class="notice warning"><strong>복합 사업 추가 확인</strong><p>제외 항목과 다른 정보화 과업을 함께 선택했습니다. 단순 구매·경상경비 외의 개발·구축·유지관리 등이 실제 계약 과업에 포함되어 있나요?</p><label class="checkline"><input type="checkbox" id="mixed_confirm" data-section="answers" data-key="mixed_confirm" ${a.mixed_confirm==='yes'?'checked':''}><span>네, 제외 항목 외의 정보화 과업이 실제로 포함됩니다.</span></label>${err('mixed_confirm')}<p class="hint">포함되지 않으면 위의 과업 선택을 수정해 주세요. 복합 사업은 선택한 전체 사업 범위로 안내합니다.</p></div>`:''}<hr class="divider"><label class="checkline confirmation-card"><input type="checkbox" id="confirmed" data-section="answers" data-key="confirmed" ${a.confirmed?'checked':''}><span><strong class="confirmation-title">판별 전 필수 확인</strong>사업 전체에 포함되는 과업을 빠짐없이 선택했으며, 입력한 내용을 기준으로 안내받겠습니다.<small class="confirmation-help">체크박스 또는 이 영역을 눌러 확인해 주세요.</small></span></label>${err('confirmed')}`:''}</section>${law()}${actions('판별 결과 확인')}</form>`;}
function budgetPreparation(){return `<section class="card" aria-labelledby="prepared-documents-title"><h2 id="prepared-documents-title">준비 서류 및 양식 다운로드</h2><p>아래 순서로 준비할 서류를 확인해 주세요.</p><ol class="preparation-files"><li><div class="preparation-file"><div><strong>예산타당성 검토요청서</strong><p class="hint">‘요청서 작성하기’에서 HWPX 초안을 작성하거나 원본 양식을 내려받아 작성합니다.</p></div><button type="button" class="button primary" data-action="download-template">검토요청서 다운로드 (.hwpx)</button></div></li><li><div class="preparation-file"><div><strong>사업계획서 또는 사업설명서</strong> <span class="intro-separate">별도 준비</span></div></div></li><li><div class="preparation-file"><div><strong>세부산출내역</strong> <span class="intro-separate">별도 준비</span><p class="hint">SW사업 대가 산정 가이드 등을 참고해 작성합니다.</p></div><a class="button small" href="https://www.sw.or.kr/" target="_blank" rel="noopener noreferrer">관련 링크</a></div></li></ol></section>`;}
function resultScreen(){const r=state.result;return heading('판별 결과','검토 결과를 확인해 주세요','선택한 답변과 제3조의 제외 기준을 대조한 결과입니다.')+
 `<section class="card"><div class="result-top"><div class="result-icon ${r.status==='excluded'?'excluded':''}" aria-hidden="true">${r.status==='target'?'✓':'−'}</div><div><p class="result-title">${r.status==='target'?'예산타당성 검토 대상입니다.':'이 도구의 검토 대상에서 제외됩니다.'}</p><p>입력한 답변을 기준으로 한 안내</p></div></div><div class="notice ${r.status==='target'?'mint':''}">${esc(r.reason)}</div><h3>판단 근거</h3><ul class="basis">${r.basis.map(b=>`<li>${esc(b)}</li>`).join('')}</ul><hr class="divider"><dl class="summary"><dt>사업명</dt><dd>${esc(state.basic.name)}</dd><dt>총사업비</dt><dd>${formatMoney(state.basic.amount)}천원</dd><dt>사업 내용</dt><dd>${esc(state.basic.description)}</dd><dt>선택한 과업</dt><dd>${r.tasks.map(esc).join('\n')||'광진구 본청·소속기관 외 사업'}</dd>${r.similar_reason?`<dt>유사 항목·이유</dt><dd>제3조제${esc(state.answers.similar_basis)}호와 유사\n${esc(r.similar_reason)}</dd>`:''}${state.answers.kinds.includes('other')?`<dt>그 밖의 과업</dt><dd>${esc(state.answers.other_detail)}</dd>`:''}${r.mixed?'<dt>복합 과업 확인</dt><dd>제외 항목 외의 정보화 과업이 실제 포함됨</dd>':''}<dt>기준 버전</dt><dd>${esc(r.version)}</dd></dl></section>${r.status==='target'?budgetPreparation():''}${r.status==='target'?'<div class="notice"><strong>다음 단계: 검토요청서 작성</strong><p>사업개요·추진내용·예산편성 내역을 입력하면 기존 양식에 채운 HWPX 초안을 받을 수 있습니다. 예산 적정성 심사나 공식 승인 결과를 제공하는 기능은 아닙니다.</p></div>':'<div class="notice"><strong>요청서 작성은 대상 사업에만 제공됩니다.</strong><p>사업 내용이 다르거나 과업을 빠뜨렸다면 답변을 수정해 다시 확인해 주세요.</p></div>'}${law()}<div class="actions"><button class="button" data-action="edit-answers">답변 수정</button>${r.status==='target'?'<button class="button primary" data-action="write">요청서 작성하기</button>':'<button class="button primary" data-action="reset">새 사업 확인하기</button>'}</div>`;}
function budgetField(row,i,key,label,{optional=false,multiline=false}={}){const id=`budget_${i}_${key}`;return `<div class="field"><label class="label" for="${id}">${esc(label)}<span class="${optional?'optional':'required'}">${optional?'선택':'필수'}</span></label>${multiline?`<textarea id="${id}" data-row="${i}" data-budget-key="${key}" maxlength="1500" rows="3" ${attrs(id)}>${esc(row[key])}</textarea>`:`<input type="text" id="${id}" data-row="${i}" data-budget-key="${key}" value="${esc(row[key])}" ${['past2','past1','national','city','district'].includes(key)?'inputmode="decimal"':'maxlength="1500"'} ${attrs(id)}>`}${err(id)}</div>`;}
function budgetRows(){return globalThis.renderRequestBudgetRows({state,budgetField});}
function formScreen(){return globalThis.renderRequestForm({state,esc,field,err,errors,heading,actions,budgetRows,formatMoney,businessTypes,audiences,subtypes});}
function downloadOriginalTemplate(){
 const original=globalThis.GWANGJIN_ORIGINAL_FORM;
 if(!original?.base64)throw Error('원본 양식 파일을 불러오지 못했습니다. 최신 HTML 파일을 다시 열어 주세요.');
 const bytes=Uint8Array.from(atob(original.base64),c=>c.charCodeAt(0));
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/hwp+zip'}));
 const a=document.createElement('a');a.href=url;a.download=original.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function downloadSWTemplate(key){
 if(activeWork!=='sw')throw Error('과업심의 탭의 요약 설명에서 양식을 내려받아 주세요.');
 if(!['request','impact'].includes(key))throw Error('지원하지 않는 양식입니다.');
 const file=globalThis.GWANGJIN_SW_FORMS?.[key];
 if(!file?.base64)throw Error('양식을 불러오지 못했습니다. 최신 HTML 파일을 다시 열어 주세요.');
 const bytes=Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0));
 const url=URL.createObjectURL(new Blob([bytes],{type:file.mime}));
 const a=document.createElement('a');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function downloadConsultationTemplate(key){
 if(activeWork!=='consult'||!['request','self_review','duration','cloud'].includes(key))throw Error('사전협의 요약 설명에서 양식을 선택해 주세요.');
 const file=globalThis.GWANGJIN_CONSULT_FORMS?.[key];if(!file?.base64)throw Error('양식을 불러오지 못했습니다. 최신 HTML 파일을 다시 열어 주세요.');
 const bytes=Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:file.mime}));
 const a=document.createElement('a');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function summaryPair(label,value){return `<dt>${esc(label)}</dt><dd>${esc(value||'미입력')}</dd>`;}
function reviewScreen(){const f=state.form;return heading('확인·다운로드','HWPX 초안을 내려받으세요','아래 내용을 확인한 뒤 다운로드해 주세요. 담당자 정보와 구성도 첨부 상태도 함께 확인해 주세요.')+
 `${errors()}${state.downloaded?'<div class="success" role="status"><strong>HWPX 초안을 생성했습니다.</strong><p>브라우저의 다운로드 목록에서 확인해 주세요. 한글에서 문서를 열어 내용과 표를 확인한 뒤 사용하세요.</p></div>':''}<section class="card"><div class="card-head"><div><h2>사업개요</h2><p>대상 사업 · 제3조 기준 확인 완료</p></div><button class="button small" data-action="edit-form">내용 수정</button></div><dl class="summary">${summaryPair('부서 / 팀',f.department+' / '+f.team)}${summaryPair('담당자 / 연락처',[f.officer,f.phone].filter(Boolean).join(' / '))}${summaryPair('사업명',state.basic.name)}${summaryPair('총사업비',formatMoney(state.basic.amount)+'천원')}${summaryPair('사업목적',f.purpose)}${summaryPair('산출근거',f.cost_basis)}${summaryPair('계약방법',f.contract)}${summaryPair('사업효과',f.effect)}</dl></section><section class="card"><h2>추진내용</h2><hr class="divider"><dl class="summary">${summaryPair('사업 구분',f.business_type)}${summaryPair('세부 구분',f.subtypes.join(', '))}${summaryPair('사용 대상',f.audience)}${summaryPair('사업기간',f.start_date+' ~ '+f.end_date)}${summaryPair('과업내용',f.tasks)}${summaryPair('현행업무처리절차',f.workflow)}${summaryPair('문제점·개선방향',f.improvement)}${summaryPair('참고사항',f.notes)}</dl></section><section class="card"><h2>예산편성 세부내역</h2><p class="hint">금액 단위: 천원</p><div class="review-table-wrap"><table class="review-table"><thead><tr><th scope="col">단위사업명</th><th scope="col">세부산출내역</th><th scope="col">${Number(f.year)-2}년</th><th scope="col">${Number(f.year)-1}년</th><th scope="col">${esc(f.year)}년</th><th scope="col">비고</th></tr></thead><tbody>${f.budgets.map(r=>`<tr><td>${esc(r.unit)}</td><td>${esc(r.detail)}</td><td class="num">${formatMoney(r.past2)}</td><td class="num">${formatMoney(r.past1)}</td><td class="num">국) ${formatMoney(r.national)}<br>시) ${formatMoney(r.city)}<br>구) ${formatMoney(r.district)}</td><td>${esc(r.remark)}</td></tr>`).join('')}</tbody></table></div><div class="totalbar"><span>${esc(f.year)}년 재원 합계</span><span>${formatMoney(total()/1000)}천원</span></div></section>${f.diagram?`<section class="card"><h2>시스템 구성도 별첨</h2><p>${esc(f.diagram.name)} · HWPX 마지막 페이지에 삽입</p><img class="diagram-review" src="data:image/png;base64,${esc(f.diagram.base64)}" alt="다운로드 문서에 삽입할 구성도"></section>`:''}<div class="notice mint"><strong>초안 다운로드 후 할 일</strong><p>한글에서 열어 문서·표·담당자 정보 확인 → 구성도 별첨 확인 → 그 밖의 첨부자료 준비</p></div><div class="actions"><button class="button" data-action="edit-form">이전</button><div class="actions-right"><button class="button" data-action="reset">새로 시작</button><button class="button primary" data-action="download" ${busy?'disabled':''}>${busy?'문서 생성 중…':'HWPX 초안 다운로드'}</button></div></div>`;}
let previewView='summary';
let reviewFileSequence=0;
const reviewFiles=Object.fromEntries(Object.keys(workLabels).map(work=>[work,{files:[],errors:[],notice:''}]));
function renderDocumentReview(source){
 const selected=reviewFiles[activeWork];
 const documents=source.match(/<dt>제출서류<\/dt><dd>([\s\S]*?)<\/dd>/)?.[1]||'';
 const selectionText=selected.files.length===0?'선택한 파일 없음':selected.files.length===1?'1개 선택됨 · '+selected.files[0].name:selected.files.length+'개 선택됨';
 const size=value=>value<1024*1024?(value/1024).toFixed(1)+' KB':(value/1024/1024).toFixed(1)+' MB';
 return `<section id="preview-panel" class="document-review" aria-label="제출서류 검수"><section class="card"><div class="review-coming"><span class="pill">추가중</span><h2>제출서류 검수</h2></div><p>HWPX·PDF 문서를 선택해 파일 목록을 확인할 수 있습니다.</p><div class="notice review-pending-notice"><strong>LLM 검수 기능은 준비 중입니다.</strong><p>현재 파일은 서버나 외부 AI로 전송되지 않으며, 문서 내용을 분석하거나 검수하지 않습니다.</p></div><section class="review-required-docs" aria-labelledby="review-required-title"><h3 id="review-required-title">준비할 제출서류</h3><div class="review-required-list">${documents}</div></section><div class="document-picker"><span class="label" id="review-files-label">검수할 파일 선택</span><div class="file-picker-control"><input type="file" class="file-picker-input" id="review-files" data-review-file-input="true" accept=".hwpx,.pdf,application/hwp+zip,application/pdf" multiple aria-labelledby="review-files-label" aria-describedby="review-files-help review-selection-status"><label class="button primary file-add-label" for="review-files">${selected.files.length?'파일 추가':'파일 선택'}</label><span class="file-selection-status" id="review-selection-status" role="status">${esc(selectionText)}</span></div><p class="hint" id="review-files-help">HWPX·PDF 파일을 여러 개 선택할 수 있습니다. 개인정보가 없는 예시 문서로 확인해 주세요.</p></div>${selected.errors.length?`<div class="notice error-box" role="alert"><ul>${selected.errors.map(message=>`<li>${esc(message)}</li>`).join('')}</ul></div>`:''}${selected.notice?`<p class="hint" role="status">${esc(selected.notice)}</p>`:''}</section><section class="card"><div class="card-head"><h2>선택한 파일 <span class="selected-file-count">${selected.files.length}개</span></h2>${selected.files.length?'<button type="button" class="button small" data-action="review-clear-files">목록 비우기</button>':''}</div>${selected.files.length?`<ol class="review-file-list">${selected.files.map(file=>`<li class="review-file-item"><div><strong>${esc(file.name)}</strong><p class="hint">${file.format} · ${size(file.size)}</p></div><button type="button" class="button small" data-action="review-remove-file" data-index="${file.id}" aria-label="${esc(file.name)} 목록에서 제거">제거</button></li>`).join('')}</ol>`:'<p class="review-empty">아직 선택한 파일이 없습니다.</p>'}<div class="review-unavailable"><button type="button" class="button primary" disabled>검수 기능 준비 중</button><p class="hint">파일 내용은 읽지 않으며 파일명·형식·크기만 이 화면에서 확인합니다. 새로고침하거나 창을 닫으면 목록이 초기화됩니다.</p></div></section></section>`;
}
function renderFileSelection(){
 const position={left:window.scrollX,top:window.scrollY};render();
 $('#review-files')?.focus({preventScroll:true});window.scrollTo({...position,behavior:'instant'});
}
function selectReviewFiles(input){
 const selected=reviewFiles[activeWork];selected.errors=[];let added=0,duplicates=0;
 for(const file of Array.from(input.files||[])){
  const format=/\.(hwpx|pdf)$/i.exec(file.name||'');
  if(!format){selected.errors.push(file.name+': HWPX 또는 PDF 파일을 선택해 주세요.');continue;}
  if(!Number.isFinite(file.size)||file.size<=0){selected.errors.push(file.name+': 비어 있거나 확인할 수 없는 파일입니다.');continue;}
  if(selected.files.some(item=>item.name===file.name&&item.size===file.size&&item.lastModified===(file.lastModified||0))){duplicates++;continue;}
  selected.files.push({id:++reviewFileSequence,name:file.name,size:file.size,lastModified:file.lastModified||0,format:format[1].toUpperCase()});added++;
 }
 selected.notice=(added?added+'개 파일을 목록에 추가했습니다.':'')+(duplicates?' 이미 선택한 '+duplicates+'개 파일은 중복 추가하지 않았습니다.':'');
 renderFileSelection();
}

function workPage(html,stage){
 const source=activeWork==='budget'?budgetIntroduction():activeWork==='sw'?globalThis.GwangjinSW.render(globalThis.GwangjinSW.initial(),{esc,heading}):globalThis.renderConsultation({esc});
 const match=source.match(/<section class="budget-intro"[\s\S]*?<\/section>/);
 if(!match)return html;
 const overview=match[0].replace(/aria-labelledby="[^"]*"/,'aria-label="업무 요약"').replace(/<div class="intro-heading">[\s\S]*?<\/div>/,'');
 const references=[...source.replace(match[0],'').matchAll(/<details\b[\s\S]*?<\/details>/g)].map(m=>m[0]).join('');
 $('#main').setAttribute('data-preview-view',previewView);
 const viewCopy={summary:['사업 추진 안내','검토 시기·대상과 준비할 제출서류를 확인하세요.'],review:['검토 대상 확인','사업 정보와 실제 과업을 입력해 검토 대상 여부를 확인하세요.'],files:['제출서류 준비','제출서류를 확인하고 HWPX·PDF 파일을 선택하세요.']}[previewView];
 const title='<header class="work-page-heading"><h1>'+viewCopy[0]+'</h1><p>'+viewCopy[1]+'</p></header>';
 const navigation='<nav class="preview-views" aria-label="업무 안내 보기"><button type="button" data-action="preview-summary" aria-pressed="'+(previewView==='summary')+'" aria-controls="preview-panel">요약 설명</button><button type="button" data-action="preview-review" aria-pressed="'+(previewView==='review')+'" aria-controls="preview-panel">대상 검토</button><button type="button" data-action="preview-files" aria-pressed="'+(previewView==='files')+'" aria-controls="preview-panel">제출서류 검수(추가중)</button></nav>';
 $('#page-header').innerHTML=title+navigation;
 if(previewView==='files')return renderDocumentReview(source);
 if(previewView==='summary')return '<div id="preview-panel"><section class="preview-summary" aria-label="요약 설명">'+overview+'</section><section class="preview-start" aria-label="대상 검토 시작"><div><h2>우리 사업도 검토 대상일까요?</h2><p>사업 정보와 과업을 확인해 대상 여부를 안내해 드립니다.</p></div><button type="button" class="button primary" data-action="preview-review">대상 검토</button></section><div class="preview-references">'+references+'</div></div>';
 let rest=stage===0?html.replace(match[0],''):html;
 if(stage===0){
  rest=rest.replace(/<details\b[\s\S]*?<\/details>/g,'').replace(/<div class="basic-section-heading">[\s\S]*?<\/div>/,'');
  rest=rest.replace(/<section class="card"><h2>(먼저 진행 단계|확인할 업무)/,'<section class="card phase-selector"><h2>$1');
  rest=rest.replace(/<h2>사업 기본 정보<\/h2>|<h2>사업 정보를 입력해 주세요<\/h2>/g,'<h3>사업 정보를 입력해 주세요</h3>');
 }
 rest=rest.replace(/<h1>/g,'<h3 class="stage-title">').replace(/<\/h1>/g,'</h3>');
 return '<section id="preview-panel" class="entry-work preview-review" aria-label="대상 검토"><div class="preview-review-caption"><strong>대상 검토</strong><span>입력 내용은 요약 설명을 오가도 유지됩니다.</span></div>'+rest+'</section>';
}

function render(focus=false){
 const budget=activeWork==='budget',sw=activeWork==='sw';
 for(const work of Object.keys(workLabels)){const tab=$('#tab-'+work);if(tab){tab.setAttribute('aria-selected',String(activeWork===work));tab.tabIndex=activeWork===work?0:-1;}}
 $('#main').setAttribute('aria-labelledby','tab-'+activeWork);
 const sub=$('#sidebar-sub');if(sub)sub.textContent='현재 진행 단계';
 const label=$('#current-work-label');if(label)label.textContent=workLabels[activeWork];
 $('#reset').hidden=false;
 const stage=budget?state.step:sw?swState.step:consultState.step;
 const names=budget?stages:sw?globalThis.GwangjinSW.stages:globalThis.GwangjinConsult.stages;
 $('#steps').innerHTML=names.map((name,i)=>`<li class="progress-step ${i===stage?'active':i<stage?'done':''}" ${i===stage?'aria-current="step"':''}><span class="step-num" aria-hidden="true">${i<stage?'✓':i+1}</span><span class="progress-label">${esc(name)}</span></li>`).join('');
 const progressHint=$('#progress-hint');if(progressHint)progressHint.textContent=stage===0?'아래 사업 정보를 입력한 후 “'+(sw?'과업 확인하기':'대상 확인하기')+'” 버튼을 눌러 주세요.':'현재 단계의 내용을 확인한 후 화면 하단의 버튼으로 진행해 주세요.';
 $('#main').setAttribute('data-stage',String(stage));$('#main').setAttribute('data-work',activeWork);
 const page=budget?[basicScreen,questionScreen,resultScreen,formScreen,reviewScreen][state.step]():sw?swScreen():globalThis.GwangjinConsult.render(consultState,{esc,heading,summary:globalThis.renderConsultation,error:consultationError});
 $('#app').innerHTML=workPage(page,stage);
 if(budget)updateTotal();
 if(focus){$('#main').focus();window.scrollTo({top:0,behavior:'instant'});}
 if(budget&&Object.keys(state.errors).length)$('#errors')?.focus();
 if(sw&&Object.keys(swState.errors).length)$('#sw-errors')?.focus();
 if(activeWork==='consult'&&Object.keys(consultState.errors).length)$('#consult-errors')?.focus();
}
function renderSampleInPlace(){
 const position={left:window.scrollX,top:window.scrollY};
 render();
 const button=$({budget:'[data-action="sample"]',sw:'[data-sw-action="sample"]',consult:'[data-consult-action="sample"]'}[activeWork]);
 button?.focus({preventScroll:true});
 window.scrollTo({...position,behavior:'instant'});
}
function updateTotal(){const el=$('#totalbar');if(!el)return;const match=total()===won(state.basic.amount);el.classList.toggle('bad',!match);el.innerHTML=`<span>대상연도 합계 ${formatMoney(total()/1000)}천원</span><span>${match?'총사업비와 일치':'총사업비 '+formatMoney(state.basic.amount)+'천원과 확인 필요'}</span>`;}
function invalidate(){state.result=null;state.downloaded=false;state.form.reviewed=false;}
function saveInput(el){
 if(el.dataset.row!==undefined){state.form.budgets[Number(el.dataset.row)][el.dataset.budgetKey]=el.value;state.form.reviewed=false;state.downloaded=false;updateTotal();return;}
 if(el.dataset.array){const a=el.dataset.array,owner=a==='kinds'?state.answers:state.form;owner[a]=[...document.querySelectorAll(`[data-array="${a}"]:checked`)].map(x=>x.value);if(a==='kinds'){state.answers.confirmed=false;state.answers.mixed_confirm='';invalidate();}else{state.form.reviewed=false;state.downloaded=false;}return;}
 if(!el.dataset.section)return;
 const {section,key}=el.dataset; let value=el.type==='checkbox'?el.checked:el.value;
 if(key==='mixed_confirm')value=el.checked?'yes':'';
 state[section][key]=value;
 if(section==='basic'||section==='answers')invalidate();else if(key!=='reviewed'){state.form.reviewed=false;state.downloaded=false;}
 if(key==='scope')state.answers.confirmed=false;
}
async function handleDiagramInput(input){
 const file=input.files?.[0];if(!file)return;
 const current=state,position={left:window.scrollX,top:window.scrollY};
 current.diagramLoading=true;current.diagramError='';current.form.diagram=null;current.form.reviewed=false;current.downloaded=false;delete current.errors.diagram;busy=true;
 render();window.scrollTo({...position,behavior:'instant'});
 try{const image=await globalThis.GwangjinDiagram.load(file);if(state===current)current.form.diagram=image;}
 catch(error){if(state===current)current.diagramError=error.message||'이미지를 읽을 수 없습니다.';}
 finally{busy=false;if(state===current){current.diagramLoading=false;render();window.scrollTo({...position,behavior:'instant'});}}
}
$('#app').addEventListener('input',e=>{if(activeWork==='consult'){if(e.target.type!=='radio'&&e.target.type!=='checkbox')globalThis.GwangjinConsult.update(consultState,e.target);return;}if(activeWork==='sw'){if(e.target.type!=='radio'&&e.target.type!=='checkbox')globalThis.GwangjinSW.update(swState,e.target);return;}if(e.target.type!=='radio'&&e.target.type!=='checkbox')saveInput(e.target);});
$('#app').addEventListener('change',e=>{const el=e.target;if(el.dataset.reviewFileInput){selectReviewFiles(el);return;}if(el.dataset.diagramInput){handleDiagramInput(el);return;}if(activeWork==='consult'){if(el.type==='radio'||el.type==='checkbox'){if(globalThis.GwangjinConsult.update(consultState,el))render();}return;}if(activeWork==='sw'){if(el.type==='radio'||el.type==='checkbox'){if(globalThis.GwangjinSW.update(swState,el))render();}return;}if(el.type==='radio'||el.type==='checkbox'||el.tagName==='SELECT')saveInput(el);if(el.dataset.array==='kinds'||['scope','business_type'].includes(el.dataset.key)){if(el.dataset.key==='business_type')state.form.subtypes=[];state.errors={};render();}if(el.dataset.key==='year'){const active=document.activeElement;$('#budget-rows').innerHTML=budgetRows();const year=Number(state.form.year)||nextYear;for(let i=0;i<3;i++){const label=$('#budget-year-'+i);if(label)label.textContent=(year-i)+'년';}if(active)active.focus();}if(el.dataset.key!=='reviewed'&&state.form.reviewed===false&&$('#reviewed'))$('#reviewed').checked=false;});
async function api(path,body,binary=false){
 if(globalThis.GwangjinOffline)return globalThis.GwangjinOffline.request(path,body);
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),30000);
 try{const configResponse=await fetch('/api/config',{cache:'no-store',signal:controller.signal});if(!configResponse.ok)throw {message:'프로그램 연결 정보를 확인할 수 없습니다. 실행 창을 확인해 주세요.'};const config=await configResponse.json();token=config.token;const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-App-Token':token},body:JSON.stringify(body),signal:controller.signal});if(!response.ok){const error=await response.json();throw error;}return binary?{blob:await response.blob(),disposition:response.headers.get('Content-Disposition')}:await response.json();}finally{clearTimeout(timer);}
}
function failure(error){const connectionError=error instanceof TypeError||/failed to fetch|networkerror|load failed/i.test(error.message||'');state.errors=error.errors||{form:error.name==='AbortError'?'서버 응답 시간이 초과되었습니다. START.cmd 실행 창을 열어 둔 상태에서 다시 눌러 주세요.':connectionError?'프로그램 서버와 연결이 끊겼습니다. 상위 폴더의 START.cmd를 실행하고 실행 창을 닫지 마세요. 현재 화면을 새로고침하지 말고, 실행 후 같은 버튼을 다시 누르면 입력 내용을 이어서 사용할 수 있습니다.':error.message||'실행 중인 프로그램과 연결할 수 없습니다. 실행 창을 확인해 주세요.'};}
$('#app').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;if(activeWork==='consult'){globalThis.GwangjinConsult.submit(consultState);render(true);return;}if(activeWork==='sw'){globalThis.GwangjinSW.submit(swState);render(true);return;}state.errors={};if(state.step===0){if(!state.basic.name.trim())state.errors.name='사업명을 입력해 주세요.';if(won(state.basic.amount)===null)state.errors.amount='총사업비를 0 이상의 숫자로 입력해 주세요. 단위는 천원입니다.';if(!state.basic.description.trim())state.errors.description='실제 과업을 알 수 있도록 사업 내용을 입력해 주세요.';if(Object.keys(state.errors).length)return render();state.step=1;return render(true);}
 busy=true;render();try{if(state.step===1){state.result=await api('/api/assess',state);state.step=2;}else if(state.step===3){if(state.diagramError)throw {errors:{diagram:state.diagramError+' 첨부 취소 후 진행하거나 올바른 이미지를 다시 선택해 주세요.'}};await api('/api/validate',state);state.step=4;}}catch(error){failure(error);}finally{busy=false;render(true);}});
async function act(action,index){if(busy)return;if(action==='preview-summary'||action==='preview-review'||action==='preview-files'){previewView=action==='preview-summary'?'summary':action==='preview-review'?'review':'files';render(true);return;}if(action==='review-remove-file'||action==='review-clear-files'){const selected=reviewFiles[activeWork];selected.files=action==='review-clear-files'?[]:selected.files.filter(file=>file.id!==Number(index));selected.errors=[];selected.notice=action==='review-clear-files'?'선택한 파일 목록을 비웠습니다.':'선택한 파일을 목록에서 제거했습니다.';renderFileSelection();return;}if(action==='show-exclusions'){const consultation=activeWork==='consult',details=$(consultation?'#consult-law':'#budget-exclusions'),title=$(consultation?'#consult-exclusions-title':'#budget-exclusions-title');if(details){details.open=true;const target=title||details;target.focus?.({preventScroll:true});target.scrollIntoView?.({block:'start',behavior:'instant'});}return;}if(action==='consult-download'){try{downloadConsultationTemplate(index);}catch(error){consultationError=error.message||'양식 다운로드에 실패했습니다.';render();}return;}if(action==='switch-work'){if(!Object.hasOwn(workLabels,index))return;activeWork=index;previewView='summary';render(true);$('#tab-'+index)?.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant'});return;}if(action==='download-template'){try{downloadOriginalTemplate();}catch(error){failure(error);render();}return;}state.errors={};if(action==='remove-diagram'){state.form.diagram=null;state.diagramError='';delete state.errors.diagram;state.form.reviewed=false;state.downloaded=false;const position={left:window.scrollX,top:window.scrollY};render();window.scrollTo({...position,behavior:'instant'});return;}if(action==='back'){state.step--;render(true);}if(action==='edit-answers'){state.step=1;render(true);}if(action==='edit-basic'){state.step=0;render(true);}if(action==='write'){if(!state.form.tasks)state.form.tasks=state.basic.description;state.step=3;render(true);}if(action==='edit-form'){state.step=3;render(true);}if(action==='add-row'){if(state.form.budgets.length<20){state.form.budgets.push(blankBudget());state.form.reviewed=false;render();$(`#budget_${state.form.budgets.length-1}_unit`).focus();}}if(action==='remove-row'){state.form.budgets.splice(Number(index),1);state.form.reviewed=false;render();}if(action==='reset')reset();if(action==='sample')loadSample();if(action==='download'){
 busy=true;render();try{const {blob,disposition}=await api('/api/document',state,true);const match=/filename\*=UTF-8''([^;]+)/.exec(disposition||'');const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=match?decodeURIComponent(match[1]):'예산타당성_검토요청서_초안.hwpx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);state.downloaded=true;}catch(error){failure(error);if(error.errors)state.step=3;}finally{busy=false;render(true);}
 }}
document.addEventListener('click',e=>{const el=e.target.closest('[role=tab][data-work],[data-consult-action],[data-sw-action],[data-action]');if(!el||el.disabled)return;if(el.dataset.consultAction){consultAction(el.dataset.consultAction,el.dataset.index);return;}if(el.dataset.swAction){swAction(el.dataset.swAction,el.dataset.index);return;}if(el.dataset.work){act('switch-work',el.dataset.work);return;}if(el.dataset.action)act(el.dataset.action,el.dataset.index);});
document.addEventListener('keydown',e=>{const tab=e.target.closest('[role=tab][data-work]');if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)||busy)return;e.preventDefault();const list=Object.keys(workLabels),index=list.indexOf(tab.dataset.work);const work=e.key==='Home'?list[0]:e.key==='End'?list[list.length-1]:list[(index+(e.key==='ArrowRight'?1:-1)+list.length)%list.length];act('switch-work',work);$('#tab-'+work)?.focus();});
function swAction(action,index){if(busy)return;if(action==='download-form'){try{downloadSWTemplate(index);}catch(error){swState.errors={form:error.message||'양식을 내려받지 못했습니다. 다시 시도해 주세요.'};render(true);}return;}if(action==='reset'){if(!confirm('과업심의 입력 내용을 지우고 새로 시작할까요?'))return;swState=globalThis.GwangjinSW.initial();}else if(action==='sample'){if(swState.basic.name&&!confirm('과업심의 입력 내용을 샘플(예시) 자료로 바꿀까요?'))return;swState=globalThis.GwangjinSW.initial();const sample=pickSample([
 {name:`${nextYear}년 정보시스템 유지관리(예시)`,amount:'30000',description:'기존 업무시스템의 SW 운영 및 유지보수 용역',kinds:['operation']},
 {name:`${nextYear}년 공공시설 예약시스템 개발(예시)`,amount:'80000',description:'공공시설 예약 홈페이지와 관리 기능을 신규 개발합니다.',kinds:['development']},
 {name:`${nextYear}년 업무용 상용 SW 도입(예시)`,amount:'20000',description:'직원 업무에 사용하는 상용 소프트웨어 라이선스를 구매합니다.',kinds:['purchase']}
]);swState.basic={name:sample.name,amount:sample.amount,description:sample.description};swState.answers.scope='yes';swState.answers.kinds=sample.kinds;}else{globalThis.GwangjinSW.action(swState,action,index);}if(action==='sample')renderSampleInPlace();else render(true);}
function consultAction(action,index){
 if(busy)return;consultationError='';
 if(action==='reset'){if(!confirm('사전협의 입력 내용을 지우고 새로 시작할까요?'))return;consultState=globalThis.GwangjinConsult.initial();}
 else if(action==='sample'){if(consultState.basic.name&&!confirm('사전협의 입력 내용을 샘플(예시) 자료로 바꿀까요?'))return;consultState=globalThis.GwangjinConsult.initial();const sample=pickSample([
 {name:`${nextYear}년 민원서비스 시스템 신규 구축(예시)`,amount:'150000',development:'120000',description:'신규 민원 홈페이지와 업무처리 시스템을 구축합니다.',kind:'new',newTasks:['website']},
 {name:`${nextYear}년 통합 업무시스템 구축(예시)`,amount:'300000',development:'240000',description:'정보화전략계획 결과에 따라 통합 업무시스템을 신규 개발합니다.',kind:'new',newTasks:['isp_result']},
 {name:`${nextYear}년 시설관리 시스템 클라우드 전환(예시)`,amount:'180000',development:'80000',description:'운영 중인 시설관리 시스템을 클라우드로 이전하고 전환에 필요한 SW 기능을 개발합니다.',kind:'continuing',newTasks:['cloud']}
]);const {newTasks,...basic}=sample;consultState.basic=basic;Object.assign(consultState.answers,{scope:'yes',information:'yes',new_tasks:newTasks,types:['development'],exemptions:['none']});}
 else globalThis.GwangjinConsult.action(consultState,action,index);
 if(action==='sample')renderSampleInPlace();else render(true);
}
function reset(){if(activeWork==='consult'){consultAction('reset');return;}if(activeWork==='sw'){swAction('reset');return;}if(confirm('작성 중인 내용이 모두 지워집니다. 새로 시작할까요?')){state=initial();render(true);}}
$('#reset').addEventListener('click',reset);
function pickSample(samples){return samples[Math.floor(Math.random()*samples.length)];}
function loadSample(){
 if(state.basic.name&&!confirm('작성 중인 내용을 샘플(예시) 자료로 바꿀까요?'))return;
 const sample=pickSample([
  {name:'민원 안내시스템 기능 개선',amount:'50000',description:'민원 안내시스템에 검색 기능을 추가하고 기존 데이터베이스를 정비합니다.',kinds:['development','database'],purpose:'민원 안내 정보의 접근성과 검색 편의성을 개선합니다.',detail:'검색 기능 개발 35,000천원 + 데이터 정비 15,000천원',effect:'민원 안내 검색 소요시간 단축 및 정보 정확성 개선',businessType:'기존 정보시스템 보강',workflow:'담당자가 기존 시스템에서 민원 안내자료를 수동으로 검색합니다.',improvement:'검색 기능과 데이터 정비를 통해 업무처리 효율을 개선합니다.'},
  {name:'공공시설 예약시스템 신규 구축',amount:'80000',description:'공공시설 예약 홈페이지와 관리자용 예약 현황 기능을 신규 개발합니다.',kinds:['development'],purpose:'공공시설 예약 신청과 이용 현황 관리를 온라인으로 제공합니다.',detail:'예약 홈페이지 개발 60,000천원 + 관리자 기능 개발 20,000천원',effect:'예약 접수 편의 향상 및 시설 이용 현황 관리 시간 단축',businessType:'정보시스템 신규 구축',workflow:'시설별로 전화와 방문을 통해 예약을 받고 대장에 기록합니다.',improvement:'온라인 예약과 통합 현황 조회로 중복 예약을 줄입니다.'},
  {name:'내부 문서검색 기능 개선',amount:'60000',description:'기존 내부 문서관리 시스템에 통합 검색 기능을 추가하고 문서 분류 데이터를 정비합니다.',kinds:['development','database'],purpose:'직원이 업무 자료를 빠르게 찾아 활용할 수 있도록 검색 기능을 개선합니다.',detail:'통합 검색 개발 45,000천원 + 분류 데이터 정비 15,000천원',effect:'업무 자료 검색 시간 단축 및 문서 활용도 향상',businessType:'기존 정보시스템 보강',workflow:'직원이 여러 폴더와 개별 시스템에서 업무 문서를 각각 검색합니다.',improvement:'통합 검색과 분류 정비를 통해 필요한 자료를 한 번에 찾도록 개선합니다.'}
 ]);
 state=initial();state.basic={name:`${nextYear}년 ${sample.name}(예시)`,amount:sample.amount,description:sample.description};
 state.answers={...state.answers,scope:'yes',kinds:sample.kinds};
 state.form={...state.form,department:'예시부서',team:'정보화지원팀',officer:'담당자 A',phone:'02-450-0000',purpose:sample.purpose,cost_basis:sample.detail+'\n사업계획서 및 견적서는 별도 준비',contract:'담당 부서에서 검토한 계약방법 입력(예시)',effect:sample.effect,business_type:sample.businessType,subtypes:['S/W 개발'],audience:'직원+구민(내·외부)',start_date:`${nextYear}-01-01`,end_date:`${nextYear}-12-31`,tasks:sample.description,workflow:sample.workflow,improvement:sample.improvement,budgets:[{unit:sample.name+'(예시)',detail:sample.detail,past2:'0',past1:'0',national:'0',city:'0',district:sample.amount,remark:'샘플(예시) 자료'}]};
 renderSampleInPlace();
}
window.addEventListener('beforeunload',e=>{if((state.basic.name&&!state.downloaded)||swState.basic.name||consultState.basic.name){e.preventDefault();e.returnValue='';}});
async function start(){if(globalThis.GwangjinOffline&&globalThis.GWANGJIN_TEMPLATE){render();return;}if(window.location.protocol==='file:')return;try{const r=await fetch('/api/config',{cache:'no-store'});if(!r.ok)throw Error();const cfg=await r.json();token=cfg.token;if(!cfg.templateReady)throw Error('양식 파일이 없습니다. 전체 폴더를 다시 압축 해제해 주세요.');render();}catch(error){$('#app').innerHTML=`<section class="card"><h1>실행 상태를 확인해 주세요.</h1><p>${esc(error.message||'프로그램 실행 창을 연 상태에서 주소를 다시 접속해 주세요.')}</p><p>상위 폴더의 START.cmd 또는 실행.cmd를 실행한 뒤 브라우저를 새로고침해 주세요.</p></section>`;}}
start();

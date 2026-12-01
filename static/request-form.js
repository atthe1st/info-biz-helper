/* 기존 요청서의 항목 순서와 표 배치를 따른 작성 화면. */
'use strict';
globalThis.renderRequestBudgetRows = function({state,budgetField}) {
 const f=state.form;
 return f.budgets.map((r,i)=>`<tr>
  <td>${budgetField(r,i,'unit','단위사업명',{multiline:true})}</td>
  <td>${budgetField(r,i,'detail','세부산출내역 (금액 포함)',{multiline:true})}</td>
  <td>${budgetField(r,i,'past2',`${Number(f.year)-2}년 사업비 (천원)`,{optional:true})}</td>
  <td>${budgetField(r,i,'past1',`${Number(f.year)-1}년 사업비 (천원)`,{optional:true})}</td>
  <td class="funds-cell">${budgetField(r,i,'national','국비')}${budgetField(r,i,'city','시비')}${budgetField(r,i,'district','구비')}</td>
  <td>${budgetField(r,i,'remark','비고',{optional:true,multiline:true})}${f.budgets.length>1?`<button type="button" class="button small" data-action="remove-row" data-index="${i}" aria-label="예산 내역 ${i+1} 삭제">행 삭제</button>`:''}</td>
 </tr>`).join('');
};

globalThis.renderRequestForm = function(ctx) {
 const {state,esc,field,err,errors,heading,actions,budgetRows,formatMoney,businessTypes,audiences,subtypes}=ctx;
 const f=state.form,y=Number(f.year)||new Date().getFullYear()+1;
 const row=(label,content)=>`<tr><th scope="row">${label}</th><td class="request-cell">${content}</td></tr>`;
 const marked=label=>`${label}<span class="required">필수</span>`;
 const typeChoices=businessTypes.map((type,i)=>`<div class="request-type">
  <label class="checkline"><input type="radio" id="business_type_${i}" name="business_type" data-section="form" data-key="business_type" value="${esc(type)}" ${f.business_type===type?'checked':''}><span>${esc(type)}</span></label>
  ${businessTypes.slice(1,3).includes(type)?`<div class="request-subtypes">${subtypes.map((s,j)=>`<label class="checkline"><input type="checkbox" id="subtype_${i}_${j}" data-array="subtypes" value="${esc(s)}" ${f.business_type===type&&f.subtypes.includes(s)?'checked':''} ${f.business_type!==type?'disabled':''}><span>${esc(s)}</span></label>`).join('')}</div>`:''}
 </div>`).join('');
 return heading('요청서 작성','검토요청서를 작성해 주세요','원본 양식과 같은 항목 순서로 입력합니다. 작성한 내용은 HWPX 초안에 반영됩니다.')+
 `<div class="request-toolbar"><div><strong>제공된 원본 양식이 필요하신가요?</strong><p>작성 화면과 별도로 원본 HWPX 파일을 내려받을 수 있습니다.</p></div><button type="button" class="button primary" data-action="download-template">예산타당성 검토요청서 다운로드</button></div>
 <form id="wizard" novalidate>${errors()}
 <article class="request-paper" aria-label="정보화사업 예산타당성 검토요청서 작성 양식">
  <header class="request-paper-title"><h2>정보화사업 예산타당성 검토요청서</h2><p>(제5조제1항 관련)</p></header>
  <div class="request-author">
   <div>${field('form','department','부서',{max:150})}</div>
   <div>${field('form','team','담당팀명',{max:150})}</div>
   <div class="request-contact">${field('form','officer','담당자',{optional:true,max:80})}${field('form','phone','연락처',{optional:true,max:40})}</div>
  </div>
  <section class="request-section" aria-labelledby="overview-heading">
   <h2 id="overview-heading">1. 사업개요</h2>
   <table class="request-table"><tbody>
    ${row('가. 사 업 명',`<div class="request-value">${esc(state.basic.name)}<button type="button" class="text-button" data-action="edit-basic">기본 정보 수정</button></div>`)}
    ${row(marked('나. 사업목적'),field('form','purpose','사업목적',{type:'textarea'}))}
    ${row('다. 총사업비',`<div class="request-value"><strong>${formatMoney(state.basic.amount)}천원</strong><button type="button" class="text-button" data-action="edit-basic">금액 수정</button></div>`)}
    ${row(marked('라. 사업비 산출근거'),field('form','cost_basis','사업비 산출근거',{type:'textarea',hint:'사업계획서, 견적서 및 예산산정 상세내역서는 별도로 첨부해 주세요.'}))}
    ${row(marked('마. 계약방법'),field('form','contract','계약방법',{max:150,hint:'담당 부서에서 확인한 계약방법을 입력해 주세요.'}))}
    ${row(marked('바. 사업의 효과'),field('form','effect','사업의 효과',{type:'textarea'}))}
   </tbody></table>
  </section>
  <section class="request-section" aria-labelledby="content-heading">
   <h2 id="content-heading">2. 정보화사업 추진내용</h2>
   <table class="request-table"><tbody>
    ${row(marked('가. 사업 구분'),`<fieldset class="request-options" id="business_type"><legend class="sr-only">사업 구분 (필수, 한 가지 선택)</legend>${typeChoices}${err('business_type')}${err('subtypes')}</fieldset>`)}
    ${row(marked('나. 사용 대상'),`<fieldset class="request-options" id="audience"><legend class="sr-only">사용 대상 (필수)</legend><div class="request-audiences">${audiences.map((a,i)=>`<label class="checkline"><input type="radio" id="audience_${i}" name="audience" data-section="form" data-key="audience" value="${esc(a)}" ${f.audience===a?'checked':''}><span>${esc(a)}</span></label>`).join('')}</div>${err('audience')}</fieldset>`)}
    ${row('다. 세부 내용',`<div class="request-details"><div class="request-period"><strong>사업기간 <span class="required">필수</span></strong><div class="grid2">${field('form','start_date','시작일',{type:'date'})}${field('form','end_date','종료일',{type:'date'})}</div></div>${field('form','tasks','과업내용 요약',{type:'textarea'})}${field('form','workflow','현행업무처리절차',{type:'textarea'})}${field('form','improvement','문제점 및 개선방향',{type:'textarea',optional:true})}<div class="request-attachment"><label class="label" for="diagram-file">시스템 구성도 <span class="optional">선택</span></label><p id="diagram-help">PNG·JPG 이미지 1장 (10MB 이하). 첨부하면 HWPX 마지막 별첨 페이지에 원래 비율로 삽입됩니다.</p><input type="file" id="diagram-file" data-diagram-input="true" accept="image/png,image/jpeg,.png,.jpg,.jpeg" aria-describedby="diagram-help" ${state.diagramLoading?'disabled':''}>${state.diagramLoading?'<p class="hint" role="status">이미지를 준비하고 있습니다.</p>':''}${f.diagram?`<div class="diagram-preview"><img src="data:image/png;base64,${esc(f.diagram.base64)}" alt="첨부한 시스템 구성도 미리보기"><p>${esc(f.diagram.name)} · ${f.diagram.width} × ${f.diagram.height}px</p></div>`:''}${state.diagramError?`<p class="error" role="alert">${esc(state.diagramError)}</p>`:''}${f.diagram||state.diagramError?'<button type="button" class="button small" data-action="remove-diagram">첨부 취소</button>':''}${err('diagram')}</div>${field('form','notes','그 밖에 사업 검토를 위해 필요한 내용',{type:'textarea',optional:true})}</div>`)}
   </tbody></table>
  </section>
  <section class="request-section" aria-labelledby="budget-heading">
   <h2 id="budget-heading">3. 예산편성 세부내역</h2>
   <div class="request-budget-settings">${field('form','year','대상 사업연도',{max:4,hint:'이전 2개 연도와 대상연도를 표에 표시합니다.'})}<p>단위: 천원<br>대상연도 국비·시비·구비 합계 = 총사업비</p></div>
   <p class="hint request-scroll-hint">표가 화면보다 넓으면 좌우로 이동해 입력해 주세요.</p>
   <div class="request-budget-scroll" role="region" aria-label="예산편성 표 (가로 스크롤 가능)" tabindex="0">
    <table class="request-budget-table"><caption class="sr-only">예산편성 세부내역 (단위: 천원)</caption><colgroup><col class="budget-unit"><col class="budget-detail"><col class="budget-past"><col class="budget-past"><col class="budget-current"><col class="budget-remark"></colgroup>
     <thead><tr><th scope="col" rowspan="2">단위사업명</th><th scope="col" rowspan="2">세부산출내역(금액)</th><th scope="colgroup" colspan="3">사업비 (천원)</th><th scope="col" rowspan="2">비 고</th></tr><tr><th scope="col"><span id="budget-year-2">${y-2}년</span></th><th scope="col"><span id="budget-year-1">${y-1}년</span></th><th scope="col"><span id="budget-year-0">${y}년</span></th></tr></thead>
     <tbody id="budget-rows">${budgetRows()}</tbody>
    </table>
   </div>
   <div class="request-budget-controls"><button type="button" class="button small" data-action="add-row" ${f.budgets.length>=20?'disabled':''}>예산 행 추가 (${f.budgets.length}/20)</button><p class="hint">이전 연도는 선택 입력입니다. 대상연도 재원이 없으면 0을 입력해 주세요.</p></div>
   <div class="totalbar" id="totalbar"></div>${err('budgets')}
  </section>
 </article>
 <section class="card request-finish"><h2>첨부자료 및 작성 내용 확인</h2><ul class="tasks-list"><li>사업계획서</li><li>견적서 및 예산산정 상세내역서</li><li>시스템 구성도 등 사업 검토에 필요한 자료(해당 시)</li></ul><p class="hint">첨부자료는 별도로 준비합니다. 첨부한 구성도는 초안 끝에 포함됩니다. 그 밖의 자료는 별도로 준비하고 초안은 한글에서 확인·수정해 주세요.</p><hr class="divider"><label class="checkline confirmation-card"><input id="reviewed" type="checkbox" data-section="form" data-key="reviewed" ${f.reviewed?'checked':''}><span><strong class="confirmation-title">작성 내용 확인</strong>입력 내용을 확인했으며, 내려받은 초안을 검토·수정하고 담당자 정보와 첨부자료를 확인하겠습니다.</span></label>${err('reviewed')}</section>
 ${actions('입력 내용 확인')}</form>`;
};

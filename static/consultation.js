/* 사전협의 안내: 사용자 제공 내용과 확인된 조문을 구분해 표시한다. */
'use strict';
globalThis.renderConsultation=function({esc,error=''}){
 const download=(key,label)=>`<button type="button" class="button primary small summary-download" data-action="consult-download" data-index="${key}" aria-label="${label} 양식 다운로드">다운로드</button>`;
 const lawUrl='https://www.law.go.kr/LSW/admRulLsInfoP.do?admRulSeq=2100000287088';
 return `${error?`<div class="notice error-box" role="alert">${esc(error)}</div>`:''}<section class="budget-intro" id="consult-overview" aria-labelledby="consult-intro-title"><div class="intro-heading"><span class="pill">요약 설명</span><h1 id="consult-intro-title">3. 정보화사업 사전협의</h1></div><dl class="intro-facts">
 <div><dt>검토시기</dt><dd><strong>사업 발주 최소 30일 전 사전협의 신청</strong><p class="hint">컨설팅사업은 사전협의 신청과 동시에 발주할 수 있습니다.</p></dd></div>
 <div><dt>검토대상</dt><dd><strong>정보화 신규사업 또는 1억원 이상 계속사업</strong> <a class="button primary small summary-download" href="${lawUrl}" target="_blank" rel="noopener noreferrer" aria-label="전자정부 성과관리 지침 제4조 대상사업 관련 법령 (새 창)">관련 법령</a><p class="hint">광진구(시·군·구) 기준의 대상 요약입니다. 제4조의 세부 제외 조건을 함께 확인해 주세요.</p></dd></div>

 <div id="consult-documents"><dt>제출서류</dt><dd><ol>
 <li>사업계획서 <span class="intro-separate">별도 준비</span></li>
 <li>제안요청서(과업지시서) <span class="intro-separate">별도 준비</span></li>
 <li>사전협의신청서 ${download('request','사전협의신청서')}</li>
 <li>자체검토결과서 ${download('self_review','자체검토결과서')}</li>
 <li>적정사업기간 종합산정서 ${download('duration','적정사업기간 종합산정서')}</li>
 <li>클라우드이용 검토서 <span class="intro-separate">기관 제출 안내</span> ${download('cloud','클라우드이용 검토서')}</li>
 </ol><p class="hint consult-doc-note">클라우드이용 검토서는 제공된 기관 제출 안내에 따라 포함했습니다. 현행 지침 제13조의 제출서류 목록과 구분하여 준비해 주세요.</p></dd></div>
 </dl></section>
 <details id="consult-review-scope"><summary>검토내용 상세 안내</summary><ul class="consult-review-items"><li>서비스 중복</li><li>데이터 연계</li><li>공동이용 가능성</li><li>기술의 적정성</li><li>사업 타당성</li><li>민간서비스 침해</li><li>클라우드 이용 검토 여부 등</li></ul></details>
 <details id="consult-preparation"><summary>서류 준비 안내</summary><ul class="tasks-list"><li>사업계획서와 제안요청서(과업지시서)는 해당 사업 내용을 반영해 별도로 작성합니다.</li><li>다운로드 버튼은 참고자료 폴더의 원본 HWPX 양식을 제공합니다. 내려받은 후 한글에서 작성해 주세요.</li><li>사업의 세부 내용과 제출 양식은 정보화사업 담당 부서와 확인해 준비해 주세요.</li></ul></details>
 <details id="consult-law"><summary>근거 지침 확인</summary><p><strong>전자정부 성과관리 지침</strong></p><ul class="consult-basis"><li>제4조 (대상사업)</li><li>제13조 (사전협의 신청)</li></ul><p><a href="${lawUrl}" target="_blank" rel="noopener noreferrer">전자정부 성과관리 지침 원문 보기</a></p><p>제4조는 대상사업과 제외 조건을, 제13조는 사전검토 의뢰·신청 서류·신청 절차 등을 규정합니다.</p><p class="version">확인일: 2026. 11. 30. / 시행일: 2026. 10. 19. (행정안전부고시 제2026-63호)<br>클라우드이용 검토서는 기관 제출 안내에 따라 별도 표시합니다. 법령은 자동 갱신하지 않습니다.</p></details>`;
};

/* 사전협의 안내: 사용자 제공 내용과 확인된 조문을 구분해 표시한다. */
'use strict';
globalThis.renderConsultation=function({esc,error=''}){
 const download=(key,label)=>`<button type="button" class="button primary small summary-download" data-action="consult-download" data-index="${key}" aria-label="${label} 양식 다운로드">다운로드</button>`;
 const lawUrl='https://www.law.go.kr/LSW/admRulLsInfoP.do?admRulSeq=2100000287088';
 return `${error?`<div class="notice error-box" role="alert">${esc(error)}</div>`:''}<section class="budget-intro" id="consult-overview" aria-labelledby="consult-intro-title"><div class="intro-heading"><span class="pill">요약 설명</span><h1 id="consult-intro-title">3. 정보화사업 사전협의</h1></div><dl class="intro-facts">
 <div><dt>검토시기</dt><dd><strong>사업 발주 최소 30일 전 사전협의 신청</strong><p class="hint">컨설팅사업은 사전협의 신청과 동시에 발주할 수 있습니다.</p></dd></div>
 <div><dt>검토대상</dt><dd><strong>정보화 신규사업 또는 1억원 이상 계속사업</strong> <a class="button primary small summary-download" href="${lawUrl}" target="_blank" rel="noopener noreferrer" aria-label="전자정부 성과관리 지침 제4조 대상사업 관련 법령 (새 창)">관련 법령</a><div class="exclusion-shortcut"><span>※ 일부 제외사업은 하단 참고</span><button type="button" class="button small" data-action="show-exclusions" aria-controls="consult-law" aria-label="사전협의 제외 대상 사업 바로가기">바로가기</button></div></dd></div>

 <div id="consult-documents"><dt>제출서류</dt><dd><ol>
 <li>사업계획서 <span class="intro-separate">별도 준비</span></li>
 <li>제안요청서(과업지시서) <span class="intro-separate">별도 준비</span></li>
 <li>사전협의신청서 ${download('request','사전협의신청서')}</li>
 <li>자체검토결과서 ${download('self_review','자체검토결과서')}</li>
 <li>적정사업기간 종합산정서 ${download('duration','적정사업기간 종합산정서')}</li>
 <li>클라우드이용 검토서 <span class="intro-separate">기관 제출 안내</span> ${download('cloud','클라우드이용 검토서')}</li>
 </ol><p class="hint consult-doc-note">클라우드이용 검토서는 기관 제출서류로 별도 안내합니다. 현행 지침 제13조의 제출서류 목록과 구분하여 준비해 주세요.</p></dd></div>
 </dl></section>
 <details id="consult-law"><summary>검토 기준과 참고자료</summary><p>검토대상 요약과 함께 대상 검토 화면의 세부 제외 조건을 확인해 주세요.</p><h3 class="excluded-title" id="consult-exclusions-title" tabindex="-1">주요 제외 대상 사업 (광진구 기준)</h3><p class="hint">전자정부 성과관리 지침 제4조제2항제3호·제4호</p><ol class="excluded-businesses" start="3"><li><strong>사업금액이 1억원 미만인 계속사업</strong><p>다만, 해당 연도에 신규로 정보화를 추진하는 사업은 이 금액 기준만으로 제외하지 않습니다.</p></li><li><strong>SW 개발비가 2억원 미만인 다음 사업</strong><ul><li>정보시스템 유지관리·운영사업</li><li>노후장비 교체</li><li>상용 소프트웨어·하드웨어 구매·임대·설치</li><li>회선 증설·추가 등의 통신 기반 구축</li><li>콘텐츠 제작</li><li>신규 데이터베이스(DB) 구축</li></ul></li></ol><p class="hint">위 내용은 주요 제외 유형의 요약입니다. 다른 제외 조건과 신규 과업·기능 추가 등이 포함된 복합사업은 ‘대상 검토’에서 실제 과업을 모두 선택해 확인해 주세요.</p><h3>주요 검토내용</h3><ul class="consult-review-items"><li>서비스 중복</li><li>데이터 연계</li><li>공동이용 가능성</li><li>기술의 적정성</li><li>사업 타당성</li><li>민간서비스 침해</li><li>클라우드 이용 검토 여부 등</li></ul><h3>관련 근거</h3><p><strong>전자정부 성과관리 지침</strong></p><ul class="consult-basis"><li>제4조 (대상사업)</li><li>제13조 (사전협의 신청)</li></ul><p><a href="${lawUrl}" target="_blank" rel="noopener noreferrer">전자정부 성과관리 지침 원문 보기</a></p><p>제4조는 대상사업과 제외 조건을, 제13조는 사전검토 의뢰·신청 서류·신청 절차 등을 규정합니다.</p><p class="version">확인일: 2026. 12. 4. / 시행일: 2026. 10. 19. (행정안전부고시 제2026-63호)<br>클라우드이용 검토서는 기관 제출 안내에 따라 별도 표시합니다. 법령은 자동 갱신하지 않습니다.</p></details>`;
};

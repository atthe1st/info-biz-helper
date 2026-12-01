"""검토 질문 및 입력 검증. 외부 호출이나 사용자 데이터 저장 없음."""
from datetime import date
from decimal import Decimal, InvalidOperation
import re

RULE_VERSION = '제677호 · 제공본 시행일 2024. 7. 22.'
RULE_TEXT = '이 규칙은 구 본청과 소속기관에서 시행하는 모든 정보화사업에 적용한다. 다만, 다음 각 호의 어느 하나에 해당하는 사업은 제외한다.'
EXCLUSIONS = {
    'office_hw': ('1', '컴퓨터, 프린터 등 일반 사무자동화용 기기의 구매'),
    'office_sw': ('2', '시중에서 판매되는 행정사무용 소프트웨어의 구매'),
    'fees': ('3', '정보통신 사용료 및 정보이용 수수료 등 경상적 경비만 필요한 사업'),
    'similar': ('4', '그 밖에 제1호부터 제3호까지의 사업과 유사한 정보화사업의 추진'),
}
KINDS = {**{k: v[1] for k, v in EXCLUSIONS.items()},
    'isp': '정보화전략계획(ISP)', 'development': '소프트웨어 개발·기능 추가',
    'database': '데이터베이스 구축', 'infrastructure': '시스템·정보통신 환경 구축',
    'maintenance': '정보시스템 유지관리', 'other': '그 밖의 정보화 과업'}
BUSINESS_TYPES = ['정보화전략계획(ISP)', '정보시스템 신규 구축', '기존 정보시스템 보강', '기 구축 정보시스템 유지관리', '기타 정보화사업']
AUDIENCES = ['직원(내부)', '구민(외부)', '직원+구민(내·외부)']
SUBTYPES = ['H/W장비 도입', 'S/W 개발', '묶음(S/W) 구매']

class ValidationError(ValueError):
    def __init__(self, errors):
        self.errors = errors
        super().__init__('입력 내용을 확인해 주세요.')

def text(value, field, label, errors, required=True, limit=5000):
    if not isinstance(value, str):
        value = ''
    value = value.strip()
    if required and not value:
        errors[field] = f'{label}을(를) 입력해 주세요.'
    elif len(value) > limit:
        errors[field] = f'{label}은(는) {limit:,}자 이내로 입력해 주세요.'
    elif re.search(r'[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]', value):
        errors[field] = f'{label}에 지원하지 않는 문자가 있습니다.'
    return value

def money(value, field, errors, optional=False):
    if optional and (value is None or value == ''):
        return None
    try:
        if isinstance(value, bool) or not isinstance(value, (str, int, float)):
            raise ValueError()
        raw = str(value).strip()
        if not re.fullmatch(r'\d{1,12}(\.\d{1,3})?', raw):
            raise ValueError()
        result = Decimal(raw)
        if not result.is_finite() or result < 0 or result > Decimal('999999999999'):
            raise ValueError()
        return result
    except (ValueError, InvalidOperation):
        errors[field] = '0 이상의 금액을 천원 단위로 입력해 주세요. 소수 셋째 자리(1원)까지 가능합니다.'
        return Decimal(0)

def assess(payload):
    if not isinstance(payload, dict):
        raise ValidationError({'form': '입력 형식을 확인해 주세요.'})
    errors = {}
    basic = payload.get('basic', {})
    answers = payload.get('answers', {})
    if not isinstance(basic, dict) or not isinstance(answers, dict):
        raise ValidationError({'form': '사업 정보와 답변을 확인해 주세요.'})
    name = text(basic.get('name'), 'name', '사업명', errors, limit=150)
    description = text(basic.get('description'), 'description', '사업 내용', errors)
    amount = money(basic.get('amount'), 'amount', errors)
    scope = answers.get('scope')
    if scope not in ['yes', 'no']:
        errors['scope'] = '사업 시행기관을 선택해 주세요.'
    kinds = answers.get('kinds', [])
    if not isinstance(kinds, list) or any(not isinstance(k, str) or k not in KINDS for k in kinds):
        errors['kinds'] = '과업 구성을 다시 선택해 주세요.'
        kinds = []
    kinds = list(dict.fromkeys(kinds))
    if scope == 'yes':
        if not kinds:
            errors['kinds'] = '실제로 포함되는 과업을 모두 선택해 주세요.'
        if 'similar' in kinds:
            if answers.get('similar_basis') not in ['1', '2', '3']:
                errors['similar_basis'] = '유사하다고 판단한 제3조의 항목을 선택해 주세요.'
            text(answers.get('similar_reason'), 'similar_reason', '유사한 이유', errors, limit=1000)
        if 'other' in kinds:
            text(answers.get('other_detail'), 'other_detail', '그 밖의 정보화 과업 내용', errors, limit=1000)
        if any(k in EXCLUSIONS for k in kinds) and any(k not in EXCLUSIONS for k in kinds):
            if answers.get('mixed_confirm') != 'yes':
                errors['mixed_confirm'] = '제외 항목 외의 정보화 과업이 실제로 포함되는지 확인해 주세요.'
        if answers.get('confirmed') is not True:
            errors['confirmed'] = '선택한 과업이 사업 전체를 설명하는지 확인해 주세요.'
    if errors:
        raise ValidationError(errors)
    if scope == 'no':
        return {'status': 'excluded', 'label': '제외', 'basis': ['제3조 본문(적용범위)'],
            'reason': '구 본청·소속기관이 시행하는 사업이 아니라는 답변에 따라 이 도구의 적용범위에서 제외합니다.',
            'version': RULE_VERSION, 'tasks': [], 'name': name}
    included = [k for k in kinds if k not in EXCLUSIONS]
    if included:
        reason = '선택한 과업에 ' + ', '.join(KINDS[k] for k in included) + '이(가) 포함되며, 제3조의 제외 항목만으로 구성된 사업이 아니라는 답변에 따라 검토 대상으로 안내합니다.'
        basis = ['제3조 본문 및 제외 항목 확인']
        status = 'target'
    else:
        reason = '선택한 과업이 제3조의 제외 항목으로만 구성되어 있다는 답변에 따라 제외로 안내합니다.'
        basis = [f'제3조제{EXCLUSIONS[k][0]}호: {EXCLUSIONS[k][1]}' for k in kinds]
        status = 'excluded'
    return {'status': status, 'label': '대상' if status == 'target' else '제외', 'basis': basis,
        'reason': reason, 'version': RULE_VERSION, 'tasks': [KINDS[k] for k in kinds],
        'name': name, 'similar_reason': answers.get('similar_reason', '') if 'similar' in kinds else '',
        'mixed': bool(included and any(k in EXCLUSIONS for k in kinds))}

def validate_document(payload):
    result = assess(payload)
    if result['status'] != 'target':
        raise ValidationError({'form': '대상 사업만 검토요청서를 작성할 수 있습니다.'})
    errors = {}
    basic = payload['basic']
    form = payload.get('form', {})
    if not isinstance(form, dict):
        raise ValidationError({'form': '요청서 정보를 확인해 주세요.'})
    data = {'name': basic['name'].strip(), 'amount': money(basic['amount'], 'amount', errors),
            'description': basic['description'].strip()}
    labels = {'department':'부서명', 'team':'담당팀명', 'purpose':'사업목적',
        'cost_basis':'사업비 산출근거', 'contract':'계약방법', 'effect':'사업의 효과',
        'tasks':'과업내용 요약', 'workflow':'현행업무처리절차'}
    for field, label in labels.items():
        data[field] = text(form.get(field), field, label, errors, limit=150 if field in ['department','team','contract'] else 5000)
    for field, label in [('improvement','문제점 및 개선방향'),('notes','그 밖의 참고사항')]:
        data[field] = text(form.get(field, ''), field, label, errors, required=False)
    for field, label, limit in [('officer','담당자',80),('phone','연락처',40)]:
        data[field] = text(form.get(field, ''), field, label, errors, required=False, limit=limit)
    from diagram import validate_diagram
    try:
        data['diagram'] = validate_diagram(form.get('diagram'))
    except ValueError as error:
        errors['diagram'] = str(error)
    data['business_type'] = form.get('business_type')
    data['audience'] = form.get('audience')
    if data['business_type'] not in BUSINESS_TYPES:
        errors['business_type'] = '사업 구분을 선택해 주세요.'
    if data['audience'] not in AUDIENCES:
        errors['audience'] = '사용 대상을 선택해 주세요.'
    subtypes = form.get('subtypes', [])
    if not isinstance(subtypes, list) or any(s not in SUBTYPES for s in subtypes):
        errors['subtypes'] = '사업 세부 구분을 확인해 주세요.'
        subtypes = []
    data['subtypes'] = subtypes if data['business_type'] in BUSINESS_TYPES[1:3] else []
    for field in ['start_date', 'end_date']:
        try:
            data[field] = date.fromisoformat(form.get(field, '')).isoformat()
        except (ValueError, TypeError):
            errors[field] = '사업기간을 올바른 날짜로 입력해 주세요.'
    if 'start_date' in data and 'end_date' in data and data['start_date'] > data['end_date']:
        errors['end_date'] = '종료일은 시작일 이후여야 합니다.'
    year = form.get('year')
    if not isinstance(year, str) or not re.fullmatch(r'20\d{2}', year):
        errors['year'] = '대상 사업연도를 2000~2099년으로 입력해 주세요.'
    else:
        data['year'] = int(year)
    rows = form.get('budgets', [])
    if not isinstance(rows, list) or not 1 <= len(rows) <= 20:
        errors['budgets'] = '예산편성 내역은 1~20행으로 작성해 주세요.'
        rows = []
    data['budgets'] = []
    for i, row in enumerate(rows):
        if not isinstance(row, dict):
            errors['budgets'] = '예산 행 정보를 확인해 주세요.'
            continue
        clean = {}
        for key, label, required in [('unit','단위사업명',True),('detail','세부산출내역',True),('remark','비고',False)]:
            clean[key] = text(row.get(key,''), f'budget_{i}_{key}', label, errors, required, 1500)
        for key in ['past2','past1','national','city','district']:
            clean[key] = money(row.get(key,''), f'budget_{i}_{key}', errors, optional=key.startswith('past'))
        data['budgets'].append(clean)
    if data['budgets'] and sum((r[k] for r in data['budgets'] for k in ['national','city','district']), Decimal(0)) != data['amount']:
        errors['budgets'] = '대상연도 국비·시비·구비 합계가 총사업비와 일치해야 합니다.'
    if form.get('reviewed') is not True:
        errors['reviewed'] = '입력 내용과 초안 작성 안내를 확인해 주세요.'
    if errors:
        raise ValidationError(errors)
    return data

def fmt(value):
    if value is None:
        return '—'
    return f'{value:,.3f}'.rstrip('0').rstrip('.') if value % 1 else f'{value:,.0f}'

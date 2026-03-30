/**
 * GPT Intent 분류 단위 테스트
 * 실행: node scripts/test-intent.js
 * (OPENAI_API_KEY가 .env에 설정되어 있어야 함)
 */
import 'dotenv/config';
import { classifyIntent } from '../src/services/gptService.js';

const TEST_CASES = [
  // simple 예상
  { msg: '수강료가 얼마예요?',           expected: 'simple',  note: '수강료 단순 문의' },
  { msg: '할인 이벤트 있나요?',          expected: 'simple',  note: '이벤트 문의' },
  { msg: '학원 위치가 어디예요?',        expected: 'simple',  note: '위치 문의' },
  { msg: '시간표가 어떻게 돼요?',        expected: 'simple',  note: '시간표 문의' },
  { msg: '환불 정책이 궁금해요',         expected: 'simple',  note: '환불 정책 문의' },
  // complex 예상
  { msg: '담당자랑 직접 얘기하고 싶어요', expected: 'complex', note: '담당자 직접 연결 요청' },
  { msg: '지난달 결제가 이중으로 됐어요', expected: 'complex', note: '결제 오류 (이관 필요)' },
  { msg: '선생님이 마음에 안 들어요',    expected: 'complex', note: '불만 (이관 필요)' },
  { msg: '계약 조건을 변경하고 싶어요',  expected: 'complex', note: '계약 변경 (이관 필요)' },
];

let pass = 0;
let fail = 0;

console.log('=== GPT Intent 분류 테스트 시작 ===\n');

for (const tc of TEST_CASES) {
  let result;
  try {
    result = await classifyIntent(tc.msg);
  } catch (err) {
    console.error(`❌ [오류] "${tc.msg}" → ${err.message}\n`);
    fail++;
    continue;
  }

  const ok = result.type === tc.expected;
  ok ? pass++ : fail++;

  const icon = ok ? '✅' : '❌';
  console.log(`${icon} ${tc.note}`);
  console.log(`   입력: "${tc.msg}"`);
  console.log(`   결과: type=${result.type}, category=${result.category}, confidence=${result.confidence}`);
  console.log(`   기대: type=${tc.expected}\n`);
}

console.log(`=== 결과: ${pass}/${TEST_CASES.length} 통과 (실패 ${fail}건) ===`);

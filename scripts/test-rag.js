/**
 * Step 3 엔드투엔드 RAG 테스트
 * 실행: node scripts/test-rag.js
 *
 * 흐름: classifyIntent → getRelevantContext → generateAnswer
 */
import 'dotenv/config';
import { classifyIntent, generateAnswer } from '../src/services/gptService.js';
import { getAllRows, getRelevantContext, clearCache } from '../src/services/sheetService.js';

const FALLBACK_MSG =
  '안녕하세요! 😊 담당 선생님이 확인 후 빠르게 연락드리겠습니다.\n📞 직접 문의: 010-XXXX-XXXX (운영 시간 09:00~18:00)';

const TEST_CASES = [
  '수강료가 얼마예요?',
  '할인 이벤트 있나요?',
  '학원이 어디에 있나요?',
  '수업 시간표 알려주세요',
  '환불하고 싶어요',
  '담당 선생님과 직접 얘기하고 싶어요',  // complex → 이관
  '지난달 결제가 이중으로 됐어요',        // complex → 이관
];

// ── 1. 캐시 및 데이터 소스 확인 ────────────────────────
console.log('=== [1] 데이터 소스 확인 ===\n');
clearCache();
const rows = await getAllRows();
console.log(`로드된 FAQ 행 수: ${rows.length}건`);
console.log('샘플:', rows.slice(0, 2).map((r) => `[${r.category}] ${r.answer.slice(0, 30)}...`));

// ── 2. 캐시 동작 확인 ──────────────────────────────────
console.log('\n=== [2] 캐시 동작 확인 ===\n');
const t1 = Date.now();
await getAllRows();
const t2 = Date.now();
await getAllRows();
const t3 = Date.now();
console.log(`1차 호출(캐시 히트): ${t2 - t1}ms`);
console.log(`2차 호출(캐시 히트): ${t3 - t2}ms`);

// ── 3. 엔드투엔드 파이프라인 ───────────────────────────
console.log('\n=== [3] 엔드투엔드 테스트 ===\n');

for (const utterance of TEST_CASES) {
  console.log(`━━━ 입력: "${utterance}"`);

  // Step 1: Intent 분류
  const intent = await classifyIntent(utterance);
  console.log(`  Intent → type=${intent.type}, category=${intent.category}, confidence=${intent.confidence}`);

  if (intent.type === 'complex') {
    console.log(`  [이관] 담당자 알림 예정`);
    console.log(`  사용자 메시지:\n  "${FALLBACK_MSG}"\n`);
    continue;
  }

  // Step 2: 관련 컨텍스트 조회
  const context = await getRelevantContext(intent.category, utterance);
  console.log(`  컨텍스트 (${context.split('\n').length}건):\n${context.split('\n').map(l => '    ' + l).join('\n')}`);

  // Step 3: 답변 생성
  const answer = await generateAnswer(utterance, context);
  if (answer) {
    console.log(`  GPT 답변:\n  "${answer}"\n`);
  } else {
    console.log(`  [폴백] GPT 실패 → 고정 메시지 출력\n  "${FALLBACK_MSG}"\n`);
  }
}

console.log('=== 테스트 완료 ===');

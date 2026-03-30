/**
 * Step 4 전체 플로우 통합 테스트
 * 실행: node scripts/test-flow.js
 *
 * 카카오 API 실제 호출 없이 전체 파이프라인을 시뮬레이션합니다.
 * (카카오 응답 포맷만 빌드하여 출력, 실제 전송 X)
 */
import 'dotenv/config';
import { classifyIntent, generateAnswer } from '../src/services/gptService.js';
import { getRelevantContext } from '../src/services/sheetService.js';
import { buildSimpleResponse, buildWaitingResponse } from '../src/services/kakaoService.js';
import { sendAlert } from '../src/services/alertService.js';

const DIVIDER = '─'.repeat(60);

// 이관 알림 실제 전송 여부 (true: 실제 이메일/슬랙 발송)
const SEND_REAL_ALERT = process.argv.includes('--send-alert');

const TEST_CASES = [
  { utterance: '수강료가 얼마예요?',             expectedType: 'simple'  },
  { utterance: '할인 이벤트 있나요?',            expectedType: 'simple'  },
  { utterance: '학원 위치가 어디예요?',           expectedType: 'simple'  },
  { utterance: '수업 시간표 보여주세요',          expectedType: 'simple'  },
  { utterance: '환불 정책이 어떻게 되나요?',     expectedType: 'simple'  },
  { utterance: '담당 선생님과 직접 얘기하고 싶어요', expectedType: 'complex' },
  { utterance: '지난달 결제가 이중으로 됐어요',   expectedType: 'complex' },
  { utterance: '선생님 수업 방식이 마음에 안 들어요', expectedType: 'complex' },
];

const MOCK_USER_ID = 'test_user_001';

let passCount = 0;
let failCount = 0;

console.log('=== AI 행정실 전체 플로우 통합 테스트 ===');
console.log(`이관 알림 실제 발송: ${SEND_REAL_ALERT ? '✅ 활성화 (--send-alert)' : '⏭️  건너뜀 (기본값)'}`);
console.log(DIVIDER);

for (const tc of TEST_CASES) {
  console.log(`\n▶ 입력: "${tc.utterance}"`);

  // ── Step 1: Intent 분류 ────────────────────────────
  const intent = await classifyIntent(tc.utterance);
  const typeMatch = intent.type === tc.expectedType;
  typeMatch ? passCount++ : failCount++;

  console.log(`  [1] Intent: type=${intent.type} | category=${intent.category} | confidence=${intent.confidence}`);
  console.log(`      판정: ${typeMatch ? '✅ 예상 일치' : `❌ 예상=${tc.expectedType}`}`);

  // ── Step 2a: 복잡 문의 분기 ────────────────────────
  if (intent.type === 'complex') {
    console.log('  [2] 분기: complex → 이관 처리');

    if (SEND_REAL_ALERT) {
      const alertResult = await sendAlert(tc.utterance, intent, MOCK_USER_ID);
      console.log(`  [3] 이관 알림 결과:`, JSON.stringify(alertResult));
    } else {
      console.log('  [3] 이관 알림: 시뮬레이션 (실제 미발송)');
    }

    const kakaoResponse = buildWaitingResponse();
    console.log('  [4] 카카오 응답 포맷:');
    console.log('     ', JSON.stringify(kakaoResponse.template.outputs[0].simpleText.text));
    console.log('      버튼:', kakaoResponse.template.quickReplies.map(q => q.label).join(', '));
    continue;
  }

  // ── Step 2b: 단순 문의 분기 ────────────────────────
  console.log('  [2] 분기: simple → 자동 답변');

  const context = await getRelevantContext(intent.category, tc.utterance);
  const contextLines = context.split('\n');
  console.log(`  [3] 컨텍스트 조회: ${contextLines.length}건`);
  contextLines.forEach(l => console.log(`       • ${l.slice(0, 60)}${l.length > 60 ? '…' : ''}`));

  const answer = await generateAnswer(tc.utterance, context);
  if (answer) {
    console.log(`  [4] GPT 답변: "${answer}"`);
  } else {
    console.log('  [4] GPT 답변 실패 → 폴백 메시지 사용');
  }

  const kakaoResponse = buildSimpleResponse(answer || buildWaitingResponse().template.outputs[0].simpleText.text);
  console.log('  [5] 카카오 응답 포맷:');
  console.log('      버튼:', kakaoResponse.template.quickReplies.map(q => q.label).join(', '));
}

console.log(`\n${DIVIDER}`);
console.log(`=== 결과: ${passCount}/${TEST_CASES.length} 통과 | 실패 ${failCount}건 ===`);

if (!SEND_REAL_ALERT) {
  console.log('\n💡 실제 이관 알림(이메일/슬랙)을 테스트하려면:');
  console.log('   node scripts/test-flow.js --send-alert');
}

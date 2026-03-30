/**
 * Webhook 엔드포인트 직접 HTTP 테스트 (UTF-8 안전)
 * 실행: node scripts/test-webhook.js
 */
import 'dotenv/config';

const BASE_URL = `http://localhost:${process.env.PORT || 3000}`;

const CASES = [
  { num: 1, utterance: '초등 3학년 수강료가 얼마예요?', userId: 'test_u001' },
  { num: 2, utterance: '환불하고 싶어요',               userId: 'test_u002' },
  { num: 3, utterance: '시간표 알려주세요',              userId: 'test_u003' },
];

async function sendWebhook(utterance, userId) {
  const res = await fetch(`${BASE_URL}/webhook/kakao`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      userRequest: {
        utterance,
        user: { id: userId },
      },
    }),
  });
  return res.json();
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

console.log('=== Webhook 엔드투엔드 테스트 ===\n');

for (const tc of CASES) {
  console.log(`── [${tc.num}] "${tc.utterance}"`);

  let result;
  try {
    result = await sendWebhook(tc.utterance, tc.userId);
  } catch (err) {
    console.error(`  ❌ 요청 실패: ${err.message}\n`);
    continue;
  }

  const text  = result.template?.outputs?.[0]?.simpleText?.text ?? JSON.stringify(result);
  const btns  = result.template?.quickReplies?.map(q => q.label).join(' | ') ?? '없음';
  const isWaiting = text.includes('담당 선생님이 확인');

  console.log(`  답변: ${text}`);
  console.log(`  버튼: [${btns}]`);
  console.log(`  판정: ${isWaiting ? '🔄 이관/폴백' : '✅ 자동 답변'}\n`);

  if (tc.num < CASES.length) {
    process.stdout.write('  (25초 대기...) ');
    await sleep(25000);
    console.log('완료\n');
  }
}

// 최종 로그 통계 출력
const statsRes = await fetch(`${BASE_URL}/admin/api/stats`);
const stats = await statsRes.json();
console.log('=== 최종 통계 ===');
console.log(`  총 문의: ${stats.total}건 | 자동 답변: ${stats.answered} | 이관: ${stats.escalated} | 폴백: ${stats.unanswered - stats.escalated}`);
console.log(`  단순 비율: ${stats.simpleRatio}% | 복잡 비율: ${stats.complexRatio}%`);

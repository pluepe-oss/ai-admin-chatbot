import { Router } from 'express';
import { classifyIntent, generateAnswer } from '../services/gptService.js';
import { getRelevantContext } from '../services/sheetService.js';
import { buildSimpleResponse, buildWaitingResponse } from '../services/kakaoService.js';
import { sendAlert } from '../services/alertService.js';
import { appendLog } from '../services/logService.js';

const router = Router();

/**
 * POST /webhook/kakao
 *
 * 카카오 오픈빌더 스킬 서버 요청/응답 형식 준수
 * 요청: { intent, userRequest: { utterance, user: { id } }, bot }
 * 응답: { version: "2.0", template: { outputs: [{ simpleText: { text } }] } }
 *
 * 전체 처리 흐름:
 *   classifyIntent → (simple) getRelevantContext → generateAnswer → 카카오 응답
 *                 → (complex) sendAlert(비동기) → 대기 안내 응답
 *   → 모든 경우 appendLog 기록
 */
router.post('/kakao', async (req, res) => {
  const body = req.body;
  const utterance = body?.userRequest?.utterance?.trim();
  const kakaoUserId = body?.userRequest?.user?.id;

  if (!utterance) {
    return res.json(buildWaitingResponse());
  }

  console.log(`\n[Webhook] 수신 | 발화: "${utterance}" | userId: ${kakaoUserId || '알 수 없음'}`);

  // ── 1. Intent 분류 ────────────────────────────────────
  let intent;
  try {
    intent = await classifyIntent(utterance);
  } catch (err) {
    console.error('[Webhook] 분류 오류:', err.message);
    appendLog({ utterance, type: 'unknown', category: '기타', confidence: 0, status: 'fallback', kakaoUserId });
    return res.json(buildWaitingResponse());
  }

  console.log(`[Intent] type=${intent.type} | category=${intent.category} | confidence=${intent.confidence}`);

  // ── 2a. 복잡 문의 → 이관 알림 + 대기 안내 ──────────
  const waitingText = buildWaitingResponse().template.outputs[0].simpleText.text;

  if (intent.type === 'complex') {
    sendAlert(utterance, intent, kakaoUserId).catch((err) =>
      console.error('[Webhook] 이관 알림 오류:', err.message)
    );
    appendLog({ utterance, ...intent, status: 'escalated', answer: '이관 처리됨', kakaoUserId });

    console.log(`[Webhook] 이관 처리 → 담당자 알림 발송 중`);
    return res.json(buildWaitingResponse());
  }

  // ── 2b. 단순 문의 → 컨텍스트 조회 → 답변 생성 ──────
  let answer;
  try {
    const context = await getRelevantContext(intent.category, utterance);
    answer = await generateAnswer(utterance, context);
  } catch (err) {
    console.error('[Webhook] 답변 생성 오류:', err.message);
  }

  if (!answer) {
    appendLog({ utterance, ...intent, status: 'fallback', answer: waitingText, kakaoUserId });
    return res.json(buildWaitingResponse());
  }

  appendLog({ utterance, ...intent, status: 'answered', answer, kakaoUserId });
  console.log(`[Webhook] 자동 답변 전송`);
  return res.json(buildSimpleResponse(answer));
});

export default router;

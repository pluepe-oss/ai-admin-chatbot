import { Router } from 'express';
import { verifyKakaoHmac } from '../middleware/hmac.js';
import { classifyIntent, generateAnswer } from '../services/gptService.js';
import { getRelevantContext } from '../services/sheetService.js';
import { buildSimpleResponse, buildWaitingResponse } from '../services/kakaoService.js';
import { sendAlert } from '../services/alertService.js';
import { appendLog } from '../services/logService.js';

const router = Router();

/**
 * POST /webhook/kakao
 *
 * 전체 처리 흐름:
 *   HMAC 검증 → classifyIntent → (simple) getRelevantContext → generateAnswer → 카카오 응답
 *                              → (complex) sendAlert(비동기) → 대기 안내 응답
 *   → 모든 경우 appendLog 기록
 */
router.post('/kakao', verifyKakaoHmac, async (req, res) => {
  const body = req.body;
  const utterance = body?.userRequest?.utterance?.trim();
  const kakaoUserId = body?.userRequest?.user?.id;

  if (!utterance) {
    return res.status(400).json({ error: '사용자 발화(utterance)가 없습니다.' });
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

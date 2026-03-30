import crypto from 'crypto';
import { config } from '../config/env.js';

/**
 * 카카오 Webhook HMAC-SHA256 서명 검증 미들웨어
 * 카카오는 X-Kakao-Signature 헤더에 hex 인코딩된 HMAC-SHA256 값을 전송
 */
export function verifyKakaoHmac(req, res, next) {
  const signature = req.headers['x-kakao-signature'];

  // KAKAO_CHANNEL_SECRET 미설정 시 개발 환경으로 간주하고 건너뜀
  if (!config.kakao.channelSecret) {
    console.warn('[HMAC] KAKAO_CHANNEL_SECRET 미설정 — 서명 검증 건너뜀 (개발 환경)');
    return next();
  }

  if (!signature) {
    return res.status(401).json({ error: 'X-Kakao-Signature 헤더 없음' });
  }

  if (!req.rawBody) {
    console.error('[HMAC] rawBody 없음 — express.json verify 설정 확인 필요');
    return res.status(500).json({ error: '서버 설정 오류' });
  }

  const expected = crypto
    .createHmac('sha256', config.kakao.channelSecret)
    .update(req.rawBody)
    .digest('hex');

  if (signature !== expected) {
    console.warn(`[HMAC] 서명 불일치 — received: ${signature}, expected: ${expected}`);
    return res.status(401).json({ error: '서명 불일치' });
  }

  next();
}

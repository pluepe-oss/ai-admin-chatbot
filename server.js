import 'dotenv/config';
import express from 'express';
import { config } from './src/config/env.js';
import webhookRouter from './src/routes/webhook.js';
import adminRouter from './src/routes/admin.js';

const app = express();

// rawBody 캡처 — HMAC-SHA256 서명 검증에 필요
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);

// 헬스 체크
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'AI 행정실 챗봇',
  });
});

// 임시 GPT 연결 진단 엔드포인트 (진단 후 삭제 예정)
app.get('/debug/gpt', async (req, res) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.json({ ok: false, reason: 'OPENAI_API_KEY 환경변수 없음' });
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: '안녕' }],
        max_tokens: 10,
      }),
    });
    const data = await response.json();
    if (data.error) {
      return res.json({ ok: false, reason: data.error.message, keyPrefix: apiKey.slice(0, 12) + '...' });
    }
    return res.json({ ok: true, reply: data.choices[0].message.content, keyPrefix: apiKey.slice(0, 12) + '...' });
  } catch (err) {
    return res.json({ ok: false, reason: err.message, keyPrefix: apiKey.slice(0, 12) + '...' });
  }
});

// 카카오 Webhook
app.use('/webhook', webhookRouter);

// 관리자 대시보드
app.use('/admin', adminRouter);

app.listen(config.port, () => {
  console.log(`AI 행정실 챗봇 서버 실행 중 → http://localhost:${config.port}`);
  console.log(`헬스 체크        → http://localhost:${config.port}/health`);
  console.log(`카카오 Webhook   → POST http://localhost:${config.port}/webhook/kakao`);
  console.log(`관리자 대시보드  → http://localhost:${config.port}/admin`);
});

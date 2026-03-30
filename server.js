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

import nodemailer from 'nodemailer';
import { config } from '../config/env.js';

// ── 이메일 알림 ───────────────────────────────────────────
function buildEmailContent(utterance, intent, kakaoUserId) {
  const subject = `[AI 행정실] 이관 문의 — ${intent.category} (${new Date().toLocaleString('ko-KR')})`;
  const html = `
<h2>📋 수강 문의 이관 알림</h2>
<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;font-family:sans-serif;">
  <tr><th>항목</th><th>내용</th></tr>
  <tr><td>사용자 발화</td><td><b>${utterance}</b></td></tr>
  <tr><td>카테고리</td><td>${intent.category}</td></tr>
  <tr><td>분류</td><td>${intent.type} (confidence: ${intent.confidence})</td></tr>
  <tr><td>카카오 사용자 ID</td><td>${kakaoUserId || '알 수 없음'}</td></tr>
  <tr><td>수신 시각</td><td>${new Date().toLocaleString('ko-KR')}</td></tr>
</table>
<p style="color:#888;font-size:12px;margin-top:16px;">AI 행정실 챗봇 자동 발송</p>
  `.trim();

  return { subject, html };
}

async function sendEmailAlert(utterance, intent, kakaoUserId) {
  const { gmail, alert } = config;

  if (!gmail.user || !gmail.appPassword || !alert.email) {
    console.warn('[Alert] 이메일 설정 미완료 — GMAIL_USER, GMAIL_APP_PASSWORD, ALERT_EMAIL 확인');
    return { ok: false, reason: '이메일 설정 미완료' };
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: gmail.user,
      pass: gmail.appPassword,
    },
  });

  const { subject, html } = buildEmailContent(utterance, intent, kakaoUserId);

  await transporter.sendMail({
    from: `"AI 행정실 봇" <${gmail.user}>`,
    to: alert.email,
    subject,
    html,
  });

  console.log(`[Alert] 이메일 전송 완료 → ${alert.email}`);
  return { ok: true, channel: 'email' };
}

// ── 슬랙 알림 ────────────────────────────────────────────
async function sendSlackAlert(utterance, intent, kakaoUserId) {
  const webhookUrl = config.alert.slackWebhookUrl;
  if (!webhookUrl) {
    console.warn('[Alert] SLACK_WEBHOOK_URL 미설정 — 슬랙 알림 건너뜀');
    return { ok: false, reason: 'SLACK_WEBHOOK_URL 미설정' };
  }

  const payload = {
    text: '📌 *수강 문의 이관 알림*',
    attachments: [
      {
        color: '#e74c3c',
        fields: [
          { title: '사용자 발화',    value: utterance,            short: false },
          { title: '카테고리',       value: intent.category,      short: true },
          { title: 'Confidence',     value: String(intent.confidence), short: true },
          { title: '카카오 사용자',  value: kakaoUserId || '알 수 없음', short: true },
          { title: '수신 시각',      value: new Date().toLocaleString('ko-KR'), short: true },
        ],
        footer: 'AI 행정실 챗봇',
      },
    ],
  };

  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Slack 응답 오류: ${res.status} ${text}`);
  }

  console.log('[Alert] 슬랙 알림 전송 완료');
  return { ok: true, channel: 'slack' };
}

// ── 통합 발송 (설정된 채널 모두 시도) ───────────────────
/**
 * 이관 알림 발송 — 이메일·슬랙 중 설정된 채널에 모두 전송
 * @param {string} utterance
 * @param {{ type, category, confidence }} intent
 * @param {string} [kakaoUserId]
 * @returns {Promise<{ email?: object, slack?: object }>}
 */
export async function sendAlert(utterance, intent, kakaoUserId) {
  const results = await Promise.allSettled([
    sendEmailAlert(utterance, intent, kakaoUserId),
    sendSlackAlert(utterance, intent, kakaoUserId),
  ]);

  const [emailResult, slackResult] = results;

  if (emailResult.status === 'rejected') {
    console.error('[Alert] 이메일 전송 실패:', emailResult.reason?.message);
  }
  if (slackResult.status === 'rejected') {
    console.error('[Alert] 슬랙 전송 실패:', slackResult.reason?.message);
  }

  return {
    email: emailResult.status === 'fulfilled' ? emailResult.value : { ok: false, reason: emailResult.reason?.message },
    slack: slackResult.status === 'fulfilled' ? slackResult.value : { ok: false, reason: slackResult.reason?.message },
  };
}

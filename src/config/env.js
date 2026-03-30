import 'dotenv/config';

export const config = {
  port: process.env.PORT || 3000,
  openai: {
    apiKey: process.env.OPENAI_API_KEY,
  },
  kakao: {
    channelSecret: process.env.KAKAO_CHANNEL_SECRET,
    accessToken: process.env.KAKAO_CHANNEL_ACCESS_TOKEN,
  },
  google: {
    serviceAccountKey: process.env.GOOGLE_SERVICE_ACCOUNT_JSON,
    sheetId: process.env.GOOGLE_SHEET_ID,
  },
  adminToken: process.env.ADMIN_TOKEN || '',
  gmail: {
    user: process.env.GMAIL_USER,
    appPassword: process.env.GMAIL_APP_PASSWORD,
  },
  alert: {
    slackWebhookUrl: process.env.SLACK_WEBHOOK_URL,
    email: process.env.ALERT_EMAIL,
  },
};

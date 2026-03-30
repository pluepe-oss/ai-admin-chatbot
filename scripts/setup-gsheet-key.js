/**
 * Google 서비스 계정 JSON → Base64 변환 후 .env에 자동 저장
 * 실행: node scripts/setup-gsheet-key.js
 */
import { readFileSync, writeFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT      = join(__dirname, '..');
const DOWNLOADS = 'C:/Users/song/Downloads';

// 1. 파일 찾기
const files = readdirSync(DOWNLOADS).filter(f => f.startsWith('ai-admin-chatbot-') && f.endsWith('.json'));
if (files.length === 0) {
  console.error('❌ 다운로드 폴더에 ai-admin-chatbot-*.json 파일이 없습니다.');
  process.exit(1);
}
const jsonPath = join(DOWNLOADS, files[0]);
console.log('✅ 파일 발견:', jsonPath);

// 2. JSON 읽기 및 검증
const parsed = JSON.parse(readFileSync(jsonPath, 'utf-8'));
if (parsed.type !== 'service_account') {
  console.error('❌ 서비스 계정 JSON 파일이 아닙니다. type:', parsed.type);
  process.exit(1);
}
console.log('✅ JSON 파일 확인');
console.log('   project_id:  ', parsed.project_id);
console.log('   client_email:', parsed.client_email);

// 3. Base64 인코딩 (한 줄)
const encoded = Buffer.from(JSON.stringify(parsed)).toString('base64');
console.log('\n✅ Base64 인코딩 완료 —', encoded.length, 'chars');

// 4. .env 업데이트
const envPath = join(ROOT, '.env');
let env = readFileSync(envPath, 'utf-8');

if (/^GOOGLE_SERVICE_ACCOUNT_JSON=.*$/m.test(env)) {
  env = env.replace(/^GOOGLE_SERVICE_ACCOUNT_JSON=.*$/m, `GOOGLE_SERVICE_ACCOUNT_JSON=${encoded}`);
} else {
  env += `\nGOOGLE_SERVICE_ACCOUNT_JSON=${encoded}\n`;
}
writeFileSync(envPath, env, 'utf-8');
console.log('✅ .env 저장 완료');

// 5. 복원 검증
const saved    = readFileSync(envPath, 'utf-8').match(/^GOOGLE_SERVICE_ACCOUNT_JSON=(.+)$/m)?.[1] ?? '';
const restored = JSON.parse(Buffer.from(saved, 'base64').toString('utf-8'));

if (restored.client_email !== parsed.client_email) {
  console.error('❌ 복원 검증 실패 — 저장된 값이 원본과 다릅니다.');
  process.exit(1);
}
console.log('\n✅ 복원 검증 통과');
console.log('   project_id:  ', restored.project_id);
console.log('   client_email:', restored.client_email);
console.log('\n🎉 완료! 서버를 재시작하면 Google Sheets 연동이 활성화됩니다.');

# AI 행정실 챗봇

교육 기관(1인 강사·학원·이러닝)을 위한 수강 문의 자동 응대 챗봇.
카카오톡 채널로 들어온 문의를 GPT-4o-mini로 분류하고, 단순 문의는 즉시 자동 응답, 복잡한 문의는 담당자에게 이관합니다.

---

## 아키텍처

```
카카오 채널 → Webhook → HMAC 검증 → GPT 분류
                                       ├─ simple  → Google Sheets RAG → GPT 답변 → 카카오 자동 응답
                                       └─ complex → 이메일/슬랙 이관 알림 → 대기 안내
```

---

## 로컬 실행

### 1. 사전 요구 사항

- Node.js 18 이상
- OpenAI API 키

### 2. 설치

```bash
git clone <repo-url>
cd ai-admin-chatbot
npm install
cp .env.example .env
```

### 3. 환경 변수 설정

`.env` 파일을 열고 필수 값을 입력합니다.

```env
OPENAI_API_KEY=sk-...          # 필수
PORT=3000                      # 선택 (기본 3000)
```

나머지 항목(카카오, Google Sheets, 알림)은 해당 기능 사용 시 추가합니다.

### 4. 서버 시작

```bash
node server.js
# 또는 파일 변경 감지 모드
npm run dev
```

접속 확인:
- 헬스 체크: `http://localhost:3000/health`
- 관리자 대시보드: `http://localhost:3000/admin`

---

## 카카오 채널 Webhook 등록

1. [카카오 비즈니스](https://business.kakao.com) 로그인 → 채널 관리자 센터
2. **채널 홈 → 챗봇 → 스킬 서버 설정**
3. 스킬 서버 URL 입력:
   ```
   https://<배포 도메인>/webhook/kakao
   ```
4. **검증** 버튼 클릭 후 저장

> 로컬 테스트 시: [ngrok](https://ngrok.com) 으로 터널 생성 후 URL 사용
> ```bash
> ngrok http 3000
> # Forwarding 주소를 Webhook URL로 등록
> ```

5. `.env`에 카카오 시크릿 설정:
   ```env
   KAKAO_CHANNEL_SECRET=<채널 시크릿>
   KAKAO_CHANNEL_ACCESS_TOKEN=<발신용 토큰>
   ```

---

## Google Sheets 지식 베이스 연동

### 시트 구조

| A: 카테고리 | B: 키워드 | C: 답변 | D: 활성화여부 |
|------------|----------|--------|--------------|
| 수강료 | 수강료, 가격, 비용 | 기초 과정 월 12만 원… | TRUE |
| 시간표 | 시간표, 스케줄 | 평일반 월·수·금… | TRUE |

- **1행**: 헤더 (자동 건너뜀)
- **D열**: `TRUE` / `FALSE` (대소문자 무관, `1`, `예`, `y` 도 허용)

### 서비스 계정 설정

1. [Google Cloud Console](https://console.cloud.google.com) → 새 프로젝트 생성
2. **API 및 서비스 → Google Sheets API** 활성화
3. **서비스 계정 만들기** → JSON 키 다운로드
4. 스프레드시트 공유 → 서비스 계정 이메일에 **뷰어** 권한 부여
5. JSON 키를 Base64로 인코딩:
   ```bash
   base64 -i service-account.json | tr -d '\n'
   ```
6. `.env`에 설정:
   ```env
   GOOGLE_SERVICE_ACCOUNT_KEY=<Base64 인코딩된 JSON>
   GOOGLE_SHEET_ID=<스프레드시트 URL의 /d/ 뒤 ID>
   ```

> Google Sheets 미설정 시 `data/faq.json`을 자동 폴백으로 사용합니다.

---

## 이관 알림 설정

### Gmail SMTP

1. Google 계정 → **2단계 인증** 활성화
2. **앱 비밀번호** 생성 (메일 앱 선택)
3. `.env`에 설정:
   ```env
   GMAIL_USER=yourname@gmail.com
   GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx
   ALERT_EMAIL=manager@example.com
   ```

### Slack Webhook

1. [Slack API](https://api.slack.com/apps) → 앱 생성 → **Incoming Webhooks** 활성화
2. 채널 선택 후 Webhook URL 복사
3. `.env`에 설정:
   ```env
   SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
   ```

---

## Make.com 없이 직접 구동

이 프로젝트는 Make.com 없이 독립 실행이 가능합니다.

| 역할 | Make.com 사용 시 | 직접 구동 시 |
|------|----------------|-------------|
| Webhook 수신 | Make.com HTTP 모듈 | Express `/webhook/kakao` 직접 수신 |
| 카카오 응답 | Make.com 카카오 모듈 | 스킬 서버 응답 포맷으로 직접 반환 |
| 이관 알림 | Make.com 이메일/슬랙 모듈 | `alertService.js` 직접 처리 |

**직접 구동 시 필요 작업:**
1. 카카오 채널 → **스킬 서버** URL을 이 서버 주소로 직접 등록
2. Make.com 시나리오 비활성화 또는 삭제
3. 서버가 항상 켜져 있어야 하므로 Railway/Render 등 클라우드 배포 권장

---

## Railway 배포

### 첫 배포

```bash
# Railway CLI 설치
npm install -g @railway/cli

# 로그인
railway login

# 프로젝트 생성 및 배포
railway init
railway up
```

### 환경 변수 설정

```bash
railway variables set OPENAI_API_KEY=sk-...
railway variables set KAKAO_CHANNEL_SECRET=...
# 나머지 변수도 동일하게 설정
```

또는 Railway 대시보드 → **Variables** 탭에서 직접 입력.

### 배포 후 확인

```bash
railway logs        # 실시간 로그
railway status      # 배포 상태
```

> **주의**: Railway 무료 플랜은 월 500시간 제한. 상시 운영 시 유료 플랜 사용.
> **로그 파일(`data/logs.json`)은 재배포 시 초기화됩니다.** 영구 보존이 필요하면 Railway Volume 또는 외부 DB 연동을 권장합니다.

---

## 단위 테스트 스크립트

```bash
# GPT Intent 분류 테스트
node scripts/test-intent.js

# Google Sheets RAG 파이프라인 테스트
node scripts/test-rag.js

# 전체 플로우 통합 테스트 (이관 알림 실제 발송)
node scripts/test-flow.js --send-alert
```

---

## 비용 예측 (월 500건 기준)

| 항목 | 비용 |
|------|------|
| OpenAI gpt-4o-mini | ~3,000원 |
| Railway Starter | $5 (약 7,000원) |
| Make.com Free Tier | 0원 (1,000 오퍼레이션 이내) |
| **합계** | **~1만 원** |

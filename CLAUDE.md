# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트 개요

**AI 행정실** — 교육 기관(1인 강사·학원·이러닝)을 위한 수강 문의 자동 응대 챗봇.
카카오톡 채널로 들어온 문의를 GPT-4o-mini로 분류하고, 단순 문의는 즉시 자동 응답, 복잡한 문의는 담당자에게 이관한다.

PRD 원본: `docs/PRD_ai-admin-chatbot_v1.0.docx`

## 기술 스택

| 역할 | 기술 |
|------|------|
| 백엔드 서버 | Node.js + Express (port 3000) |
| AI 엔진 | OpenAI API (gpt-4o-mini) |
| 워크플로우 자동화 | Make.com (No-code) |
| 고객 접점 | 카카오 비즈니스 채널 API |
| 지식 베이스 | Google Sheets API v4 |
| 이관 알림 | Gmail / Slack Webhook |

## 디렉토리 구조 (구현 목표)

```
/src
  /routes      # Express 라우터 (webhook.js 등)
  /services    # gptService.js, sheetService.js, kakaoService.js
  /config      # 환경 설정
/data
  faq.json     # 기본 FAQ 샘플 (Google Sheets 연동 전 로컬 대체)
server.js      # 엔트리포인트 (Express)
.env           # 환경 변수 (절대 커밋 금지)
```

## 환경 변수 (.env)

```
OPENAI_API_KEY=
KAKAO_CHANNEL_SECRET=       # HMAC-SHA256 서명 검증용
KAKAO_CHANNEL_ACCESS_TOKEN= # 채널 메시지 발신용
GOOGLE_SERVICE_ACCOUNT_KEY= # JSON 키 (Base64 인코딩 권장)
GOOGLE_SHEET_ID=            # 지식 베이스 스프레드시트 ID
SLACK_WEBHOOK_URL=          # 이관 알림용 (선택)
ALERT_EMAIL=                # 이관 알림 수신 이메일 (선택)
```

## 핵심 로직

### Intent 분류 JSON 스펙

GPT 응답은 반드시 아래 JSON 구조를 따른다:

```json
{
  "type": "simple" | "complex",
  "category": "수강료 | 시간표 | 위치 | 환불 | 기타",
  "confidence": 0.0
}
```

- `confidence < 0.6` → 무조건 `complex`로 처리 (보수 운영 원칙)

### 분기 처리 흐름

```
카카오 Webhook → HMAC 검증 → Google Sheets 컨텍스트 조회(5분 캐시)
  → GPT Intent 분류
    ├─ simple  → 카카오 자동 답변 (3문장 이내 + 빠른 버튼)
    └─ complex → 담당자 이메일/슬랙 알림 + 사용자 대기 안내
  → 구글 시트 로그 append
```

### Webhook 보안

카카오 Webhook 수신 시 반드시 `HMAC-SHA256` 서명 검증 미들웨어를 적용한다.

### 폴백 메시지 (변경 금지)

AI 답변 불가 시 아래 고정 문구 출력:

```
안녕하세요! 😊 담당 선생님이 확인 후 빠르게 연락드리겠습니다.
📞 직접 문의: 010-XXXX-XXXX (운영 시간 09:00~18:00)
```

## 구현 단계 (로드맵)

| Step | 작업 | 핵심 산출물 |
|------|------|-------------|
| 1 | 프로젝트 초기화 | `server.js`, 디렉토리 구조, `.env.example` |
| 2 | Webhook + Intent 분류 | `routes/webhook.js`, `services/gptService.js` |
| 3 | Google Sheets RAG 연동 | `services/sheetService.js` (5분 캐시) |
| 4 | 카카오 응답 + 이관 알림 | `services/kakaoService.js`, 알림 모듈 |
| 5 | 관리자 대시보드 + 배포 | `admin.html`, `Dockerfile`, Railway 배포 |

## 로컬 실행

```bash
npm install
cp .env.example .env   # API 키 입력 후
node server.js         # http://localhost:3000
```

Make.com 없이 단독 테스트 시: `src/services/` 각 서비스를 직접 호출하는 단위 테스트 스크립트 작성 권장.

## 비용 제약

- OpenAI: `gpt-4o-mini` 고정 사용 (비용 최소화)
- Make.com: Free Tier (월 1,000 오퍼레이션) 내 운영. 초과 시 Node.js 서버 직접 구동으로 전환
- 월 운영비 목표: 3만 원 이하 (문의 500건/월 기준)

## Google Sheets 지식 베이스 구조

시트 컬럼: `카테고리 | 키워드 | 답변 | 활성화여부`
- 운영자가 직접 수정 → 최대 5분 내 자동 반영 (캐시 갱신)
- GPT System Prompt 하단에 컨텍스트로 주입

/**
 * 카카오 챗봇 스킬 서버 응답 포맷 빌더
 *
 * 카카오 스킬 서버는 POST 요청에 대해 아래 JSON 구조를 반환해야 함:
 * https://i.kakao.com/docs/skill-response-format
 */

// 모든 단순 답변에 공통으로 붙는 빠른 답장 버튼
const DEFAULT_QUICK_REPLIES = [
  {
    label: '수강 신청',
    action: 'message',
    messageText: '수강 신청 방법 알려주세요',
  },
  {
    label: '시간표 보기',
    action: 'message',
    messageText: '수업 시간표 알려주세요',
  },
  {
    label: '전화 문의',
    action: 'message',
    messageText: '전화로 문의하고 싶어요',
  },
];

/**
 * 단순 답변 스킬 응답 빌드 (텍스트 + 빠른 답장 버튼)
 * @param {string} text        - GPT가 생성한 답변 텍스트
 * @param {Array}  [quickReplies] - 기본값: DEFAULT_QUICK_REPLIES
 * @returns {object} 카카오 스킬 응답 JSON
 */
export function buildSimpleResponse(text, quickReplies = DEFAULT_QUICK_REPLIES) {
  return {
    version: '2.0',
    template: {
      outputs: [
        {
          simpleText: { text },
        },
      ],
      quickReplies,
    },
  };
}

/**
 * 복잡 문의 대기 안내 스킬 응답 빌드
 * CLAUDE.md 폴백 메시지 고정 사용
 * @returns {object} 카카오 스킬 응답 JSON
 */
export function buildWaitingResponse() {
  const text =
    '안녕하세요! 😊 담당 선생님이 확인 후 빠르게 연락드리겠습니다.\n📞 직접 문의: 010-XXXX-XXXX (운영 시간 09:00~18:00)';

  return {
    version: '2.0',
    template: {
      outputs: [
        {
          simpleText: { text },
        },
      ],
      // 복잡 문의 대기 중에는 전화 문의 버튼만 노출
      quickReplies: [
        {
          label: '전화 문의',
          action: 'message',
          messageText: '전화로 문의하고 싶어요',
        },
      ],
    },
  };
}

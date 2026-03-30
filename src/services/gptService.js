import OpenAI from 'openai';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { config } from '../config/env.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const faq = JSON.parse(
  readFileSync(join(__dirname, '../../data/faq.json'), 'utf-8')
);

const client = new OpenAI({ apiKey: config.openai.apiKey });

// classifyIntent용 기본 컨텍스트 — 로컬 faq.json 기반 (정적)
const CLASSIFY_FAQ_CONTEXT = faq
  .filter((f) => f.active)
  .map((f) => `[${f.category}] 키워드: ${f.keyword.join(', ')}\n답변: ${f.answer}`)
  .join('\n\n');

const CLASSIFY_SYSTEM_PROMPT = `당신은 교육 기관의 수강 문의 분류 AI입니다.
사용자 메시지를 분석하여 아래 JSON만 반환하세요. 다른 텍스트는 절대 포함하지 마세요.

{"type":"simple","category":"수강료","confidence":0.95}

필드 규칙:
- type: "simple" 또는 "complex"
- category: "수강료" | "시간표" | "위치" | "환불" | "기타" 중 하나
- confidence: 0.0 ~ 1.0 (분류 확신도)

분류 기준:
- simple: FAQ만으로 즉시 답변 가능한 단순 문의 (confidence >= 0.6 필수)
- complex: 개인 상황·계약 분쟁·불만·복합 문의, 또는 confidence < 0.6이면 무조건 complex

현재 FAQ 컨텍스트:
${CLASSIFY_FAQ_CONTEXT}`;

/**
 * 사용자 메시지를 분류하여 Intent JSON 반환
 * @param {string} userMessage
 * @returns {{ type: 'simple'|'complex', category: string, confidence: number }}
 */
export async function classifyIntent(userMessage) {
  let raw;
  try {
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: CLASSIFY_SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ],
      temperature: 0,
      max_tokens: 100,
    });
    raw = response.choices[0].message.content.trim();
  } catch (err) {
    console.error('[GPT] API 호출 실패:', err.message);
    return { type: 'complex', category: '기타', confidence: 0 };
  }

  let intent;
  try {
    intent = JSON.parse(raw);
  } catch {
    console.error('[GPT] JSON 파싱 실패 — 원문:', raw);
    return { type: 'complex', category: '기타', confidence: 0 };
  }

  // 보수 운영 원칙: confidence < 0.6 이면 무조건 complex
  if (intent.confidence < 0.6) {
    intent.type = 'complex';
  }

  return intent;
}

/**
 * Google Sheets 컨텍스트를 주입하여 사용자 질문에 대한 답변 생성
 * @param {string} utterance - 사용자 발화 원문
 * @param {string} context   - sheetService.getRelevantContext() 반환값
 * @returns {Promise<string|null>} 답변 문자열, 실패 시 null
 */
export async function generateAnswer(utterance, context) {
  const systemPrompt = `당신은 교육 기관의 친절한 수강 문의 상담 AI입니다.
아래 FAQ 정보를 바탕으로 사용자 질문에 3문장 이내로 간결하게 답변하세요.
답변은 자연스럽고 친근한 말투로, 이모지를 1~2개 사용하세요.
FAQ에 없는 내용은 추측하지 말고 "담당 선생님께 확인 후 안내드리겠습니다"로 마무리하세요.

FAQ 정보:
${context}`;

  try {
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: utterance },
      ],
      temperature: 0.3,
      max_tokens: 300,
    });
    return response.choices[0].message.content.trim();
  } catch (err) {
    console.error('[GPT] generateAnswer 실패:', err.message);
    return null;
  }
}

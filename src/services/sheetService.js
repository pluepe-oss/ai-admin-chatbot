import { google } from 'googleapis';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { config } from '../config/env.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

// ── 5분 캐시 ──────────────────────────────────────────────
const CACHE_TTL_MS = 5 * 60 * 1000;
let cache = { rows: [], fetchedAt: 0 };

// ── Google Auth 클라이언트 생성 ──────────────────────────
function buildAuthClient() {
  const raw = config.google.serviceAccountKey;
  // Base64 인코딩된 JSON 또는 JSON 문자열 모두 허용
  let credentials;
  try {
    credentials = JSON.parse(Buffer.from(raw, 'base64').toString('utf-8'));
  } catch {
    credentials = JSON.parse(raw);
  }
  return new google.auth.GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
  });
}

// ── Google Sheets에서 전체 행 조회 ──────────────────────
async function fetchFromSheet() {
  const auth = buildAuthClient();
  const sheets = google.sheets({ version: 'v4', auth });

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: config.google.sheetId,
    range: '시트1!A2:D', // 헤더(1행) 제외: 카테고리 | 키워드 | 답변내용 | 활성화여부(선택)
  });

  const values = res.data.values || [];
  return values
    .filter((row) => {
      // D열(활성화여부)이 있으면 검사, 없으면 전체 활성으로 간주
      if (row.length < 4) return true;
      const active = (row[3] || '').toString().toLowerCase();
      return active === '' || active === 'true' || active === '1' || active === '예' || active === 'y';
    })
    .map((row) => ({
      category: (row[0] || '').trim(),
      keyword:  (row[1] || '').trim(),
      answer:   (row[2] || '').trim(),
    }))
    .filter((r) => r.category && r.answer);
}

// ── 로컬 faq.json 폴백 ──────────────────────────────────
function loadLocalFaq() {
  const faq = JSON.parse(
    readFileSync(join(__dirname, '../../data/faq.json'), 'utf-8')
  );
  return faq
    .filter((f) => f.active)
    .map((f) => ({
      category: f.category,
      keyword:  f.keyword.join(', '),
      answer:   f.answer,
    }));
}

// ── 캐시 적용 통합 조회 ─────────────────────────────────
export async function getAllRows() {
  const now = Date.now();

  // 캐시 유효하면 즉시 반환
  if (cache.rows.length > 0 && now - cache.fetchedAt < CACHE_TTL_MS) {
    return cache.rows;
  }

  // Google Sheets 설정이 없으면 로컬 FAQ 사용
  if (!config.google.sheetId || !config.google.serviceAccountKey) {
    console.warn('[Sheet] Google Sheets 미설정 — 로컬 faq.json 사용');
    const rows = loadLocalFaq();
    cache = { rows, fetchedAt: now };
    return rows;
  }

  try {
    const rows = await fetchFromSheet();
    cache = { rows, fetchedAt: now };
    console.log(`[Sheet] 데이터 갱신 완료 — ${rows.length}건 로드 (캐시 5분)`);
    return rows;
  } catch (err) {
    console.error('[Sheet] Google Sheets 조회 실패, 로컬 FAQ 폴백:', err.message);
    // 기존 캐시가 있으면 유지, 없으면 로컬 FAQ
    if (cache.rows.length > 0) return cache.rows;
    const rows = loadLocalFaq();
    cache = { rows, fetchedAt: now };
    return rows;
  }
}

/**
 * category + utterance 기반으로 관련 FAQ 컨텍스트 문자열 반환
 * @param {string} category  - classifyIntent가 반환한 카테고리
 * @param {string} utterance - 사용자 발화 원문
 * @returns {Promise<string>} GPT System Prompt에 주입할 컨텍스트 블록
 */
export async function getRelevantContext(category, utterance) {
  const rows = await getAllRows();

  // 1순위: 같은 카테고리 행
  const byCat = rows.filter((r) => r.category === category);

  // 2순위: utterance에 키워드가 포함된 행
  const byKw = rows.filter((r) => {
    const keywords = r.keyword.split(/[,\s·]+/).map((k) => k.trim()).filter(Boolean);
    return keywords.some((kw) => utterance.includes(kw));
  });

  // 합치되 중복 제거 (카테고리 행 우선)
  const seen = new Set();
  const merged = [...byCat, ...byKw].filter((r) => {
    if (seen.has(r.answer)) return false;
    seen.add(r.answer);
    return true;
  });

  // 관련 행 없으면 전체 컨텍스트 (최대 8건)
  const source = merged.length > 0 ? merged : rows.slice(0, 8);

  return source
    .map((r) => `[${r.category}] ${r.answer}`)
    .join('\n');
}

/** 캐시 강제 초기화 (테스트용) */
export function clearCache() {
  cache = { rows: [], fetchedAt: 0 };
}

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import crypto from 'crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const LOG_PATH = join(__dirname, '../../data/logs.json');

// ── 파일 초기화 ──────────────────────────────────────────
function readLogs() {
  if (!existsSync(LOG_PATH)) return [];
  try {
    return JSON.parse(readFileSync(LOG_PATH, 'utf-8'));
  } catch {
    return [];
  }
}

function writeLogs(logs) {
  writeFileSync(LOG_PATH, JSON.stringify(logs, null, 2), 'utf-8');
}

// ── 공개 API ─────────────────────────────────────────────

/**
 * 문의 로그 1건 추가
 * @param {{ utterance, type, category, confidence, status, kakaoUserId }} entry
 *   status: 'answered' | 'escalated' | 'fallback'
 */
export function appendLog(entry) {
  try {
    const logs = readLogs();
    logs.push({
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      utterance: entry.utterance,
      type: entry.type,
      category: entry.category,
      confidence: entry.confidence ?? null,
      status: entry.status,
      answer: entry.answer || null,
      kakaoUserId: entry.kakaoUserId || null,
    });
    writeLogs(logs);
  } catch (err) {
    console.error('[Log] 로그 저장 실패:', err.message);
  }
}

/**
 * 최근 로그 N건 반환 (최신순)
 * @param {number} limit
 * @returns {Array}
 */
export function getLogs(limit = 50) {
  const logs = readLogs();
  return logs.slice(-limit).reverse();
}

/**
 * 오늘 날짜 기준 통계 반환
 * @returns {{ total, simple, complex, answered, escalated, fallback, unanswered }}
 */
export function getTodayStats() {
  const logs = readLogs();
  const todayPrefix = new Date().toISOString().slice(0, 10); // YYYY-MM-DD

  const today = logs.filter((l) => l.timestamp.startsWith(todayPrefix));

  const total     = today.length;
  const simple    = today.filter((l) => l.type === 'simple').length;
  const complex   = today.filter((l) => l.type === 'complex').length;
  const answered  = today.filter((l) => l.status === 'answered').length;
  const escalated = today.filter((l) => l.status === 'escalated').length;
  const fallback  = today.filter((l) => l.status === 'fallback').length;

  return {
    total,
    simple,
    complex,
    answered,
    escalated,
    // 미응대: fallback 처리 + 이관 후 아직 미처리(escalated)
    unanswered: fallback + escalated,
    simpleRatio: total > 0 ? Math.round((simple / total) * 100) : 0,
    complexRatio: total > 0 ? Math.round((complex / total) * 100) : 0,
  };
}

import { Router } from 'express';
import { getLogs, getTodayStats } from '../services/logService.js';
import { config } from '../config/env.js';

const router = Router();

// ── 간단한 토큰 인증 미들웨어 ──────────────────────────
function adminAuth(req, res, next) {
  const token = config.adminToken;
  if (!token) return next(); // 미설정 시 개발 모드로 허용

  const provided =
    req.query.token ||
    (req.headers.authorization || '').replace('Bearer ', '');

  if (provided !== token) {
    return res.status(401).send('Unauthorized');
  }
  next();
}

// ── API: 통계 ──────────────────────────────────────────
router.get('/api/stats', adminAuth, (req, res) => {
  res.json(getTodayStats());
});

// ── API: 최근 로그 ─────────────────────────────────────
router.get('/api/logs', adminAuth, (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '10', 10), 100);
  res.json(getLogs(limit));
});

// ── 대시보드 HTML ──────────────────────────────────────
router.get('/', adminAuth, (req, res) => {
  const tokenParam = config.adminToken ? `?token=${config.adminToken}` : '';
  res.send(buildDashboardHtml(tokenParam));
});

function buildDashboardHtml(tokenParam) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>AI 행정실 대시보드</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Segoe UI', -apple-system, sans-serif;
    background: #f0f2f5;
    color: #1a1a2e;
    min-height: 100vh;
  }
  header {
    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
    color: #fff;
    padding: 20px 32px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    box-shadow: 0 2px 8px rgba(0,0,0,.2);
  }
  header h1 { font-size: 1.4rem; font-weight: 700; letter-spacing: -0.5px; }
  header span { font-size: .8rem; opacity: .6; }
  .container { max-width: 1100px; margin: 0 auto; padding: 28px 20px; }

  /* 통계 카드 */
  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 28px; }
  .card {
    background: #fff;
    border-radius: 12px;
    padding: 20px 24px;
    box-shadow: 0 1px 4px rgba(0,0,0,.08);
    border-left: 4px solid transparent;
  }
  .card.blue   { border-color: #3b82f6; }
  .card.green  { border-color: #22c55e; }
  .card.orange { border-color: #f97316; }
  .card.red    { border-color: #ef4444; }
  .card-label { font-size: .78rem; color: #6b7280; font-weight: 500; text-transform: uppercase; letter-spacing: .5px; }
  .card-value { font-size: 2rem; font-weight: 700; margin: 6px 0 2px; }
  .card-sub   { font-size: .8rem; color: #9ca3af; }

  /* 로그 테이블 */
  .section-title {
    font-size: 1rem; font-weight: 600; margin-bottom: 14px;
    display: flex; align-items: center; justify-content: space-between;
  }
  .refresh-btn {
    font-size: .78rem; background: #3b82f6; color: #fff;
    border: none; border-radius: 6px; padding: 5px 12px;
    cursor: pointer; transition: background .15s;
  }
  .refresh-btn:hover { background: #2563eb; }
  .table-wrap { background: #fff; border-radius: 12px; box-shadow: 0 1px 4px rgba(0,0,0,.08); overflow: hidden; }
  table { width: 100%; border-collapse: collapse; font-size: .875rem; }
  thead tr { background: #f8fafc; }
  th { padding: 12px 16px; text-align: left; font-weight: 600; color: #374151; border-bottom: 1px solid #e5e7eb; }
  td { padding: 11px 16px; border-bottom: 1px solid #f3f4f6; color: #4b5563; }
  tr:last-child td { border-bottom: none; }
  tr:hover td { background: #fafafa; }
  .utterance-cell { max-width: 200px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  /* 답변 내용 셀 */
  .answer-cell {
    max-width: 260px;
  }
  .answer-preview {
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    max-width: 240px; display: block;
    color: #4b5563;
  }
  .answer-full {
    display: none;
    white-space: pre-wrap;
    word-break: break-word;
    color: #374151;
    background: #f8fafc;
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    padding: 8px 10px;
    margin-top: 6px;
    font-size: .82rem;
    line-height: 1.5;
  }
  .toggle-btn {
    font-size: .7rem; color: #3b82f6; background: none; border: none;
    cursor: pointer; padding: 2px 0; display: block; margin-top: 3px;
    text-decoration: underline;
  }
  .toggle-btn:hover { color: #1d4ed8; }
  .answer-escalated { color: #b45309; font-style: italic; }

  /* 배지 */
  .badge {
    display: inline-block; padding: 2px 8px; border-radius: 999px;
    font-size: .72rem; font-weight: 600;
  }
  .badge-simple   { background: #dcfce7; color: #16a34a; }
  .badge-complex  { background: #fee2e2; color: #dc2626; }
  .badge-answered  { background: #dbeafe; color: #1d4ed8; }
  .badge-escalated { background: #fef3c7; color: #b45309; }
  .badge-fallback  { background: #f3f4f6; color: #6b7280; }

  .empty { text-align: center; padding: 40px; color: #9ca3af; font-size: .9rem; }
  .last-updated { font-size: .75rem; color: #9ca3af; margin-top: 12px; text-align: right; }
</style>
</head>
<body>
<header>
  <h1>🏫 AI 행정실 대시보드</h1>
  <span id="clock"></span>
</header>

<div class="container">
  <div class="stats" id="stats">
    <div class="card blue">
      <div class="card-label">오늘 총 문의</div>
      <div class="card-value" id="stat-total">—</div>
      <div class="card-sub">건</div>
    </div>
    <div class="card green">
      <div class="card-label">자동 답변</div>
      <div class="card-value" id="stat-simple">—</div>
      <div class="card-sub" id="stat-simple-ratio">단순 문의 비율</div>
    </div>
    <div class="card orange">
      <div class="card-label">이관 처리</div>
      <div class="card-value" id="stat-escalated">—</div>
      <div class="card-sub" id="stat-complex-ratio">복잡 문의 비율</div>
    </div>
    <div class="card red">
      <div class="card-label">미응대</div>
      <div class="card-value" id="stat-unanswered">—</div>
      <div class="card-sub">폴백 + 이관 합계</div>
    </div>
  </div>

  <div class="section-title">
    <span>최근 문의 로그</span>
    <button class="refresh-btn" onclick="loadAll()">↻ 새로고침</button>
  </div>
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>시각</th>
          <th>발화</th>
          <th>유형</th>
          <th>카테고리</th>
          <th>처리 상태</th>
          <th>답변 내용</th>
          <th>확신도</th>
        </tr>
      </thead>
      <tbody id="log-body">
        <tr><td colspan="7" class="empty">로딩 중…</td></tr>
      </tbody>
    </table>
  </div>
  <p class="last-updated" id="last-updated"></p>
</div>

<script>
const TOKEN_PARAM = '${tokenParam}';

function apiFetch(path) {
  return fetch(path + (TOKEN_PARAM ? (path.includes('?') ? '&' : '') + TOKEN_PARAM.slice(1) : ''))
    .then(r => r.json());
}

function fmt(ts) {
  const d = new Date(ts);
  return d.toLocaleDateString('ko-KR', { month: '2-digit', day: '2-digit' })
    + ' ' + d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function badge(cls, label) {
  return '<span class="badge badge-' + cls + '">' + label + '</span>';
}

const TYPE_LABEL   = { simple: '단순', complex: '복잡' };
const STATUS_LABEL = { answered: '자동 답변', escalated: '이관', fallback: '폴백' };

// XSS 방지용 HTML 이스케이프
function esc(s) {
  return (s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// 답변 내용 셀 빌드
function buildAnswerCell(l, idx) {
  if (!l.answer) return '<span style="color:#d1d5db">—</span>';

  // 이관 처리됨
  if (l.status === 'escalated' || l.answer === '이관 처리됨') {
    return '<span class="answer-escalated">이관 처리됨</span>';
  }

  const full    = esc(l.answer);
  const preview = esc(l.answer.length > 50 ? l.answer.slice(0, 50) + '…' : l.answer);
  const needsExpand = l.answer.length > 50;
  const id = 'ans-' + idx;

  if (!needsExpand) {
    return \`<span class="answer-preview">\${preview}</span>\`;
  }

  return \`
    <span class="answer-preview" id="prev-\${id}">\${preview}</span>
    <div class="answer-full" id="full-\${id}">\${full}</div>
    <button class="toggle-btn" onclick="toggleAnswer('\${id}', this)">▼ 전체 보기</button>
  \`;
}

function toggleAnswer(id, btn) {
  const full = document.getElementById('full-' + id);
  const prev = document.getElementById('prev-' + id);
  const expanded = full.style.display === 'block';
  full.style.display = expanded ? 'none' : 'block';
  prev.style.display = expanded ? 'block' : 'none';
  btn.textContent = expanded ? '▼ 전체 보기' : '▲ 접기';
}

async function loadStats() {
  try {
    const s = await apiFetch('/admin/api/stats');
    document.getElementById('stat-total').textContent = s.total;
    document.getElementById('stat-simple').textContent = s.simple;
    document.getElementById('stat-simple-ratio').textContent = '단순 비율 ' + s.simpleRatio + '%';
    document.getElementById('stat-escalated').textContent = s.escalated;
    document.getElementById('stat-complex-ratio').textContent = '복잡 비율 ' + s.complexRatio + '%';
    document.getElementById('stat-unanswered').textContent = s.unanswered;
  } catch(e) { console.error('stats 로드 실패', e); }
}

async function loadLogs() {
  try {
    const logs = await apiFetch('/admin/api/logs?limit=10');
    const tbody = document.getElementById('log-body');
    if (!logs.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty">아직 문의 기록이 없습니다.</td></tr>';
      return;
    }
    tbody.innerHTML = logs.map((l, i) => {
      const answerCell = buildAnswerCell(l, i);
      return \`
      <tr>
        <td style="white-space:nowrap;font-size:.8rem">\${fmt(l.timestamp)}</td>
        <td class="utterance-cell" title="\${esc(l.utterance)}">\${esc(l.utterance)}</td>
        <td>\${badge(l.type, TYPE_LABEL[l.type] || l.type)}</td>
        <td>\${l.category || '—'}</td>
        <td>\${badge(l.status, STATUS_LABEL[l.status] || l.status)}</td>
        <td class="answer-cell">\${answerCell}</td>
        <td style="color:#9ca3af">\${l.confidence != null ? (l.confidence * 100).toFixed(0) + '%' : '—'}</td>
      </tr>\`;
    }).join('');
  } catch(e) { console.error('logs 로드 실패', e); }
}

function loadAll() {
  loadStats();
  loadLogs();
  document.getElementById('last-updated').textContent =
    '마지막 갱신: ' + new Date().toLocaleTimeString('ko-KR');
}

// 시계
setInterval(() => {
  document.getElementById('clock').textContent = new Date().toLocaleString('ko-KR');
}, 1000);

// 30초마다 자동 갱신
setInterval(loadAll, 30000);

loadAll();
</script>
</body>
</html>`;
}

export default router;

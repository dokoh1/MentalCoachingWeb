// 멘탈 코치 — 로컬 개발 서버 (Vercel 없이 PC에서 테스트)
//   1) .env 파일에 GEMINI_API_KEY=AIza... 한 줄을 넣고
//   2) node dev-server.js  →  http://localhost:8080
// 정적 파일 + /api/chat 프록시를 한 번에 제공합니다.

const http = require('http');
const fs = require('fs');
const path = require('path');
const { callGemini } = require('./api/_gemini');

const ROOT = __dirname;
const PORT = process.env.PORT || 8080;

// --- 아주 단순한 .env 로더 ---
(function loadEnv() {
  try {
    const envPath = path.join(ROOT, '.env');
    if (!fs.existsSync(envPath)) return;
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
      }
    }
  } catch (_) {}
})();

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.css': 'text/css; charset=utf-8',
  '.ico': 'image/x-icon'
};

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => resolve(data));
  });
}

const server = http.createServer(async (req, res) => {
  const urlPath = decodeURIComponent(req.url.split('?')[0]);

  // --- API 프록시 ---
  if (urlPath === '/api/chat') {
    if (req.method !== 'POST') {
      res.writeHead(405, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'POST 요청만 허용됩니다.' }));
      return;
    }
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: '.env 의 GEMINI_API_KEY 가 설정되지 않았습니다.' }));
      return;
    }
    try {
      const { system, messages, maxTokens } = JSON.parse((await readBody(req)) || '{}');
      if (!Array.isArray(messages) || messages.length === 0) {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'messages 배열이 필요합니다.' }));
        return;
      }
      const cappedTokens = Math.min(Number(maxTokens) || 1024, 2048);
      const text = await callGemini({ system, messages, maxTokens: cappedTokens, apiKey });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ text }));
    } catch (e) {
      res.writeHead(502, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: e.message || '오류' }));
    }
    return;
  }

  // --- 정적 파일 ---
  let filePath = path.join(ROOT, urlPath === '/' ? '/index.html' : urlPath);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, () => {
  const hasKey = !!process.env.GEMINI_API_KEY;
  console.log(`멘탈 코치 (로컬) →  http://localhost:${PORT}`);
  console.log(hasKey ? '  GEMINI_API_KEY: 감지됨 ✅' : '  GEMINI_API_KEY: 없음 ⚠️  (.env 확인 — 시연 모드만 동작)');
});

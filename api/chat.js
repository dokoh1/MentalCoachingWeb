// 멘탈 코치 — Vercel 서버리스 함수: POST /api/chat
// 브라우저가 Gemini 키를 알 필요 없이 이 함수를 통해 중계합니다.

const { callGemini } = require('./_gemini');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST 요청만 허용됩니다.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: '서버에 GEMINI_API_KEY 환경변수가 설정되지 않았습니다.' });
    return;
  }

  try {
    // Vercel은 application/json 본문을 req.body로 자동 파싱합니다.
    let { system, messages, maxTokens } = req.body || {};

    // 안전장치: 혹시 문자열로 오면 파싱
    if (typeof req.body === 'string') {
      const parsed = JSON.parse(req.body);
      ({ system, messages, maxTokens } = parsed);
    }

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'messages 배열이 필요합니다.' });
      return;
    }

    // 토큰 상한 (비용 보호)
    const cappedTokens = Math.min(Number(maxTokens) || 1024, 2048);

    const text = await callGemini({ system, messages, maxTokens: cappedTokens, apiKey });
    res.status(200).json({ text });
  } catch (e) {
    res.status(502).json({ error: e.message || '알 수 없는 오류가 발생했습니다.' });
  }
};

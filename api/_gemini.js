// 멘탈 코치 — Gemini 호출 핵심 로직 (서버 전용, 공용 모듈)
// 파일명이 '_'로 시작하므로 Vercel 라우트로 노출되지 않습니다.

const GEMINI_MODELS = ['gemini-2.0-flash', 'gemini-flash-latest', 'gemini-2.5-flash'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Gemini generateContent 호출 (모델 폴백 + 자동 재시도)
 * @param {{system?:string, messages:{role:string,content:string}[], maxTokens?:number, apiKey:string}} opts
 * @returns {Promise<string>} 생성된 텍스트
 */
async function callGemini({ system, messages, maxTokens = 1024, apiKey }) {
  if (!apiKey) throw new Error('서버에 GEMINI_API_KEY가 설정되어 있지 않습니다.');
  if (!Array.isArray(messages)) throw new Error('messages 배열이 필요합니다.');

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content ?? '') }]
  }));

  const baseBody = { contents };
  if (system) baseBody.systemInstruction = { parts: [{ text: system }] };

  let lastErr = '';
  for (const model of GEMINI_MODELS) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      // 2.5 계열은 'thinking'이 maxOutputTokens를 갉아먹어 답이 중간에 잘린다 → thinking 끄기.
      const generationConfig = { maxOutputTokens: maxTokens, temperature: 0.7 };
      if (!model.includes('2.0')) generationConfig.thinkingConfig = { thinkingBudget: 0 };
      const reqBody = { ...baseBody, generationConfig };
      let res;
      try {
        res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(reqBody)
        });
      } catch (e) {
        lastErr = `네트워크 오류: ${e.message}`;
        await sleep(500 * (attempt + 1));
        continue;
      }

      if (res.ok) {
        const data = await res.json();
        const text = (data.candidates?.[0]?.content?.parts || [])
          .map((p) => p.text || '')
          .join('\n')
          .trim();
        if (!text) {
          throw new Error('응답이 비어 있어요. (사유: ' + (data.candidates?.[0]?.finishReason || 'unknown') + ')');
        }
        return text;
      }

      const errText = await res.text();
      lastErr = `[${model}] ${res.status}: ${errText.slice(0, 200)}`;
      // 503/429/5xx 면 재시도, 4xx(키/요청 오류)면 다음 모델로 즉시 이동
      if (res.status === 503 || res.status === 429 || res.status >= 500) {
        await sleep(800 * (attempt + 1));
        continue;
      }
      break;
    }
  }
  throw new Error(`API 오류 — 모든 모델/재시도 실패. 마지막: ${lastErr}`);
}

module.exports = { callGemini, GEMINI_MODELS };

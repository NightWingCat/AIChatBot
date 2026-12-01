// 지옥문의 사신 — AI 심문 API (Firebase Cloud Functions 2세대)
//  · Hosting 의 /api/** 를 이 함수로 연결 (firebase.json rewrites)
//  · OpenAI 키는 Secret Manager 의 OPENAI_API_KEY (브라우저에 노출되지 않음)
//  · /api/chat 은 구글 로그인한 사신만 (Firebase 로그인 토큰 확인) — 키를 아무나 쓰는 프록시가 되지 않도록
//    사신마다 분당·하루 호출 수 제한, 모델·답변 길이는 서버가 정함
import { onRequest } from 'firebase-functions/v2/https';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { defineSecret, defineString } from 'firebase-functions/params';
import OpenAI from 'openai';

const OPENAI_API_KEY = defineSecret('OPENAI_API_KEY');
const OPENAI_MODEL = defineString('OPENAI_MODEL', { default: 'gpt-4o-mini' });
initializeApp();
const PER_MIN = 12; // 사신(또는 IP)별 분당 요청 수 — 인스턴스 단위의 간이 제한
const PER_DAY = 300; // 사신별 하루 요청 수
const hits = new Map();
function rateLimited(id) {
  const now = Date.now();
  const list = (hits.get(id) || []).filter((t) => now - t < 86_400_000);
  list.push(now);
  hits.set(id, list);
  return list.filter((t) => now - t < 60_000).length > PER_MIN || list.length > PER_DAY;
}
// Authorization: Bearer <Firebase ID 토큰> — 구글 로그인·이메일 인증된 사신만
async function signedInUid(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  if (!m) return null;
  try {
    const t = await getAuth().verifyIdToken(m[1]);
    return t.email_verified && t.firebase?.sign_in_provider === 'google.com' ? t.uid : null;
  } catch { return null; }
}

export const api = onRequest(
  { region: 'asia-northeast3', secrets: [OPENAI_API_KEY], timeoutSeconds: 30, maxInstances: 5, memory: '256MiB' },
  async (req, res) => {
    const key = OPENAI_API_KEY.value();
    const model = OPENAI_MODEL.value();
    const path = req.path.replace(/\/+$/, '');

    if (req.method === 'GET' && path.endsWith('/api/config')) return res.json({ ai: Boolean(key), model: key ? model : null });

    if (req.method === 'POST' && path.endsWith('/api/chat')) {
      if (!key) return res.status(503).json({ error: '서버에 OPENAI_API_KEY가 없습니다.' });
      const uid = await signedInUid(req);
      if (!uid) return res.status(401).json({ error: '구글 로그인한 사신만 AI 심문을 쓸 수 있습니다.' });
      if (rateLimited(uid)) return res.status(429).json({ error: '잠시 후 다시 시도해 주세요.' });
      const { messages } = req.body || {};
      const ok = Array.isArray(messages) && messages.length > 0 && messages.length <= 30
        && messages.every((m) => m && ['system', 'user', 'assistant'].includes(m.role) && typeof m.content === 'string')
        && messages.reduce((n, m) => n + m.content.length, 0) <= 16000;
      if (!ok) return res.status(400).json({ error: '잘못된 요청입니다.' });
      try {
        const out = await new OpenAI({ apiKey: key }).chat.completions.create({
          model, messages, temperature: 0.8, max_tokens: 300, response_format: { type: 'json_object' },
        });
        return res.json({ content: out.choices[0]?.message?.content || '' });
      } catch (err) {
        console.error(err);
        const status = err instanceof OpenAI.APIError ? err.status || 502 : 500;
        return res.status(status).json({ error: 'AI 응답에 실패했습니다.' });
      }
    }
    return res.status(404).json({ error: 'not found' });
  },
);

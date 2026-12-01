// 시스템 추천 질문 깔기: public/index.html 의 RULES[*].seeds 를 Firestore questions 에 넣는다
//   사용: GOOGLE_APPLICATION_CREDENTIALS=<서비스 계정 키> node scripts/seed-questions.cjs
//   · 문서 id = {사건id}_{질문키} (게임의 questionKey 와 같은 방식) — 이미 있으면 건너뜀(사신들이 쌓은 추천 수 보존)
//   · { system: true, uid: 'system', name: '' } — 게임에선 사신 이름 없이 보이고, 사신들의 질문이 쌓이면 뒤로 밀린다
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!keyPath) { console.error('GOOGLE_APPLICATION_CREDENTIALS 가 필요합니다'); process.exit(1); }
const sa = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
const ra = html.indexOf('/*RULES-BEGIN*/'), rb = html.indexOf('/*RULES-END*/');
const RULES = eval('({' + html.slice(ra + 15, rb) + '})');
const ci = html.lastIndexOf('<script>'), sc = html.slice(ci + 8);
const k0 = sc.indexOf('const CASES'), k1 = sc.indexOf('\n  ];', k0);
const CASES = eval(sc.slice(k0 + 14, k1 + 4));

// 게임(hg-questions.js)과 같은 질문 키
const cleanQuestion = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 60);
function questionKey(s) {
  const n = cleanQuestion(s).toLowerCase().replace(/[\s.,!?~…·'"“”‘’()[\]{}:;\-_/\\]+/g, '');
  let h = 0x811c9dc5;
  for (const ch of n) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
async function token() {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: sa.token_uri, iat: now, exp: now + 600 })}`;
  const sig = crypto.sign('RSA-SHA256', Buffer.from(unsigned), sa.private_key).toString('base64url');
  const r = await fetch(sa.token_uri, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${unsigned}.${sig}` });
  return (await r.json()).access_token;
}

(async () => {
  const tok = await token();
  const DOC = `projects/${sa.project_id}/databases/(default)/documents`;
  const writes = [];
  for (const c of CASES) {
    for (const q of RULES[c.id]?.seeds || []) {
      const text = cleanQuestion(q);
      writes.push({
        update: {
          name: `${DOC}/questions/${c.id}_${questionKey(text)}`,
          fields: {
            stage: { stringValue: c.id }, stageTitle: { stringValue: String(c.title).slice(0, 40) }, text: { stringValue: text },
            name: { stringValue: '' }, uid: { stringValue: 'system' }, count: { integerValue: '0' }, hidden: { booleanValue: false }, system: { booleanValue: true },
          },
        },
        updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }, { fieldPath: 'lastAt', setToServerValue: 'REQUEST_TIME' }],
        currentDocument: { exists: false },
      });
    }
  }
  let made = 0, kept = 0;
  for (const w of writes) { // 한 건씩: 이미 있는 질문은 실패(=건너뜀)로 두고 나머지를 넣는다
    const r = await fetch(`https://firestore.googleapis.com/v1/${DOC}:commit`, { method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ writes: [w] }) });
    if (r.ok) made++; else kept++;
  }
  console.log(`시스템 추천 질문: 새로 ${made}개, 이미 있어 건너뜀 ${kept}개 (전체 ${writes.length}개)`);
})().catch((e) => { console.error(e.message); process.exit(1); });

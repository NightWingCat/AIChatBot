// Firestore 보안 규칙 배포 (Rules API 직접 호출 — firebase CLI 의 사전 검사 권한이 없어도 됨)
// 사용: GOOGLE_APPLICATION_CREDENTIALS=<서비스 계정 JSON 경로> node scripts/deploy-rules.cjs
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!keyPath) { console.error('GOOGLE_APPLICATION_CREDENTIALS 에 서비스 계정 JSON 경로를 지정하세요.'); process.exit(1); }
const sa = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
const P = sa.project_id;

async function token() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/cloud-platform', aud: sa.token_uri, iat: now, exp: now + 600 })}`;
  const jwt = `${unsigned}.${crypto.sign('RSA-SHA256', Buffer.from(unsigned), sa.private_key).toString('base64url')}`;
  const t = await (await fetch(sa.token_uri, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}` })).json();
  if (!t.access_token) throw new Error(`토큰 발급 실패: ${t.error}`);
  return t.access_token;
}

(async () => {
  const tk = await token();
  const call = async (method, url, body) => {
    const r = await fetch(url, { method, headers: { Authorization: `Bearer ${tk}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) throw new Error(`${r.status} ${j.error?.message}`);
    return j;
  };
  const content = fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8');
  const rs = await call('POST', `https://firebaserules.googleapis.com/v1/projects/${P}/rulesets`, { source: { files: [{ name: 'firestore.rules', content }] } });
  await call('PATCH', `https://firebaserules.googleapis.com/v1/projects/${P}/releases/cloud.firestore`, { release: { name: `projects/${P}/releases/cloud.firestore`, rulesetName: rs.name } });
  console.log(`Firestore 보안 규칙 배포 완료 — ${rs.name.split('/').pop()}`);
})().catch((e) => { console.error('규칙 배포 실패:', e.message); process.exit(1); });

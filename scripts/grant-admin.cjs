// 관리자 권한 부여: 관리자 페이지에서 만든 계정(고정 이메일)에 커스텀 클레임 admin:true 를 붙인다.
// 사용: GOOGLE_APPLICATION_CREDENTIALS=<서비스 계정 JSON 경로> node scripts/grant-admin.cjs [이메일 또는 UID]
//  · 인자가 없으면 admin.html 의 고정 관리자 이메일(admin@kg-jsy-deploy.web.app)을 쓴다
//  · 서비스 계정 키·토큰은 출력하지 않는다
const fs = require('fs');
const crypto = require('crypto');

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!keyPath) { console.error('GOOGLE_APPLICATION_CREDENTIALS 에 서비스 계정 JSON 경로를 지정하세요.'); process.exit(1); }
const sa = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
const target = process.argv[2] || 'admin@kg-jsy-deploy.web.app';
const API = `https://identitytoolkit.googleapis.com/v1/projects/${sa.project_id}`;

async function token() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/cloud-platform', aud: sa.token_uri, iat: now, exp: now + 600 })}`;
  const jwt = `${unsigned}.${crypto.sign('RSA-SHA256', Buffer.from(unsigned), sa.private_key).toString('base64url')}`;
  const r = await fetch(sa.token_uri, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}` });
  const t = await r.json();
  if (!t.access_token) throw new Error(`토큰 발급 실패: ${t.error}`);
  return t.access_token;
}

(async () => {
  const tk = await token();
  const call = async (path, body) => {
    const r = await fetch(`${API}${path}`, { method: 'POST', headers: { Authorization: `Bearer ${tk}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) throw new Error(`${path} ${r.status} ${j.error?.message}`);
    return j;
  };
  const found = await call('/accounts:lookup', target.includes('@') ? { email: [target] } : { localId: [target] });
  const user = found.users?.[0];
  if (!user) { console.log(`계정이 아직 없습니다: ${target} — 관리자 페이지에서 [관리자 계정 만들기]를 먼저 누르세요.`); process.exit(2); }
  const claims = { ...(user.customAttributes ? JSON.parse(user.customAttributes) : {}), admin: true };
  await call('/accounts:update', { localId: user.localId, customAttributes: JSON.stringify(claims) });
  console.log(`관리자 권한 부여 완료 — UID ${user.localId} (${user.email || '이메일 없음'})`);
})().catch((e) => { console.error(e.message); process.exit(1); });

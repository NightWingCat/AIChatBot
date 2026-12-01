// 사신 프로필: 처음 로그인한 계정은 사신 이름을 정한다
//  · users/{uid}.reaperName / reaperKey — 한 번 정하면 고정
//  · reaperNames/{key} { uid, name } — 이름 중복 방지(같은 이름은 한 사신만). 보안 규칙이 둘을 함께 검증
//  · 랭킹·길잡이·HUD엔 구글 실명 대신 이 이름을 쓴다
import { doc, getDoc, writeBatch, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { db, user } from './hg-firebase.js';

export const NAME_MIN = 2;
export const NAME_MAX = 12;
const RESERVED = ['관리자', '운영자', 'admin', 'administrator', '염라', '염라대왕', 'gm', 'system'];

let profile = null; // { uid, reaperName, reaperKey }

export const cleanName = (s) => String(s || '').replace(/\s+/g, ' ').trim();
export const nameKey = (s) => cleanName(s).toLowerCase().replace(/\s+/g, '');

// 형식 검사 — 문제가 있으면 안내 문구, 없으면 ''
export function checkName(s) {
  const n = cleanName(s);
  const len = [...n].length;
  if (len < NAME_MIN || len > NAME_MAX) return `${NAME_MIN}~${NAME_MAX}자로 정해 주세요.`;
  if (!/^[가-힣a-zA-Z0-9 ]+$/.test(n)) return '한글·영문·숫자(띄어쓰기 가능)만 쓸 수 있어요.';
  if (/^[0-9 ]+$/.test(n)) return '숫자만으로는 정할 수 없어요.';
  if (RESERVED.includes(nameKey(n))) return '쓸 수 없는 이름이에요.';
  return '';
}

export async function loadProfile() {
  const u = user();
  if (!u) { profile = null; return null; }
  const s = await getDoc(doc(db, 'users', u.uid));
  const d = s.exists() ? s.data() : {};
  profile = { uid: u.uid, reaperName: d.reaperName || '', reaperKey: d.reaperKey || '' };
  return profile;
}
export const reaperName = () => (profile && profile.uid === user()?.uid ? profile.reaperName : '');

export async function isNameTaken(s) {
  const k = nameKey(s);
  if (!k) return false;
  const snap = await getDoc(doc(db, 'reaperNames', k));
  return snap.exists() && snap.data().uid !== user()?.uid;
}

// 이름 정하기 (처음 한 번). 반환: { ok, reason }
export async function claimName(s) {
  const u = user();
  if (!u) return { ok: false, reason: '로그인이 필요해요.' };
  const bad = checkName(s);
  if (bad) return { ok: false, reason: bad };
  const name = cleanName(s), key = nameKey(s);
  if (await isNameTaken(name)) return { ok: false, reason: '이미 다른 사신이 쓰는 이름이에요.' };
  const batch = writeBatch(db);
  batch.set(doc(db, 'reaperNames', key), { uid: u.uid, name, createdAt: serverTimestamp() });
  batch.set(doc(db, 'users', u.uid), { uid: u.uid, reaperName: name, reaperKey: key }, { merge: true });
  try { await batch.commit(); }
  catch (e) { return { ok: false, reason: e.code === 'permission-denied' ? '이미 쓰이는 이름이거나, 이미 이름을 정한 계정이에요.' : `저장 실패: ${e.code || e.message}` }; }
  profile = { uid: u.uid, reaperName: name, reaperKey: key };
  return { ok: true, name };
}

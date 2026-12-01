// 사신 랭킹 (rankings/{uid}): 점수 = 한 판에서 연속으로 맞힌 망자 수
//  · 구글 로그인한 사신만 등록. 기존 최고 점수보다 높을 때만 갱신 (보안 규칙도 같은 조건을 강제)
//  · 이름은 처음 로그인 때 정한 사신 이름 (없으면 구글 이름의 가운데를 가림, 예: 김*수)
import {
  doc, getDoc, setDoc, collection, query, orderBy, limit, getDocs, where, getCountFromServer, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { db, user } from './hg-firebase.js';
import { reaperName } from './hg-profile.js';

export function maskName(name) {
  const s = [...String(name || '').trim()].slice(0, 20);
  if (!s.length) return '이름 없는 사신';
  if (s.length === 1) return s[0];
  if (s.length === 2) return `${s[0]}*`;
  return `${s[0]}${'*'.repeat(Math.min(s.length - 2, 3))}${s[s.length - 1]}`;
}

export async function loadTop(n = 10) {
  const snap = await getDocs(query(collection(db, 'rankings'), orderBy('best', 'desc'), limit(n)));
  return snap.docs.map((d, i) => ({ rank: i + 1, ...d.data() }));
}

// 내 기록과 순위 (내 점수보다 높은 사신 수 + 1)
export async function myRank() {
  const u = user();
  if (!u || !u.google) return null;
  const s = await getDoc(doc(db, 'rankings', u.uid));
  if (!s.exists()) return null;
  const me = s.data();
  const higher = await getCountFromServer(query(collection(db, 'rankings'), where('best', '>', me.best)));
  return { ...me, rank: higher.data().count + 1 };
}

// 게임 오버 때 점수 제출. 반환: { saved, best, previous }
export async function submitScore(score, extra = {}) {
  const u = user();
  if (!u || !u.google) return { saved: false, reason: 'login' };
  score = Math.floor(Number(score) || 0);
  if (score < 1) return { saved: false, reason: 'zero' };
  const ref = doc(db, 'rankings', u.uid);
  const s = await getDoc(ref);
  const prev = s.exists() ? s.data().best || 0 : 0;
  if (score <= prev) return { saved: false, reason: 'not-higher', best: prev, previous: prev };
  await setDoc(ref, {
    uid: u.uid, name: reaperName() || maskName(u.name), best: score,
    title: String(extra.title || '').slice(0, 20), lastCase: String(extra.lastCase || '').slice(0, 40),
    updatedAt: serverTimestamp(),
  });
  return { saved: true, best: score, previous: prev };
}

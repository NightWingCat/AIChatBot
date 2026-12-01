// 지옥문의 사신 — Firebase 연동 (익명 로그인 + Firestore 진척도·히스토리 + 관리자 게임 설정)
// 게임 본문은 window.HGDB 가 있으면 쓰고, 없거나 실패하면 그냥 로컬로만 동작한다.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  getFirestore, doc, getDoc, setDoc, serverTimestamp, increment, arrayUnion,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let uid = null;
const ready = new Promise((resolve) => {
  onAuthStateChanged(auth, (u) => { if (u) { uid = u.uid; resolve(u.uid); } });
  signInAnonymously(auth).catch((e) => { console.warn('[HGDB] 익명 로그인 실패', e.code); resolve(null); });
});

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
let run = null; // 지금 진행 중인 판

async function safe(fn, fallback = null) {
  try { return await fn(); } catch (e) { console.warn('[HGDB]', e.code || e.message); return fallback; }
}

window.HGDB = {
  ready,
  get uid() { return uid; },

  // 관리자가 바꾸는 게임 설정 (없으면 null)
  loadConfig: () => safe(async () => {
    const s = await getDoc(doc(db, 'config', 'game'));
    return s.exists() ? s.data() : null;
  }),

  // 내 진척도
  loadProgress: () => safe(async () => {
    if (!(await ready)) return null;
    const s = await getDoc(doc(db, 'users', uid));
    return s.exists() ? s.data() : null;
  }),

  // 새 판 시작
  startRun: () => safe(async () => {
    if (!(await ready)) return;
    run = { id: newId(), startedAt: new Date(), cases: [] };
    const me = await getDoc(doc(db, 'users', uid));
    await setDoc(doc(db, 'users', uid), {
      uid, lastPlayedAt: serverTimestamp(), runs: increment(1),
      ...(me.exists() ? {} : { createdAt: serverTimestamp(), judged: 0, correct: 0, twistsJudged: 0, twistsCorrect: 0, best: 0, seen: [] }),
    }, { merge: true });
  }),

  // 판결 한 건 기록: 판 문서를 갱신하고 진척도를 올린다
  recordVerdict: (e) => safe(async () => {
    if (!(await ready)) return;
    if (!run) run = { id: newId(), startedAt: new Date(), cases: [] };
    run.cases.push({
      id: e.id, title: e.title, name: e.name, twist: !!e.twist, verdict: e.verdict, truth: e.truth,
      correct: !!e.correct, used: e.used ?? 0, plea: !!e.plea, flipped: !!e.flipped, at: new Date(),
    });
    const correctN = run.cases.filter((c) => c.correct).length;
    await setDoc(doc(db, 'runs', run.id), {
      uid, startedAt: run.startedAt, updatedAt: serverTimestamp(),
      cases: run.cases, judged: run.cases.length, correct: correctN,
      streak: e.streak ?? correctN, over: !e.correct, rank: e.rank || null,
    });
    await setDoc(doc(db, 'users', uid), {
      uid, lastPlayedAt: serverTimestamp(),
      judged: increment(1), correct: increment(e.correct ? 1 : 0),
      twistsJudged: increment(e.twist ? 1 : 0), twistsCorrect: increment(e.twist && e.correct ? 1 : 0),
      best: Math.max(e.best || 0, e.streak || 0),
      seen: arrayUnion(e.id),
    }, { merge: true });
  }),
};
window.dispatchEvent(new Event('hgdb-ready'));

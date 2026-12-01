// 플레이어 진척도(users/{uid}) + 판별 심판 기록(runs/{id})
import { doc, getDoc, setDoc, serverTimestamp, increment, arrayUnion } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { db, ready, user } from './hg-firebase.js';

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
let run = null; // 지금 진행 중인 판

export async function loadConfig() {
  const s = await getDoc(doc(db, 'config', 'game'));
  return s.exists() ? s.data() : null;
}

export async function loadProgress() {
  await ready;
  if (!user()) return null;
  const s = await getDoc(doc(db, 'users', user().uid));
  return s.exists() ? s.data() : null;
}

export async function startRun() {
  await ready;
  if (!user()) return;
  const uid = user().uid;
  run = { id: newId(), startedAt: new Date(), cases: [] };
  const me = await getDoc(doc(db, 'users', uid));
  await setDoc(doc(db, 'users', uid), {
    uid, lastPlayedAt: serverTimestamp(), runs: increment(1),
    ...(me.exists() ? {} : { createdAt: serverTimestamp(), judged: 0, correct: 0, twistsJudged: 0, twistsCorrect: 0, best: 0, seen: [] }),
  }, { merge: true });
}

// 판결 한 건: 판 문서를 갱신하고 진척도를 올린다
export async function recordVerdict(e) {
  await ready;
  if (!user()) return;
  const uid = user().uid;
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
}

// 동료 사신들의 질문 (questions/{stage}_{key}) — 유저가 채팅으로 던진 질문을 망자(스테이지)별로 모아 추천한다
//  · 망자가 그 질문에 맥락 있게 답했을 때(정황을 건드렸을 때)만 쌓는다 — 인사·잡담은 남기지 않음
//  · 같은 망자에게 같은 질문(띄어쓰기·문장부호·대소문자 무시)은 한 문서로 합치고, 처음 물은 사신의 이름을 남긴다
//  · count = 이 질문을 던진 서로 다른 사신 수(추천 수). 한 사신은 질문마다 한 번만 센다 (questions/{id}/by/{uid})
//  · 다른 사신이 그 망자를 만나면 추천 수 상위 + 무작위로 몇 개를 띄운다. 관리자는 숨김·삭제 가능
import {
  doc, collection, query, where, limit, getDocs, runTransaction, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { db, user } from './hg-firebase.js';
import { reaperName } from './hg-profile.js';
import { maskName } from './hg-ranking.js';

export const Q_MIN = 2;
export const Q_MAX = 60;

export const cleanQuestion = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, Q_MAX);

// 같은 질문 판별용 키: 소문자 · 띄어쓰기/문장부호 제거 → FNV-1a 32비트 (16진수 8자리)
export function questionKey(s) {
  const n = cleanQuestion(s).toLowerCase().replace(/[\s.,!?~…·'"“”‘’()[\]{}:;\-_/\\]+/g, '');
  let h = 0x811c9dc5;
  for (const ch of n) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

// 질문 기록 (처음이면 새 문서, 이미 있으면 추천 수 +1). 반환: { saved, reason? }
export async function recordQuestion({ stage, stageTitle, text }) {
  const u = user();
  if (!u || !u.google) return { saved: false, reason: 'login' };
  const t = cleanQuestion(text);
  if ([...t].length < Q_MIN) return { saved: false, reason: 'short' };
  const id = `${String(stage).slice(0, 40)}_${questionKey(t)}`;
  const ref = doc(db, 'questions', id);
  const byRef = doc(db, 'questions', id, 'by', u.uid);
  return runTransaction(db, async (tx) => {
    const by = await tx.get(byRef);
    if (by.exists()) return { saved: false, reason: 'dup' }; // 이미 센 질문
    const q = await tx.get(ref);
    if (q.exists() && q.data().hidden) return { saved: false, reason: 'hidden' };
    if (q.exists()) tx.update(ref, { count: (q.data().count || 0) + 1, lastAt: serverTimestamp() });
    else {
      tx.set(ref, {
        stage: String(stage).slice(0, 40), stageTitle: String(stageTitle || '').slice(0, 40), text: t,
        name: (reaperName() || maskName(u.name)).slice(0, 30), uid: u.uid, count: 1, hidden: false,
        createdAt: serverTimestamp(), lastAt: serverTimestamp(),
      });
    }
    tx.set(byRef, { at: serverTimestamp() });
    return { saved: true };
  });
}

// 이 망자에게 쌓인 질문 중 n개
//  · 사신들이 실제로 던진 질문(uid ≠ system)을 우선: 많이 물은 순으로 앞쪽 절반 + 나머지는 무작위
//  · 사신 질문이 n개가 안 되면, 시스템이 미리 깔아 둔 질문(system: true — 사신 이름 없음)으로 채운다 (많이 쓰인 순)
//  · 내가 처음 물은 질문은 빼고 보여 준다
export async function questionsFor(stage, n = 3) {
  const snap = await getDocs(query(collection(db, 'questions'), where('stage', '==', String(stage)), where('hidden', '==', false), limit(80)));
  const me = user()?.uid;
  const all = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((q) => q.text && q.uid !== me);
  const byCount = (a, b) => (b.count || 0) - (a.count || 0);
  const people = all.filter((q) => !q.system).sort(byCount);
  const system = all.filter((q) => q.system).sort(byCount);
  const top = people.slice(0, Math.ceil(n / 2));
  const rest = people.slice(top.length);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const picked = [...top, ...rest].slice(0, n);
  for (const q of system) { if (picked.length >= n) break; picked.push(q); }
  return { total: all.length, picked, pool: [...people, ...system] };
}

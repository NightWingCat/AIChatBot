// 동료 사신 길잡이 (guides/{stage}_{uid}) — 다크소울식 메시지
//  · 스테이지 = 망자(사건 id). 게임 오버된 사건에 짧은 한마디(최대 40자)를 남긴다
//  · 한 사신은 사건마다 한 마디만 (다시 남기면 덮어씀). 관리자가 숨기면 다른 사신에게 보이지 않는다
//  · 다른 사신이 그 망자를 만나면 숨기지 않은 메시지 중 무작위 몇 개를 보여 준다
import {
  doc, setDoc, getDoc, collection, query, where, limit, getDocs, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { db, user } from './hg-firebase.js';
import { maskName } from './hg-ranking.js';
import { reaperName } from './hg-profile.js';

export const GUIDE_MAX = 40;

export function cleanGuide(text) {
  return String(text || '').replace(/\s+/g, ' ').trim().slice(0, GUIDE_MAX);
}

export async function postGuide({ stage, stageTitle, round, text, rankTier }) {
  const u = user();
  if (!u || !u.google) return { saved: false, reason: 'login' };
  const t = cleanGuide(text);
  if (!t) return { saved: false, reason: 'empty' };
  const id = `${stage}_${u.uid}`;
  const old = await getDoc(doc(db, 'guides', id)).catch(() => null); // 숨김 처리된 내 글은 읽을 수 없어 실패할 수 있음
  if (old?.exists?.() && old.data().hidden) return { saved: false, reason: 'hidden' };
  await setDoc(doc(db, 'guides', id), {
    uid: u.uid, name: reaperName() || maskName(u.name), stage: String(stage).slice(0, 40), stageTitle: String(stageTitle || '').slice(0, 40),
    round: Math.max(1, Math.min(999, Math.floor(Number(round) || 1))), text: t, hidden: false,
    tier: ['rank1', 'rank2', 'rank3'].includes(rankTier) ? rankTier : 'normal',
    createdAt: serverTimestamp(),
  });
  return { saved: true };
}

// 이 망자(스테이지)에 남겨진 길잡이 중 무작위 n개 (내 글 제외)
export async function guidesFor(stage, n = 2) {
  const snap = await getDocs(query(collection(db, 'guides'), where('stage', '==', String(stage)), where('hidden', '==', false), limit(30)));
  const me = user()?.uid;
  const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((g) => g.uid !== me && g.text);
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return { total: list.length, picked: list.slice(0, n) };
}

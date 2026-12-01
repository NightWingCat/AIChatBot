// 지옥문의 사신 — Firebase 연동 진입점
// 게임 본문(클래식 스크립트)은 window.HGDB 만 사용한다. 없거나 실패하면 로컬로만 동작.
//   인증: hg-firebase.js · 사신 이름: hg-profile.js · 진척도/기록: hg-progress.js · 랭킹: hg-ranking.js · 동료 사신들의 질문: hg-questions.js
import * as FB from './hg-firebase.js';
import * as Progress from './hg-progress.js';
import * as Ranking from './hg-ranking.js';
import * as Questions from './hg-questions.js';
import * as Profile from './hg-profile.js';

async function safe(fn, fallback = null) {
  try { return await fn(); } catch (e) { console.warn('[HGDB]', e.code || e.message); return fallback; }
}

window.HGDB = {
  ready: FB.ready,
  user: FB.user,
  onUser: FB.onUser,
  googleLogin: FB.googleLogin, // 실패하면 예외 (게임 쪽에서 안내)
  logout: FB.logout,
  idToken: () => safe(FB.idToken),
  checkAdmin: () => safe(FB.checkAdmin, false),

  loadProfile: () => safe(Profile.loadProfile),
  reaperName: Profile.reaperName,
  checkName: Profile.checkName,
  claimName: (n) => safe(() => Profile.claimName(n), { ok: false, reason: '저장하지 못했어요. 잠시 뒤 다시 시도하세요.' }),
  NAME_MAX: Profile.NAME_MAX,

  loadConfig: () => safe(Progress.loadConfig),
  loadProgress: () => safe(Progress.loadProgress),
  startRun: () => safe(Progress.startRun),
  recordVerdict: (e) => safe(() => Progress.recordVerdict(e)),

  loadTop: (n) => safe(() => Ranking.loadTop(n), []),
  myRank: () => safe(Ranking.myRank),
  submitScore: (s, extra) => safe(() => Ranking.submitScore(s, extra), { saved: false, reason: 'error' }),

  recordQuestion: (q) => safe(() => Questions.recordQuestion(q), { saved: false, reason: 'error' }),
  questionsFor: (stage, n) => safe(() => Questions.questionsFor(stage, n), { total: 0, picked: [], pool: [] }),
};
window.dispatchEvent(new Event('hgdb-ready'));

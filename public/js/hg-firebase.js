// Firebase 초기화 + 인증
//  · 게임은 구글 로그인을 해야 시작할 수 있다 (익명 로그인 없음)
//  · 로그인 전에도 랭킹·게임 설정 읽기는 가능 (공개 데이터)
//  · 관리자 여부는 브라우저에 이메일을 두지 않고, 관리자만 읽을 수 있는 조회가 통과하는지로 판별한다
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider,
  linkWithPopup, signInWithPopup, signInWithCredential, signOut,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore, collection, query, limit, getDocs } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

let current = null;
const listeners = new Set();
export const onUser = (fn) => { listeners.add(fn); if (current !== undefined) fn(current); return () => listeners.delete(fn); };

// 첫 로그인(익명 포함)이 끝날 때까지 기다리는 약속
export const ready = new Promise((resolve) => {
  let first = true;
  onAuthStateChanged(auth, (u) => {
    if (u && u.isAnonymous) { signOut(auth); return; } // 예전 익명 세션은 정리
    current = describe(u);
    listeners.forEach((fn) => fn(current));
    if (first) { first = false; resolve(current); }
  });
});

export function describe(u) {
  if (!u) return null;
  const google = u.providerData.find((p) => p.providerId === 'google.com');
  return { uid: u.uid, isAnonymous: u.isAnonymous, google: !!google, name: google?.displayName || u.displayName || '', email: google?.email || u.email || '' };
}
export const user = () => current;

// 구글 로그인: 익명이면 계정 연결, 이미 다른 계정에 연결된 구글이면 그 계정으로 전환
export async function googleLogin() {
  const u = auth.currentUser;
  try {
    if (u && u.isAnonymous) await linkWithPopup(u, provider);
    else await signInWithPopup(auth, provider);
  } catch (e) {
    if (e.code === 'auth/credential-already-in-use' || e.code === 'auth/email-already-in-use') {
      const cred = GoogleAuthProvider.credentialFromError(e);
      if (cred) await signInWithCredential(auth, cred);
      else await signInWithPopup(auth, provider);
    } else if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') {
      return null;
    } else throw e;
  }
  await auth.currentUser.reload();
  await auth.currentUser.getIdToken(true);
  current = describe(auth.currentUser);
  listeners.forEach((fn) => fn(current));
  return current;
}

export async function logout() { await signOut(auth); }

// 관리자 판별: 숨김 포함 길잡이 목록은 관리자만 읽을 수 있다 (보안 규칙이 이메일을 검증)
export async function checkAdmin() {
  if (!auth.currentUser || auth.currentUser.isAnonymous) return false;
  try { await getDocs(query(collection(db, 'guides'), limit(1))); return true; } catch { return false; }
}

// 서버 AI 호출용 로그인 토큰 (서버가 구글 로그인한 사신인지 확인)
export async function idToken() { return auth.currentUser ? auth.currentUser.getIdToken() : null; }

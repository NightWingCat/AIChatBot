// 사신 외형(스킨) — 랭킹 1~3위 사신은 일반 사신과 다르게 보인다
// 새 등급을 추가하려면 REAPER_SKINS 에 항목을 하나 더 넣으면 된다.
//  · robe/hi/sh/skull/eye : 캔버스 픽셀 사신의 색 (drawReaper)
//  · trim  : 망토 가장자리 장식 줄 색 (없으면 생략)
//  · crown : 머리 위 장식 'crown' | 'halo' | 'horns' | null
//  · aura  : 발밑에서 피어오르는 기운 색 (없으면 생략)
//  · badge : HTML 배지 (랭킹 표·HUD·결과 창 공용)
window.REAPER_SKINS = {
  normal: {
    label: '사신', robe: '#2a1b3d', hi: '#433060', sh: '#170d24', skull: '#e8dccb', eye: '#ff3b3b',
    trim: null, crown: null, aura: null,
    badge: { icon: '☠', text: '사신', color: '#b49a8a', bg: '#2a1722' },
  },
  rank1: {
    label: '1위 · 염라의 오른팔', robe: '#3a1010', hi: '#7a2a1a', sh: '#1e0606', skull: '#fff2c8', eye: '#ffd35a',
    trim: '#ffd35a', crown: 'crown', aura: '#ffcf4a',
    badge: { icon: '👑', text: '1위', color: '#1a0e00', bg: '#ffd35a' },
  },
  rank2: {
    label: '2위 · 은빛 수문장', robe: '#1d2433', hi: '#3a4a66', sh: '#0e1320', skull: '#eef3ff', eye: '#8fe3ff',
    trim: '#d8e0ee', crown: 'halo', aura: '#bcd3ff',
    badge: { icon: '🥈', text: '2위', color: '#10141c', bg: '#d8e0ee' },
  },
  rank3: {
    label: '3위 · 청동 집행관', robe: '#2b1a12', hi: '#5a3a24', sh: '#160c07', skull: '#f0dcc4', eye: '#ff9a4a',
    trim: '#cd8a4a', crown: 'horns', aura: '#e0965a',
    badge: { icon: '🥉', text: '3위', color: '#1a0c00', bg: '#cd8a4a' },
  },
  ally: { // 길잡이를 남긴 동료 사신 (반투명 유령)
    label: '동료 사신', robe: '#1c2a44', hi: '#35507a', sh: '#0c1424', skull: '#d6ecff', eye: '#8fe3ff',
    trim: null, crown: null, aura: '#8fe3ff',
    badge: { icon: '🕯', text: '동료', color: '#0c1424', bg: '#8fe3ff' },
  },
};

// 순위(1~3) → 스킨 키
window.skinForRank = (rank) => (rank === 1 ? 'rank1' : rank === 2 ? 'rank2' : rank === 3 ? 'rank3' : 'normal');

// HTML 배지
window.skinBadgeHTML = (key) => {
  const s = (window.REAPER_SKINS[key] || window.REAPER_SKINS.normal).badge;
  return `<span class="skin-badge" style="color:${s.color};background:${s.bg}">${s.icon} ${s.text}</span>`;
};

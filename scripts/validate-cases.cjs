// 사건 데이터 검증: node scripts/validate-cases.cjs <파일>   (파일 = CASES 배열 원소들, 쉼표로 구분된 객체 조각)
//   또는 인자 없이 실행하면 public/index.html 안의 CASES 전체를 검사
const fs = require('fs');
const path = require('path');
const PEOPLE = ['woman', 'merchant', 'granny', 'courier', 'office', 'son', 'chef', 'american', 'vol_leader', 'vol_woman', 'vol_young', 'biker_a', 'biker_b'];
const ANIMALS = { 강아지: 'dog', 고양이: 'cat', 원숭이: 'monkey' };
const ACC = ['phoneUp', 'eyeliner', 'strings', 'piercing', 'chain', 'sunglassesHead', 'pocketHands', 'tilt', 'gum', 'shifty', 'breadHidden', 'medal', 'thumb', 'bigSmile', 'sunglasses', 'envelope', 'toothpick', 'flowers', 'gentle', 'headband', 'armsCrossed', 'scowl', 'heartTee', 'peace', 'backpack', 'donationBox', 'clipboard', 'tattoo', 'helmetArm', 'scar'];
const OUTFITS = ['hoodie', 'rider', 'hoodup', 'uniform', 'suit', 'shirt', 'apron', 'tee', 'vest'];
const HAIR = ['long', 'slick', 'bun', 'short', 'neat', 'bob', 'messy', 'buzz', 'mohawk', 'cap'];
const MOODS = ['calm', 'nervous', 'crying', 'angry', 'smug'];
const HEX = /^#[0-9a-fA-F]{6}$/;

function load(arg) {
  if (arg) return eval('[' + fs.readFileSync(arg, 'utf8') + ']');
  const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
  const i = html.lastIndexOf('<script>'), j = html.lastIndexOf('</script>');
  const m = html.slice(i + 8, j); const k = m.indexOf('const CASES'); const e = m.indexOf('\n  ];', k);
  return eval(m.slice(k + 14, e + 4));
}
function checkLook(look, sprite, where, err) {
  if (!look) return;
  const isAnimal = ['dog', 'cat', 'monkey'].includes(sprite);
  for (const [k, v] of Object.entries(look)) {
    if (isAnimal) { if (!['fur', 'shade', 'ear', 'accent', 'face'].includes(k)) err(`${where}: 동물 look 키 ${k} 불가`); else if (!HEX.test(v)) err(`${where}: look.${k} 색상 형식`); continue; }
    if (['skin', 'hair', 'top', 'top2'].includes(k)) { if (!HEX.test(v)) err(`${where}: look.${k} 색상 형식`); }
    else if (k === 'hairStyle') { if (!HAIR.includes(v)) err(`${where}: hairStyle ${v}`); }
    else if (k === 'outfit') { if (!OUTFITS.includes(v)) err(`${where}: outfit ${v}`); }
    else if (k === 'acc') { if (!Array.isArray(v)) err(`${where}: acc 배열`); else v.forEach((a) => ACC.includes(a) || err(`${where}: acc ${a}`)); }
    else err(`${where}: look 키 ${k} 불가`);
  }
}
const cases = load(process.argv[2]);
const errors = [];
const ids = new Set();
for (const c of cases) {
  const err = (m) => errors.push(`[${c.id || '?'}] ${m}`);
  for (const f of ['id', 'title', 'cause', 'death', 'truth', 'voice', 'brief', 'hooks', 'intro', 'fear', 'facts', 'evasive', 'plea', 'reveal']) if (c[f] == null) err(`필드 없음: ${f}`);
  if (ids.has(c.id)) err('id 중복'); ids.add(c.id);
  if (!['heaven', 'hell'].includes(c.truth)) err('truth');
  if (c.group) {
    if (!Array.isArray(c.members) || c.members.length < 2 || c.members.length > 3) err('members 2~3명');
    (c.members || []).forEach((m, i) => { if (!m.name || !m.age || !PEOPLE.includes(m.sprite)) err(`members[${i}] name/age/sprite`); checkLook(m.look, m.sprite, `members[${i}]`, err); });
    if (!c.name) err('group name');
  } else {
    if (!c.name || !c.age) err('name/age');
    if (c.species) { if (!ANIMALS[c.species] || ANIMALS[c.species] !== c.sprite) err(`species/sprite 불일치 ${c.species}/${c.sprite}`); }
    else if (!PEOPLE.includes(c.sprite)) err(`sprite ${c.sprite}`);
    checkLook(c.look, c.sprite, 'look', err);
  }
  if (c.lang && !['ja', 'en'].includes(c.lang)) err('lang은 ja/en만');
  if (!Array.isArray(c.hooks) || c.hooks.length !== 3) err('hooks 3개');
  if (!Array.isArray(c.evasive) || c.evasive.length !== 3) err('evasive 3개');
  if (!Array.isArray(c.fear) || c.fear.length < 2 || c.fear.length > 3 || c.fear.some((g) => !Array.isArray(g) || g.length < 2)) err('fear 2~3그룹, 그룹당 2개+');
  (c.fear || []).flat().forEach((k) => { if (k !== k.toLowerCase() || /\s/.test(k)) err(`fear 키워드 형식: ${k}`); });
  if (!Array.isArray(c.facts) || c.facts.length !== 5) err('facts 정확히 5개');
  (c.facts || []).forEach((f, i) => {
    const w = `facts[${i}]`;
    if (f.id !== `f${i + 1}`) err(`${w}.id는 f${i + 1}`);
    for (const k of ['tag', 'q', 'kw', 'a', 'lie', 'note', 'mood']) if (f[k] == null) err(`${w}.${k} 없음`);
    if (f.tag && f.tag.length > 14) err(`${w}.tag 14자 이하`);
    if (!Array.isArray(f.kw) || f.kw.length < 3) err(`${w}.kw 3개 이상`);
    (f.kw || []).forEach((k) => { if (k !== k.toLowerCase() || /\s/.test(k)) err(`${w}.kw 형식: ${k}`); });
    if (f.mood && !MOODS.includes(f.mood)) err(`${w}.mood`);
    if (c.group && (typeof f.by !== 'number' || f.by < 0 || f.by >= (c.members || []).length)) err(`${w}.by`);
    if (c.lang && f.a && !/\(.+\)\s*$/.test(f.a)) err(`${w}.a 끝에 (한국어 번역) 필요`);
    if (c.lang && f.lie && !/\(.+\)\s*$/.test(f.lie)) err(`${w}.lie 끝에 (한국어 번역) 필요`);
    if (c.species && f.a && !/\(.+\)/.test(f.a)) err(`${w}.a 울음소리 + (번역) 필요`);
    if (c.species && f.lie && !/\(.+\)/.test(f.lie)) err(`${w}.lie 울음소리 + (번역) 필요`);
  });
  const fid = (x) => (c.facts || []).some((f) => f.id === x);
  if (!c.deeds || !c.deeds.good || !c.deeds.bad || !fid(c.deeds.gf) || !fid(c.deeds.bf)) err('deeds {good, gf, bad, bf} (gf/bf는 facts id)');
  for (const v of ['hell', 'heaven']) { const p = c.plea?.[v]; if (!p?.style || !p?.line) err(`plea.${v} style/line`); if (c.group && p && typeof p.by !== 'number') err(`plea.${v}.by`); }
}
// 반전 시나리오(ALT) 검사: 인자 2개면 (사건 파일, ALT 조각 파일), 아니면 index.html 안의 ALT
function loadAlt() {
  if (process.argv[3]) return eval('({' + fs.readFileSync(process.argv[3], 'utf8') + '})');
  if (process.argv[2]) return null;
  const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
  const a = html.indexOf('/*ALT-BEGIN*/'), b = html.indexOf('/*ALT-END*/');
  return a < 0 ? null : eval('({' + html.slice(a + 13, b) + '})');
}
const ALT = loadAlt();
if (ALT) {
  const byId = Object.fromEntries(cases.map((c) => [c.id, c]));
  for (const [id, t] of Object.entries(ALT)) {
    const err = (m) => errors.push(`[alt:${id}] ${m}`);
    const c = byId[id];
    if (!c) { err('없는 사건 id'); continue; }
    if (t.truth === c.truth || !['heaven', 'hell'].includes(t.truth)) err('truth는 원본의 반대여야 함');
    if (!t.reveal) err('reveal 없음');
    const ov = Object.entries(t.facts || {});
    if (ov.length < 2 || ov.length > 4) err(`단서 덮어쓰기 2~4개 (지금 ${ov.length})`);
    for (const [fid, f] of ov) {
      if (!/^f[1-5]$/.test(fid)) err(`단서 id ${fid}`);
      for (const k of Object.keys(f)) if (!['tag', 'a', 'lie', 'note', 'mood'].includes(k)) err(`${fid}: ${k}는 바꿀 수 없음`);
      for (const k of ['tag', 'a', 'lie', 'note', 'mood']) if (f[k] == null) err(`${fid}.${k} 없음`);
      if (f.tag && f.tag.length > 14) err(`${fid}.tag 14자 이하`);
      if (f.mood && !MOODS.includes(f.mood)) err(`${fid}.mood`);
      if (c.lang && f.a && !/\(.+\)\s*$/.test(f.a)) err(`${fid}.a 끝에 (한국어 번역)`);
      if (c.lang && f.lie && !/\(.+\)\s*$/.test(f.lie)) err(`${fid}.lie 끝에 (한국어 번역)`);
      if (c.species && f.a && !/\(.+\)/.test(f.a)) err(`${fid}.a 울음소리 + (번역)`);
      if (c.species && f.lie && !/\(.+\)/.test(f.lie)) err(`${fid}.lie 울음소리 + (번역)`);
    }
    if (t.deeds) { const ok = (x) => /^f[1-5]$/.test(x); if (!t.deeds.good || !t.deeds.bad || !ok(t.deeds.gf) || !ok(t.deeds.bf)) err('deeds {good, gf, bad, bf}'); }
  }
  const missing = cases.filter((c) => !ALT[c.id]).map((c) => c.id);
  console.log(`반전 시나리오 ${Object.keys(ALT).length}개${missing.length ? ` (없음: ${missing.join(', ')})` : ''}`);
}
// 판결 조건(TOPICS) 검사: [조건 종류 'hell'|'heaven', 조건(…했다면, 30자 이하), 난이도 1~3, 기본 추 무게, 반전 추 무게]
//  추 무게(h/l/. 5자): 진실 쪽 2개 이상, 반대쪽 1개 이하 → 정황을 다 캐면 진실의 추가 진실 쪽으로 기운다
if (!process.argv[2]) {
  const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
  const a = html.indexOf('const TOPICS = '), b = html.indexOf('\n  };', a);
  const TOPICS = a < 0 ? {} : eval('(' + html.slice(a + 15, b + 4) + ')');
  const levels = [0, 0, 0, 0], types = { hell: 0, heaven: 0 };
  for (const c of cases) {
    const err = (m) => errors.push(`[cond:${c.id}] ${m}`);
    const t = TOPICS[c.id];
    if (!Array.isArray(t) || t.length !== 5) { err('[조건 종류, 조건, 난이도, 기본 추 무게, 반전 추 무게] 필요'); continue; }
    const [type, text, level] = t;
    if (!['hell', 'heaven'].includes(type)) err('조건 종류는 hell/heaven'); else types[type]++;
    if (typeof text !== 'string' || [...text].length > 30 || !/다면$/.test(text)) err("조건은 30자 이하, \"…다면\"으로 끝");
    if (![1, 2, 3].includes(level)) err('난이도 1~3'); else levels[level]++;
    [[t[3], c.truth, '기본'], [t[4], ALT?.[c.id]?.truth, '반전']].forEach(([s, truth, w]) => {
      if (!truth) return;
      if (typeof s !== 'string' || !/^[hl.]{5}$/.test(s)) { err(`${w} 추 무게 형식 (h/l/. 5자)`); return; }
      const n = { heaven: (s.match(/h/g) || []).length, hell: (s.match(/l/g) || []).length };
      const other = truth === 'heaven' ? 'hell' : 'heaven';
      if (n[truth] < 2) err(`${w}: 진실(${truth}) 쪽 무게가 2개 미만 (${s})`);
      if (n[other] > 1) err(`${w}: 반대(${other}) 쪽 무게가 2개 이상 (${s})`);
    });
  }
  console.log(`판결 조건: 지옥 ${types.hell} · 천국 ${types.heaven} / 난이도 ★ ${levels[1]} · ★★ ${levels[2]} · ★★★ ${levels[3]}`);
  for (const lv of [1, 2, 3]) if (levels[lv] < 6) errors.push(`난이도 ${lv} 사건이 너무 적음 (${levels[lv]}개)`);
  // 심판 주제(MAINS): 빈칸 {1}{2}{3}, 기본·반전 채움 각 3개(10자 이하), 결정적 빈칸 수(★ 2 · ★★ 1~2 · ★★★ 1), 금지 말뿌리
  const ma = html.indexOf('/*MAINS-BEGIN*/'), mb = html.indexOf('/*MAINS-END*/');
  const MAINS = ma < 0 ? {} : eval('({' + html.slice(ma + 15, mb) + '})');
  for (const c of cases) {
    const err = (m) => errors.push(`[main:${c.id}] ${m}`);
    const m = MAINS[c.id];
    if (!m) { err('심판 주제 없음'); continue; }
    if (typeof m.t !== 'string' || !['{1}', '{2}', '{3}'].every((k) => m.t.split(k).length === 2)) err('t에 {1}{2}{3}가 한 번씩');
    for (const w of ['base', 'alt']) {
      if (!Array.isArray(m[w]) || m[w].length !== 3 || m[w].some((x) => typeof x !== 'string' || !x || [...x].length > 10)) { err(`${w} 빈칸 3개(각 1~10자)`); continue; }
      const filled = m.t.replace(/\{(\d)\}/g, (_, k) => m[w][+k - 1]);
      if ([...filled].length > 64) err(`${w} 채운 문장이 너무 김 (${[...filled].length}자)`);
    }
    const lv = TOPICS[c.id]?.[2];
    const dec = [0, 1, 2].filter((i) => m.base?.[i] !== m.alt?.[i]).length;
    if (lv === 1 && dec !== 2) err(`★ 사건은 결정적 빈칸 2개 (지금 ${dec})`);
    if (lv === 2 && (dec < 1 || dec > 2)) err(`★★ 사건은 결정적 빈칸 1~2개 (지금 ${dec})`);
    if (lv === 3 && dec !== 1) err(`★★★ 사건은 결정적 빈칸 1개 (지금 ${dec})`);
    if (!Array.isArray(m.ban) || !m.ban.length || m.ban.some((x) => typeof x !== 'string' || x.length < 2 || x !== x.toLowerCase() || /\s/.test(x))) err('ban: 2자 이상 소문자·띄어쓰기 없는 말뿌리 목록');
    // 빈칸마다 보기: 결정적 빈칸은 미끼 2개(10자 이하, 진짜 두 버전과 다름), 미리 채운 칸은 없음
    if (!Array.isArray(m.decoys) || m.decoys.length !== 3) err('decoys: 빈칸 3개 각각의 미끼 목록 필요');
    else [0, 1, 2].forEach((i) => {
      const dz = m.decoys[i] || [], isDec = m.base?.[i] !== m.alt?.[i];
      if (isDec && (dz.length !== 2 || dz.some((x) => typeof x !== 'string' || !x || [...x].length > 10 || x === m.base[i] || x === m.alt[i] || dz.filter((y) => y === x).length > 1))) err(`빈칸 ${i + 1}: 미끼 2개(1~10자, 진짜와 다르게)`);
      if (!isDec && dz.length) err(`빈칸 ${i + 1}: 미리 채운 칸엔 미끼 없음`);
    });
    // 판가름 정황에 금지어 없이 닿을 수 있는지: 사실마다 금지어에 안 걸리는 키워드가 하나 이상
    for (const f of c.facts) if ((f.kw || []).every((k) => (m.ban || []).some((b) => k.includes(b) || b.includes(k)))) err(`${f.id}의 키워드가 모두 금지어에 걸림 — 물어볼 길이 없음`);
  }
  console.log(`심판 주제 ${Object.keys(MAINS).length}개`);
  // 증언(B안): 주제 문장의 마디마다 증언 문장이 '~다.'로 자연스럽게 끝나는지 (참·거짓 두 버전 모두)
  {
    const gi = html.indexOf('  const toSentence'), gj = html.indexOf('  function setupTestimonies', gi);
    const toSentence = new Function(html.slice(gi, gj) + '; return toSentence;')();
    for (const c of cases) {
      const m = MAINS[c.id]; if (!m) continue;
      for (const seg of m.t.split(/(?<=[,.])\s+/)) for (const w of ['base', 'alt']) {
        const t = toSentence(seg.replace(/\{(\d)\}/g, (_, k) => m[w][+k - 1]));
        if (!/다\.$/.test(t)) errors.push(`[testi:${c.id}] 증언 문장이 '~다.'로 안 끝남: ${t}`);
      }
    }
  }
  // 염라대왕 검사: 게임의 isDirect·askable 그대로 가져와, 정황마다 자연스럽게 물을 길이 있는지 + 사신의 감 힌트가 막히지 않는지
  {
    const grab = (x, y) => { const i = html.indexOf(x), j = html.indexOf(y, i); return html.slice(i, j).replace(/^  const /gm, '  var '); };
    const ctx = {};
    const run = new Function('ctx', grab('  const STEM_TAIL', '  const GAME = {') + grab('  const GLOBAL_BAN', '  function yeomraWarn')
      + '; return { contextStems, isDirect, askable, setS: (v) => { S = v; } }; var S;');
    const api = run(ctx);
    const FORMS = (k) => [`${k} 얘기 좀 해 봐`, `${k}는 어떻게 된 거야?`, `${k} 왜 그랬어?`];
    for (const c of cases) {
      const mn = MAINS[c.id]; if (!mn) continue;
      const names = (c.group ? c.members.map((m) => m.name) : [c.name]).flatMap((n) => String(n).split(/\s+/));
      api.setS({ c: { ...c, main: { ...mn, ctx: [0, 1, 2].map((i) => (mn.base[i] === mn.alt[i] ? [] : api.contextStems(mn.t, i, names))) } } });
      for (const ver of ['기본', '반전']) {
        const facts = ver === '기본' ? c.facts : c.facts.map((f) => ({ ...f, ...(((ALT || {})[c.id] || {}).facts || {})[f.id] }));
        for (const f of facts) {
          if (!f.kw.some((k) => [...k].length >= 2 && FORMS(k).every((q) => !api.isDirect(q)))) errors.push(`[ask:${c.id}] ${ver} ${f.id}: 자연스럽게 물을 키워드가 없음 (모두 염라대왕에 걸림)`);
        }
      }
    }
  }
}
console.log(`${cases.length} cases — heaven ${cases.filter((c) => c.truth === 'heaven').length} / hell ${cases.filter((c) => c.truth === 'hell').length}`);
if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
console.log('OK');

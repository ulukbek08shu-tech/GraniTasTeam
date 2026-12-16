/* Медицинский тренажёр: тест на время, зубрёжка карточками, шпаргалки, все вопросы, прогресс.
   Вопросы и темы — в questions.js (window.MED). Прогресс хранится в localStorage устройства. */
const ST = { e: '★', m: '★★', h: '★★★' }, WT = { e: 1, m: 2, h: 3 }, LET = 'ABCDEF', GOAL = 70;
const M = window.MED, BANK = M.bank, TOPICS = M.TOPICS, CFG = M.cfg;
const $ = id => document.getElementById(id);
const K = k => 'med_' + k;
function store(k, v) {
  try {
    if (v === undefined) return JSON.parse(localStorage.getItem(K(k)) || 'null');
    localStorage.setItem(K(k), JSON.stringify(v));
  } catch (e) { return null; }
}
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const tx = s => esc(s).replace(/\n/g, '<br>');
const badge = q => `<span class="badge d-${q.d}">${ST[q.d]} · ${WT[q.d]} б.</span>`;
const topicName = t => (TOPICS[t] || { ru: t }).ru;
let S = null, TI = null;

/* ---------- навигация */
const VIEWS = ['home', 'quiz', 'res', 'rules', 'study', 'drill', 'stats'];
function show(v) {
  VIEWS.forEach(x => $('v-' + x).classList.toggle('hide', x !== v));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.v === v || ((v === 'quiz' || v === 'res') && t.dataset.v === 'home')));
  window.scrollTo(0, 0);
}
document.querySelectorAll('.tab').forEach(t => t.onclick = () => {
  const v = t.dataset.v;
  if (v === 'home' && S && !S.done) { show('quiz'); return; }
  show(v);
  if (v === 'drill') dRender();
  if (v === 'stats') renderStats();
});

/* ---------- шапка, шпаргалки, фильтры */
function init() {
  $('sName').textContent = M.title;
  document.title = 'Тренажёр · ' + M.title;
  const c = { e: 0, m: 0, h: 0 }; BANK.forEach(q => c[q.d]++);
  const n = CFG.e + CFG.m + CFG.h, tot = CFG.e + 2 * CFG.m + 3 * CFG.h;
  $('sub').textContent = `Банк: ${BANK.length} вопросов — ★ ${c.e} · ★★ ${c.m} · ★★★ ${c.h}. Каждый тест — ${n} случайных (${CFG.e} ★ · ${CFG.m} ★★ · ${CFG.h} ★★★), ${CFG.min} минут, всего ${tot} баллов.`;
  $('rules').innerHTML = `<div class="card goal" style="margin-top:0">Короткие шпаргалки по темам: главное, что нужно помнить, чтобы найти правильный ответ.</div>` +
    Object.entries(TOPICS).map(([t, T]) => `<details><summary>${T.ru} <span class="goal">· ${BANK.filter(q => q.t === t).length} вопр.</span></summary><div class="rule">${T.long}</div></details>`).join('');
  $('sTopic').innerHTML = '<option value="">Все темы</option>' + Object.entries(TOPICS).map(([t, T]) => `<option value="${t}">${T.ru}</option>`).join('');
  $('dSet').innerHTML = M.drill.map(([v, l, f]) => `<option value="${v}">${l} (${BANK.filter(f).length})</option>`).join('');
  renderHist(); renderStudy();
}
function renderHist() { const h = store('hist') || []; $('hist').textContent = h.length ? h.slice(-5).map(x => x.pct + '%').join(' · ') : '—'; }

/* ---------- тест: подбор вопросов (слабые темы — чаще) */
function pick() {
  const stats = store('topic') || {}, weak = $('weak').checked;
  const w = q => { if (!weak) return 1; const s = stats[q.t]; if (!s || s.n < 2) return 1.3; return 0.6 + 2 * (1 - s.ok / s.n); };
  const take = (d, k) => {
    const arr = BANK.filter(q => q.d === d).map(q => [q, Math.pow(Math.random(), 1 / w(q))]).sort((a, b) => b[1] - a[1]);
    const res = [], tc = {};
    for (const [q] of arr) { if (res.length >= k) break; if ((tc[q.t] || 0) >= 3) continue; tc[q.t] = (tc[q.t] || 0) + 1; res.push(q); }
    for (const [q] of arr) { if (res.length >= k) break; if (!res.includes(q)) res.push(q); }
    return res;
  };
  return [...take('e', CFG.e), ...take('m', CFG.m), ...take('h', CFG.h)];
}
$('start').onclick = $('again').onclick = startQuiz;
$('home2').onclick = () => { renderHist(); show('home'); };
function startQuiz() {
  const qs = pick().map(q => ({ ...q, order: shuffle(q.o.map((_, i) => i)) }));
  S = { qs, ans: Array(qs.length).fill(null), i: 0, end: Date.now() + CFG.min * 60000, instant: $('instant').checked, done: false };
  clearInterval(TI); TI = setInterval(tick, 500); tick(); show('quiz'); renderQ();
}
function tick() {
  if (!S || S.done) return;
  const ms = S.end - Date.now(); if (ms <= 0) { finish(true); return; }
  const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60;
  $('timer').textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  $('timer').classList.toggle('low', ms < 3 * 60000);
}
function renderQ() {
  const q = S.qs[S.i], N = S.qs.length, a = S.ans[S.i], reveal = S.instant && a !== null;
  $('qnum').textContent = `${S.i + 1}/${N}`;
  $('qbadge').innerHTML = badge(q);
  $('qtag').textContent = topicName(q.t);
  $('qtext').innerHTML = tx(q.q);
  $('opts').innerHTML = q.order.map((oi, k) => {
    let c = 'opt'; if (a === oi) c += ' sel';
    if (reveal) { if (oi === 0) c += ' ok'; else if (a === oi) c += ' no'; }
    return `<button class="${c}" data-o="${oi}"><span class="l">${LET[k]})</span>${tx(q.o[oi])}</button>`;
  }).join('');
  document.querySelectorAll('#opts .opt').forEach(b => b.onclick = () => { if (S.instant && S.ans[S.i] !== null) return; S.ans[S.i] = +b.dataset.o; renderQ(); });
  $('qexp').innerHTML = reveal ? expHTML(q, a) : '';
  $('prev').disabled = S.i === 0;
  $('next').textContent = S.i === N - 1 ? 'Завершить ✓' : 'Далее →';
  $('prog').style.width = (S.ans.filter(x => x !== null).length / N * 100) + '%';
  $('nav').innerHTML = S.qs.map((x, k) => {
    let c = ''; const v = S.ans[k];
    if (v !== null) c = S.instant ? (v === 0 ? 'ok' : 'no') : 'ans';
    if (k === S.i) c += ' cur';
    return `<span class="${c}" data-k="${k}">${k + 1}</span>`;
  }).join('');
  document.querySelectorAll('#nav span').forEach(s => s.onclick = () => { S.i = +s.dataset.k; renderQ(); });
}
function expHTML(q, a) {
  const ok = a === 0;
  return `<div class="exp ${ok ? '' : 'wrong'}"><b>${ok ? '✅ Верно' : '❌ Неверно'}</b> — правильно: <b>${tx(q.o[0])}</b>` +
    (q.why ? `<div style="margin-top:6px">${tx(q.why)}</div>` : '') +
    `<div class="goal" style="margin-top:6px"><b>Шпаргалка:</b> ${esc(TOPICS[q.t].short)}</div></div>`;
}
$('prev').onclick = () => { if (S.i > 0) { S.i--; renderQ(); } };
$('next').onclick = () => { if (S.i < S.qs.length - 1) { S.i++; renderQ(); } else finish(false); };
$('finish').onclick = () => {
  const b = $('finish'), left = S.ans.filter(x => x === null).length;
  if (left && !b.dataset.sure) {
    b.dataset.sure = 1; b.textContent = `Без ответа: ${left}. Нажми ещё раз, чтобы завершить`;
    setTimeout(() => { delete b.dataset.sure; b.textContent = 'Завершить тест'; }, 4000); return;
  }
  finish(false);
};
function finish(timeout) {
  if (S.done) return; S.done = true; clearInterval(TI);
  const N = S.qs.length, ok = S.qs.filter((q, k) => S.ans[k] === 0).length;
  let tot = 0, got = 0; S.qs.forEach((q, k) => { tot += WT[q.d]; if (S.ans[k] === 0) got += WT[q.d]; });
  const pct = Math.round(got / tot * 100);
  const h = store('hist') || []; h.push({ pct, ok, n: N, at: Date.now() }); store('hist', h.slice(-50));
  const st = store('topic') || {};
  S.qs.forEach((q, k) => { const s = st[q.t] || { n: 0, ok: 0 }; s.n++; if (S.ans[k] === 0) s.ok++; st[q.t] = s; });
  store('topic', st);

  $('rpct').textContent = pct + '%'; $('rpct').style.color = pct >= GOAL ? 'var(--ok)' : 'var(--bad)';
  const need = Math.ceil(tot * GOAL / 100) - got;
  $('rtxt').innerHTML = `${got} из ${tot} баллов · ${ok} из ${N} верно${timeout ? ' · время вышло' : ''}<br>` +
    (pct >= GOAL ? `Цель ${GOAL}% достигнута 🎯` : `До цели не хватает ${need} б.`);
  const by = f => { const m = {}; S.qs.forEach((q, k) => { const key = f(q); m[key] = m[key] || { n: 0, ok: 0 }; m[key].n++; if (S.ans[k] === 0) m[key].ok++; }); return m; };
  const bd = by(q => q.d);
  $('rdiff').innerHTML = ['e', 'm', 'h'].map(d => bd[d] ? `<tr><td>${badge({ d })}</td><td>${bd[d].ok} / ${bd[d].n} = ${bd[d].ok * WT[d]} б.</td></tr>` : '').join('');
  const bt = by(q => q.t);
  $('rtop').innerHTML = Object.entries(bt).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n)
    .map(([t, v]) => `<tr><td style="color:${v.ok / v.n < GOAL / 100 ? 'var(--bad)' : 'inherit'}">${topicName(t)}</td><td>${v.ok} / ${v.n}</td></tr>`).join('');
  const ms = S.qs.map((q, k) => [q, S.ans[k]]).filter(([, a]) => a !== 0);
  $('rmist').innerHTML = ms.length ? ms.map(([q, a]) => `<div class="mist"><div style="font-weight:600">№${q.n}. ${tx(q.q)}</div>` +
    (a !== null ? `<div class="w">${tx(q.o[a])}</div>` : '<div class="goal">нет ответа</div>') +
    `<div class="c">✓ ${tx(q.o[0])}</div><div class="goal">${tx(q.why || TOPICS[q.t].short)}</div></div>`).join('') : '<p>Ошибок нет 👏</p>';
  show('res'); renderHist();
}

/* ---------- все вопросы */
function renderStudy() {
  const t = $('sTopic').value, d = $('sDiff').value, s = $('sQ').value.trim().toLowerCase();
  const list = BANK.filter(q => (!t || q.t === t) && (!d || q.d === d) && (!s || (q.q + ' ' + q.o.join(' ')).toLowerCase().includes(s)));
  $('slist').innerHTML = `<div class="goal">${list.length} вопросов. Правильный ответ — зелёным.</div>` + list.map(q =>
    `<div class="card"><div class="row">${badge(q)}<span class="tag">${topicName(q.t)}</span><span class="goal">№${q.n}</span></div>` +
    `<div class="qtext">${tx(q.q)}</div><div style="color:var(--ok);font-weight:700">✓ ${tx(q.o[0])}</div>` +
    (q.why ? `<div style="margin-top:4px">${tx(q.why)}</div>` : '') +
    `<div class="goal" style="margin-top:4px">Неверные: ${q.o.slice(1).map(tx).join(' · ')}</div></div>`).join('');
}
$('sTopic').onchange = $('sDiff').onchange = renderStudy;
$('sQ').oninput = renderStudy;

/* ---------- зубрёжка: «Знаю» 3 раза подряд = выучено */
let dCur = null, dShown = false;
const dGet = () => store('drill') || {};
const dBox = q => dGet()[q.n] || 0;
function dSetBox(q, b) { const s = dGet(); s[q.n] = b; store('drill', s); }
function deck() { const v = $('dSet').value, f = (M.drill.find(x => x[0] === v) || M.drill[0])[2]; return BANK.filter(f); }
function dNext() {
  const s = dGet(), open = deck().filter(q => (s[q.n] || 0) < 3);
  if (!open.length) { dCur = null; return; }
  const learning = open.filter(q => s[q.n] > 0), weak = open.filter(q => s[q.n] === 0);
  const fresh = open.filter(q => s[q.n] === undefined).sort((a, b) => WT[a.d] - WT[b.d] || a.n - b.n);
  const pool = [...weak.slice(0, 6), ...learning.slice(0, 6), ...fresh.slice(0, 2)];
  let c = pool[Math.random() * pool.length | 0];
  if (dCur && c && c.n === dCur.n && pool.length > 1) c = pool.find(x => x.n !== dCur.n);
  dCur = c;
}
function dRender() {
  const D = deck(), s = dGet(), done = D.filter(q => (s[q.n] || 0) >= 3).length;
  $('dProg').style.width = (D.length ? done / D.length * 100 : 0) + '%';
  $('dStat').textContent = `Выучено ${done} из ${D.length}. «Знаю» 3 раза подряд = выучено.`;
  if (!dCur) dNext();
  if (!dCur) { $('dCard').innerHTML = '<b>Всё выучено 🎉</b><div class="goal">Теперь проверь себя на вкладке «Тест».</div>'; $('dBtns').innerHTML = ''; return; }
  const q = dCur;
  $('dCard').innerHTML = `<div class="row">${badge(q)}<span class="tag">${topicName(q.t)}</span><span class="goal">№${q.n}</span></div><div class="qtext">${tx(q.q)}</div>` +
    (dShown ? `<div class="exp"><b>Ответ: ${tx(q.o[0])}</b><div style="margin-top:6px">${tx(q.why || TOPICS[q.t].short)}</div></div>` : '');
  $('dBtns').innerHTML = dShown ? '<button class="btn" id="dKnow">Знаю ✓</button><button class="btn sec" id="dNo">Не знаю ✗</button>' : '<button class="btn" id="dShow">Показать ответ</button>';
  if (dShown) {
    $('dKnow').onclick = () => { dSetBox(q, dBox(q) + 1); dShown = false; dCur = null; dRender(); };
    $('dNo').onclick = () => { dSetBox(q, 0); dShown = false; dCur = null; dRender(); };
  } else $('dShow').onclick = () => { dShown = true; dRender(); };
}
$('dSet').onchange = () => { dCur = null; dShown = false; dRender(); };
confirmBtn($('dReset'), 'Сбросить', () => { store('drill', {}); dCur = null; dShown = false; dRender(); });

/* ---------- прогресс */
function renderStats() {
  const h = store('hist') || [], st = store('topic') || {}, dr = dGet();
  $('stN').textContent = h.length;
  $('stBest').textContent = h.length ? Math.max(...h.map(x => x.pct)) + '%' : '—';
  $('stAvg').textContent = h.length ? Math.round(h.reduce((a, x) => a + x.pct, 0) / h.length) + '%' : '—';
  $('stDrill').textContent = `${Object.values(dr).filter(v => v >= 3).length}/${BANK.length}`;
  $('stTopics').innerHTML = Object.entries(TOPICS).map(([t, T]) => {
    const s = st[t]; const p = s ? Math.round(s.ok / s.n * 100) : null;
    return `<tr><td>${T.ru}</td><td style="color:${p === null ? 'var(--mute)' : p < GOAL ? 'var(--bad)' : 'var(--ok)'}">${p === null ? 'нет данных' : p + '% (' + s.ok + '/' + s.n + ')'}</td></tr>`;
  }).join('');
  $('stHist').innerHTML = h.length ? h.slice().reverse().map(x => `<tr><td>${new Date(x.at).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td><td>${x.ok}/${x.n} · <b>${x.pct}%</b></td></tr>`).join('') : '<tr><td class="goal">Пока нет пройденных тестов</td></tr>';
}
confirmBtn($('stReset'), 'Сбросить весь прогресс', () => { ['hist', 'topic', 'drill'].forEach(k => localStorage.removeItem(K(k))); renderStats(); renderHist(); });

/* кнопка с подтверждением: первое нажатие спрашивает «Точно?» */
function confirmBtn(b, label, fn) {
  b.onclick = () => {
    if (!b.dataset.s) { b.dataset.s = 1; b.textContent = 'Точно? Нажми ещё раз'; setTimeout(() => { delete b.dataset.s; b.textContent = label; }, 3000); return; }
    delete b.dataset.s; b.textContent = label; fn();
  };
}

/* ---------- установка как приложение (PWA) */
let DP = null;
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const hideInst = () => { $('inst').classList.add('hide'); store('installed', 1); };
let framed = false; try { framed = window.top !== window; } catch (e) { framed = true; }
// внутри чужой страницы (iframe) установить приложение нельзя — баннер не показываем
if (standalone) hideInst();
else if (!framed && !store('installed')) $('inst').classList.remove('hide');
addEventListener('beforeinstallprompt', e => { e.preventDefault(); DP = e; });
addEventListener('appinstalled', hideInst);
$('instBtn').onclick = async () => {
  if (DP) { DP.prompt(); const r = await DP.userChoice; DP = null; if (r && r.outcome === 'accepted') hideInst(); return; }
  const h = $('ihelp'); h.classList.remove('hide');
  h.innerHTML = /iphone|ipad|ipod/i.test(navigator.userAgent) ? 'iPhone: в Safari нажми «Поделиться» → «На экран Домой».' : 'Открой меню браузера ⋮ → «Установить приложение» (или «Добавить на главный экран»).';
};
$('instHide').onclick = hideInst;
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

init();

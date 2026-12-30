/* =========================================================
   Sprachweg Lernen – منطق المنصة
   - الدخول بالبريد والرمز المؤقت، ثم تغيير كلمة السر إجباريًا في أول دخول.
   - الأسئلة تُقرأ من Supabase (للمسجّلين فقط)، والتصحيح يتم في قاعدة البيانات.
   - الصوت والصور في Storage (المجلد medien)، بروابط مؤقتة.
   ========================================================= */
{
const C = window.SW_CONFIG || {};
const configured = !!(C.SUPABASE_URL && !String(C.SUPABASE_URL).startsWith('['));
const sb = configured ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY) : null;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* نصوص الدروس: نسمح فقط بـ <br> و <bdi lang="de"> */
const rich = s => esc(s).replace(/&lt;br&gt;/g, '<br>').replace(/&lt;bdi lang=&quot;de&quot;&gt;/g, '<bdi lang="de">').replace(/&lt;\/bdi&gt;/g, '</bdi>');
const fmt = x => (Math.round(x * 100) / 100).toString().replace('.', ',');
const VIEWS = ['loading', 'login', 'password', 'name', 'kurs', 'hw', 'lehrer'];
function show(v){ VIEWS.forEach(x => $('v-' + x).classList.toggle('hidden', x !== v)); window.scrollTo(0, 0);
  if (v !== 'hw' && $('vid') && $('vid').dataset.yt){ $('vid').innerHTML = ''; delete $('vid').dataset.yt; $('vid').classList.add('hidden'); } }
function msg(id, text, ok){ const el = $(id); el.textContent = text; el.className = 'msg ' + (ok ? 'ok' : 'bad'); el.classList.toggle('hidden', !text); }

/* ---------- أيقونات (موحّدة لكل الدروس) ---------- */
const ICON = {
  speaker: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  headphones: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15v-3a8 8 0 0 1 16 0v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="3" y="14" width="5" height="7" rx="2" fill="currentColor"/><rect x="16" y="14" width="5" height="7" rx="2" fill="currentColor"/></svg>',
  pen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 7l3 3" stroke="currentColor" stroke-width="2"/></svg>',
  sie: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 11l4-4 3 1.5L12 7l3 1 2-1 5 4-4 4-2 .5-2.5 2.5-2-1.5-2 1-2-2-1.5.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 7l-3 4 1.5 1 2.5-2 3.5 3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
  du: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 13V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v7c0 4-2.5 7-6 7-2.5 0-4-1.5-5.5-4L4 13a1.5 1.5 0 0 1 2.6-1.4L8 13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M19 3c1 .7 1.6 1.6 2 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg>',
  replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cross: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
};
/* Sie/Ihnen = formell (Händedruck), du/dir = informell (Winken) – auf den Antwort-Buttons */
function formalIcon(t){
  if (/^(Sie|Ihnen)$|\(Sie\)/.test(t)) return `<span class="fi" title="formell">${ICON.sie}</span>`;
  if (/^(du|dir)$|\(du\)/.test(t)) return `<span class="fi" title="informell">${ICON.du}</span>`;
  return '';
}
/* lateinische Wörter in arabischem Text isolieren */
const bidi = s => esc(s).replace(/[A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9 ,.'’×–\-]*[A-Za-zÄÖÜäöüß0-9×]|[A-Za-z]/g, m => `<bdi lang="de">${m}</bdi>`);

/* ---------- الصوت: مشغّل كبير (تشغيل/إيقاف، إعادة، سرعة 0,75×) ---------- */
/* كل صوت يأتي من ملفات الدرس فقط (لا صوت للمتصفح، لا TTS). إن غاب الملف، لا يظهر زر التشغيل. */
let rate = 1; try { rate = +localStorage.getItem('sw-rate') || 1; } catch(e){}
const A = { el: null, box: null, small: null };
const fmtT = t => isFinite(t) ? Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') : '0:00';
function player(key, label){
  return `<div class="pl" data-key="${esc(key)}"><button type="button" class="pl-btn" aria-label="Abspielen">${ICON.play}</button>
    <div class="pl-mid"><span class="pl-l">${esc(label || 'Hör zu')}</span><div class="pl-bar"><i></i></div></div>
    <span class="pl-t" dir="ltr">0:00</span>
    <button type="button" class="pl-speed" aria-pressed="${rate < 1}" title="langsamer">0,75×</button></div>`;
}
function stopAudio(){
  if (A.el){ A.el.pause(); A.el = null; }
  if (A.box){ A.box.classList.remove('on'); A.box.querySelector('.pl-btn').innerHTML = ICON.play; A.box = null; }
  if (A.small){ A.small.classList.remove('on'); A.small = null; }
}
function plToggle(box){
  if (A.box === box && A.el){
    if (A.el.paused){ A.el.play(); box.querySelector('.pl-btn').innerHTML = ICON.pause; }
    else { A.el.pause(); box.querySelector('.pl-btn').innerHTML = ICON.play; }
    return;
  }
  stopAudio();
  const url = aud(box.dataset.key);
  if (!url){ box.querySelector('.pl-l').textContent = 'Audio fehlt noch'; return; }
  const el = new Audio(url); el.preservesPitch = true; el.playbackRate = rate;
  A.el = el; A.box = box; box.classList.add('on');
  const btn = box.querySelector('.pl-btn'), bar = box.querySelector('.pl-bar i'), t = box.querySelector('.pl-t');
  btn.innerHTML = ICON.pause;
  el.ontimeupdate = () => { bar.style.width = (el.currentTime / el.duration * 100 || 0) + '%'; t.textContent = fmtT(el.currentTime); };
  el.onended = () => { btn.innerHTML = ICON.replay; bar.style.width = '100%'; box.classList.remove('on'); A.el = null; A.box = null; };
  el.play().catch(() => { btn.innerHTML = ICON.play; });
}
function plSeek(box, e){
  if (A.box !== box || !A.el || !A.el.duration) return;
  const r = e.currentTarget.getBoundingClientRect();
  A.el.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * A.el.duration;
}
function setRate(v){
  rate = v; try { localStorage.setItem('sw-rate', v); } catch(e){}
  if (A.el) A.el.playbackRate = v;
  document.querySelectorAll('.pl-speed').forEach(b => b.setAttribute('aria-pressed', v < 1));
}
function playShort(key, btn){
  stopAudio();
  const url = key && aud(key);
  if (!url) return;
  A.small = btn; btn.classList.add('on');
  const el = new Audio(url); el.playbackRate = rate; A.el = el;
  el.onended = el.onerror = () => { btn.classList.remove('on'); if (A.el === el) A.el = null; };
  el.play().catch(() => btn.classList.remove('on'));
}

/* ترجمة بالدارجة: اختيارية. إذا فتحها الطالب مرة، تبقى مفتوحة في الأسئلة الموالية */
let djOpen = false; try { djOpen = localStorage.getItem('sw-dj') === '1'; } catch(e){}
document.addEventListener('toggle', e => {
  if (e.target.classList && e.target.classList.contains('dj')){ djOpen = e.target.open; try { localStorage.setItem('sw-dj', djOpen ? '1' : '0'); } catch(x){} }
}, true);

/* ---------- الحالة ---------- */
let me = null, recovery = false;
let cur = null; // الواجب المفتوح

/* ---------- الدخول ---------- */
async function boot(){
  if (!sb){ show('login'); msg('loginErr', 'المنصة غير مربوطة بعد بقاعدة البيانات.'); return; }
  sb.auth.onAuthStateChange((ev) => {
    if (ev === 'PASSWORD_RECOVERY'){ recovery = true; setTimeout(afterLogin, 0); }
    if (ev === 'SIGNED_OUT'){ me = null; $('userBox').classList.add('hidden'); show('login'); }
  });
  const { data } = await sb.auth.getSession();
  if (data.session) await afterLogin(); else show('login');
}

async function afterLogin(){
  const { data: u } = await sb.auth.getUser();
  if (!u || !u.user){ show('login'); return; }
  const { data: p, error } = await sb.from('profiles').select('*').eq('id', u.user.id).single();
  if (error || !p){ show('login'); msg('loginErr', 'حسابك غير مكتمل. تواصل معنا على info@sprachweg.ma.'); return; }
  me = Object.assign({ email: u.user.email }, p);
  const n = me.full_name || 'طالب Sprachweg';
  $('userName').textContent = n; $('avatar').textContent = n.charAt(0).toUpperCase();
  $('userBox').classList.remove('hidden');
  if (recovery || me.must_change_password){
    $('pwHint').textContent = recovery
      ? 'اختر كلمة سر جديدة لحسابك.'
      : 'هذا أول دخول لك. لحماية حسابك، اختر كلمة سر خاصة بك بدل الرمز المؤقت.';
    $('pw1').value = $('pw2').value = ''; msg('pwErr', '');
    show('password'); return;
  }
  if (me.needs_name){ $('firstName').value = ''; msg('nameErr', ''); show('name'); setTimeout(() => $('firstName').focus(), 50); return; }
  route();
}

$('nameForm').addEventListener('submit', async e => {
  e.preventDefault();
  const n = $('firstName').value.trim().replace(/\s+/g, ' ');
  if (n.length < 2){ msg('nameErr', 'اكتب اسمك الأول (حرفان على الأقل).'); return; }
  $('nameBtn').disabled = true;
  const { data, error } = await sb.rpc('set_my_name', { p_name: n });
  $('nameBtn').disabled = false;
  if (error){ msg('nameErr', 'تعذّر الحفظ. حاول مرة أخرى.'); return; }
  me.full_name = data || n; me.needs_name = false;
  $('userName').textContent = me.full_name; $('avatar').textContent = me.full_name.charAt(0).toUpperCase();
  location.hash = 'kurs'; route();
});

$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('email').value.trim(), password = $('pw').value;
  if (!email || !password){ msg('loginErr', 'اكتب البريد الإلكتروني والرمز.'); return; }
  if (!sb) return;
  $('loginBtn').disabled = true; msg('loginErr', '');
  const { error } = await sb.auth.signInWithPassword({ email, password });
  $('loginBtn').disabled = false;
  if (error){ msg('loginErr', /invalid/i.test(error.message) ? 'البريد أو الرمز غير صحيح.' : 'تعذّر الدخول. حاول مرة أخرى.'); return; }
  $('pw').value = '';
  await afterLogin();
});

$('forgot').addEventListener('click', async () => {
  const email = $('email').value.trim();
  if (!email){ msg('loginErr', 'اكتب بريدك الإلكتروني أولًا، ثم اضغط "نسيت كلمة السر؟".'); $('email').focus(); return; }
  if (!sb) return;
  await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  msg('loginErr', 'إن كان هذا البريد مسجّلًا عندنا، ستصلك رسالة فيها رابط لاختيار كلمة سر جديدة.', true);
});

$('pwForm').addEventListener('submit', async e => {
  e.preventDefault();
  const a = $('pw1').value, b = $('pw2').value;
  if (a.length < 8){ msg('pwErr', 'كلمة السر يجب أن تكون 8 أحرف على الأقل.'); return; }
  if (a !== b){ msg('pwErr', 'كلمتا السر غير متطابقتين.'); return; }
  $('pwBtn').disabled = true;
  const { error } = await sb.auth.updateUser({ password: a });
  if (error){
    $('pwBtn').disabled = false;
    msg('pwErr', /different/i.test(error.message) ? 'اختر كلمة سر مختلفة عن الرمز المؤقت.' : 'تعذّر الحفظ. حاول مرة أخرى.');
    return;
  }
  await sb.rpc('password_changed');
  $('pwBtn').disabled = false;
  me.must_change_password = false; recovery = false;
  $('pw1').value = $('pw2').value = '';
  location.hash = 'kurs'; route();
});

$('logout').addEventListener('click', async () => { stopAudio(); if (sb) await sb.auth.signOut(); location.hash = ''; });

/* ---------- التنقل ---------- */
function route(){
  if (!me || me.must_change_password || me.needs_name || recovery) return;
  stopAudio();
  const h = location.hash.replace('#', '');
  if (h.startsWith('ha-')) return openHw(h.slice(3));
  if (h === 'lehrer' && me.role === 'teacher') return drawLehrer();
  return drawKurs();
}
window.addEventListener('hashchange', route);

/* ---------- أدوات قاعدة البيانات ---------- */
async function myBest(){
  const { data } = await sb.from('answers').select('homework_id, best_points').eq('user_id', me.id);
  const t = {}; (data || []).forEach(a => t[a.homework_id] = (t[a.homework_id] || 0) + +a.best_points); return t;
}
async function questionCounts(){
  const { data } = await sb.from('questions').select('homework_id');
  const n = {}; (data || []).forEach(q => n[q.homework_id] = (n[q.homework_id] || 0) + 1); return n;
}

/* ---------- لوحة الطالب ---------- */
async function drawKurs(){
  show('loading');
  const [{ data: hws }, counts, best, { data: myAns }, { data: mySubs }, myClosed] = await Promise.all([
    sb.from('homeworks').select('id, week, day, title, subtitle, sort, published, teile').order('week').order('sort'),
    questionCounts(), myBest(),
    sb.from('answers').select('homework_id').eq('user_id', me.id),
    sb.from('submissions').select('homework_id').eq('user_id', me.id),
    hwStates()
  ]);
  const list = hws || [];
  const week = list.length ? Math.max(...list.map(h => h.week)) : 1;
  const name = me.full_name || '';
  $('helloTitle').textContent = week === 1 ? `أهلاً ${name}، مرحبًا بك في أسبوعك الأول` : `أهلاً ${name}، هذا أسبوعك ${week}`;
  $('weekSub').textContent = `الأسبوع ${week} من 26 · المستوى A1`;
  $('weeks').innerHTML = Array.from({ length: 26 }, (_, i) => `<span class="${i < week ? 'now' : ''}"></span>`).join('');
  $('weeks').setAttribute('aria-label', `الأسبوع ${week} من 26`);
  drawFlight(week);
  $('motto').textContent = WEEK_MOTTO[Math.min(week, WEEK_MOTTO.length) - 1] || '';
  // نسبة التقدم: كل سؤال أجاب عنه وكل تسجيل أرسله يُحسب، حتى يرى الطالب تقدّمه ولو كان صغيرًا
  const pct = coursePct(list, counts, myAns || [], mySubs || []);
  $('pct').innerHTML = `<b dir="ltr">${pct.toLocaleString('fr-MA', { minimumFractionDigits: pct < 10 ? 2 : 1, maximumFractionDigits: pct < 10 ? 2 : 1 })} %</b>`;
  $('tasks').innerHTML = list.length ? list.map(h => {
    const t = best[h.id], max = counts[h.id] || 0;
    return `<div class="task on">
      <div class="day" lang="de">${esc(h.day)}</div>
      <div><h3 lang="de">${esc(h.title)}</h3><p lang="de" dir="ltr" style="text-align:right">Woche ${h.week} · ${esc(h.subtitle)}</p></div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        ${t !== undefined ? `<span class="tag done" dir="ltr">${fmt(t)} / ${max}</span>` : ''}
        ${dueTag((myClosed || {})[h.id] || {})}
        ${((myClosed || {})[h.id] || {}).reason
          ? `<a class="btn btn-line btn-sm" lang="de" href="#ha-${encodeURIComponent(h.id)}">Ansehen</a>`
          : `<a class="btn btn-red btn-sm" lang="de" href="#ha-${encodeURIComponent(h.id)}">${t !== undefined ? 'Weitermachen' : 'Starten'}</a>`}
      </div></div>`;
  }).join('') : '<p class="small">لا توجد واجبات منشورة بعد.</p>';
  $('teacherLink').classList.toggle('hidden', me.role !== 'teacher');
  show('kurs');
}

/* ---------- عبارة الأسبوع (فوق الواجبات) ----------
   عبارة لكل أسبوع بالترتيب: الأولى للأسبوع 1، الثانية للأسبوع 2، …
   إن لم توجد عبارة لأسبوع ما، تبقى آخر عبارة موجودة. */
const WEEK_MOTTO = [
  'رحلة الألف ميل تبدأ بخطوة'
];

/* ---------- نسبة التقدم في الدورة ----------
   الدورة = 26 أسبوعًا × 3 واجبات (الثلاثاء، الخميس، الجمعة).
   كل واجب جزء من 78، وداخل الواجب: كل سؤال أُجيب عنه + التسجيل الصوتي (إن وُجد). */
const WEEKS = 26, HW_PER_WEEK = 3;
function coursePct(hws, counts, ans, subs){
  let sum = 0;
  hws.forEach(h => {
    const speak = (h.teile || []).some(t => t.media && t.media.type === 'speak') ? 1 : 0;
    const total = (counts[h.id] || 0) + speak;
    if (!total) return;
    const done = ans.filter(a => a.homework_id === h.id).length + (speak && subs.some(x => x.homework_id === h.id) ? 1 : 0);
    sum += Math.min(1, done / total);
  });
  return Math.min(100, sum / (WEEKS * HW_PER_WEEK) * 100);
}

/* ---------- رحلة الطائرة: من المغرب (الأسبوع 1) إلى ألمانيا (الأسبوع 26) ---------- */
const PLANE = '<svg viewBox="0 0 80 36" aria-hidden="true"><path d="M8 13 2 3h7l11 10z" fill="currentColor"/><path d="M6 15h52c9 0 17 2 19 5-2 3-10 5-19 5H10c-4 0-6-2-6-5s2-5 2-5z" fill="currentColor"/><path d="M33 22 22 34h8l16-12z" fill="#000" opacity=".28"/><path d="M36 21 24 34h8l16-13z" fill="currentColor"/><path d="M66 17.5c3 .3 5.5 1 7 2.2h-7z" fill="#fff" opacity=".85"/>'+Array.from({length:7},(_, i)=>`<circle cx="${22+i*5.5}" cy="18.6" r="1.25" fill="#fff" opacity=".85"/>`).join('')+'</svg>';
let flightRO = null;
function drawFlight(week){
  const box = $('flight'); if (!box) return;
  const N = 26, w = Math.min(Math.max(week, 1), N);
  const alt = t => Math.sin(Math.PI * t) ** 2;           // على الأرض في البداية، أعلى نقطة في المنتصف، هبوط في النهاية
    const paint = () => {
    const W = box.clientWidth, H = box.clientHeight, top = 10, ground = H - 6, maxA = ground - top;
    if (!W) return;
    const pad = 26, pt = k => [pad + (k - 1) / (N - 1) * (W - 2 * pad), ground - alt((k - 1) / (N - 1)) * maxA];
    const path = ks => ks.map((k, i) => (i ? 'L' : 'M') + pt(k).map(v => v.toFixed(1)).join(' ')).join(' ');
    const steps = n => Array.from({ length: n }, (_, i) => 1 + i * (N - 1) / (n - 1));
    const all = steps(120), done = all.filter(k => k <= w);
    const [px, py] = pt(w), [qx, qy] = pt(Math.min(N, w + .5)), [rx, ry] = pt(Math.max(1, w - .5));
    const ang = Math.atan2(qy - ry, qx - rx) * 180 / Math.PI;
    box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        <line x1="0" y1="${ground}" x2="${W}" y2="${ground}" class="fl-ground"/>
        <path d="${path(all)}" class="fl-rest"/>
        ${done.length > 1 ? `<path d="${path(done.concat([w]))}" class="fl-done"/>` : ''}
      </svg>
      <span class="fl-plane" style="left:${px}px;top:${py}px;transform:translate(-50%,-60%) rotate(${ang.toFixed(1)}deg)">${PLANE}</span>`;
  };
  paint();
  if (!flightRO){ flightRO = new ResizeObserver(() => paint()); }
  flightRO.disconnect(); flightRO.observe(box);
}

/* ---------- الواجب: شاشة لكل سؤال ---------- */
const DAYS = { Mo: 'Montag', Di: 'Dienstag', Mi: 'Mittwoch', Do: 'Donnerstag', Fr: 'Freitag', Sa: 'Samstag' };
const P = { bild: f => `${cur.hw.id}/bilder/${f}`, audio: k => `${cur.hw.id}/audio/${k}.mp3` };
const aud = key => cur && cur.urls[P.audio(key)];
function imgTag(im, cls){
  if (!im) return '';
  const u = cur.urls[P.bild(im.src)];
  return u ? `<img class="${cls || 'qimg'}" src="${esc(u)}" alt="${esc(im.alt || '')}" loading="lazy" decoding="async" onerror="this.remove()">` : '';
}
function mediaPaths(hw, qs){
  const p = new Set();
  (hw.teile || []).forEach(t => {
    if (t.image) p.add(P.bild(t.image.src));
    const m = t.media || {};
    if (m.audio) p.add(P.audio(m.audio));
    (m.words || []).forEach(w => { if (w.image) p.add(P.bild(w.image.src)); if (w.audio) p.add(P.audio(w.audio)); });
    Object.values(m.letters || {}).forEach(k => p.add(P.audio(k)));
  });
  qs.forEach(q => {
    const d = q.data || {};
    if (d.audio) p.add(P.audio(d.audio));
    if (d.image) p.add(P.bild(d.image.src));
    (d.rows || []).forEach(r => r.img && p.add(P.bild(r.img.src)));
    (d.cards || []).forEach(c => c.audio && p.add(P.audio(c.audio)));
  });
  return [...p];
}
async function sign(paths){
  paths = paths.filter(x => !cur.urls[x]);
  if (!paths.length) return;
  const { data } = await sb.storage.from('medien').createSignedUrls(paths, 4 * 3600);
  (data || []).forEach(d => { if (d.signedUrl && !d.error) cur.urls[d.path] = d.signedUrl; });
}

// Nach der Abgabe: Antworten + Korrektur vom Server (vorher nur, was in dieser Sitzung geprüft wurde)
async function loadCorrections(id){
  const { data } = await sb.rpc('my_corrections', { p_homework: id });
  Object.entries(data || {}).forEach(([qid, c]) => {
    const st = cur.st[qid] = cur.st[qid] || {};
    st.res = { points: +c.points, best: +c.best, right: c.right, after: c.after };
    st.saved = { points: +c.points, best: +c.best };
  });
  const extra = Object.values(cur.st).map(x => x.res && x.res.after && x.res.after.audio).filter(Boolean).map(P.audio);
  if (extra.length) await sign(extra);
}
async function openHw(id){
  show('loading');
  const [{ data: hw }, { data: qs }, { data: ans }, { data: subs }, cl] = await Promise.all([
    sb.from('homeworks').select('*').eq('id', id).single(),
    sb.from('questions').select('id, teil, sort, type, prompt, data').eq('homework_id', id).order('sort'),
    sb.from('answers').select('question_id, answer, points, best_points').eq('homework_id', id).eq('user_id', me.id),
    sb.from('submissions').select('id').eq('homework_id', id).eq('user_id', me.id).limit(1),
    hwStates()
  ]);
  if (!hw){ location.hash = 'kurs'; return; }
  const stt = (cl || {})[id] || {};
  cur = { hw, qs: qs || [], urls: {}, st: {}, sent: !!(subs && subs.length), i: 0, due: stt.due || null, due_local: stt.due_local || null, reason: stt.reason || null,
          closed: stt.reason === 'submitted' ? stt.closed_at : stt.reason === 'deadline' ? stt.due : null };
  (ans || []).forEach(a => cur.st[a.question_id] = { ans: a.answer, saved: { points: +a.points, best: +a.best_points } });
  if (cur.closed) await loadCorrections(id);
  await sign(mediaPaths(hw, cur.qs));
  // الشاشات: مقدمة الجزء (إن وُجدت) ثم سؤال في كل شاشة، ثم النتيجة
  const S = [];
  (hw.teile || []).forEach(t => {
    const qn = cur.qs.filter(q => q.teil === t.n), m = t.media || {};
    if (m.type === 'speak') S.push({ kind: 'speak', t });
    else if (m.type || (t.image && qn.length)) S.push({ kind: 'intro', t });
    qn.forEach((q, k) => S.push({ kind: 'q', t, q, k, n: qn.length }));
  });
  S.push({ kind: 'result' });
  cur.S = S;
  // المتابعة من أول سؤال لم يُجب عنه
  let i = S.findIndex(s => s.kind === 'q' && !cur.st[s.q.id]);
  if (i < 0) i = S.findIndex(s => s.kind === 'speak' && !cur.sent);
  if (i < 0) i = S.length - 1;
  else if (i > 0 && S[i - 1].kind === 'intro' && S[i - 1].t === S[i].t && !cur.qs.some(q => q.teil === S[i].t.n && cur.st[q.id])) i--;
  cur.i = i;
  $('hwTitle').textContent = `${hw.title} · Woche ${hw.week} · ${DAYS[hw.day] || hw.day}`;
  $('hwMeta').innerHTML = `<span lang="de" dir="ltr">${esc(hw.subtitle)}</span>` + dueTag(cur);
  show('hw'); draw();
}
const done = () => cur.qs.filter(q => cur.st[q.id] && (cur.st[q.id].res || cur.st[q.id].saved)).length;
const bestOf = id => { const s = cur.st[id]; if (!s) return null; const r = s.res ? s.res.best : null, v = s.saved ? s.saved.best : null; return Math.max(r ?? -1, v ?? -1) < 0 ? null : Math.max(r ?? 0, v ?? 0); };

function drawSteps(){
  const S = cur.S, at = S[cur.i];
  const parts = (cur.hw.teile || []).map(t => {
    const qn = cur.qs.filter(q => q.teil === t.n);
    const ok = qn.length ? qn.every(q => bestOf(q.id) !== null) : cur.sent;
    const first = S.findIndex(s => s.t === t);
    return `<button type="button" data-go="${first}" aria-current="${!!(at.t && at.t.n === t.n)}"><span class="dot ${ok ? 'ok' : ''}"></span>Teil ${t.n}</button>`;
  });
  parts.push(`<button type="button" data-go="${S.length - 1}" aria-current="${at.kind === 'result'}">Ergebnis</button>`);
  $('steps').innerHTML = parts.join(''); $('steps').dir = 'ltr';
  const c = $('steps').querySelector('[aria-current=true]'); if (c) c.scrollIntoView({ block: 'nearest', inline: 'center' });
}

function head(s){
  const t = s.t, total = cur.qs.length, d = done();
  return `<div class="prog" dir="ltr"><div class="prog-bar"><i style="width:${d / total * 100}%"></i></div><span lang="de">${d} / ${total}</span></div>
    <div class="teil-h" dir="ltr"><h2 lang="de">Teil ${t.n} – ${esc(t.de)}</h2>${s.kind === 'q' ? `<span class="pts" lang="de">Frage ${s.k + 1} von ${s.n}</span>` : ''}</div>
    ${t.hilfe ? `<details class="hilfe" ${s.kind !== 'q' || s.k === 0 ? 'open' : ''}><summary>شرح بالدارجة</summary><p>${bidi(t.hilfe)}</p></details>` : ''}`;
}
function nav(s, mid){
  const prev = cur.i > 0, nextLabel = cur.S[cur.i + 1] && cur.S[cur.i + 1].kind === 'result' ? 'Ergebnis' : 'Weiter';
  return `<div class="nav" dir="ltr" lang="de">
    <button class="btn btn-line" type="button" data-go="${cur.i - 1}" ${prev ? '' : 'disabled'}><svg aria-hidden="true" style="transform:scaleX(-1)"><use href="#arrow"/></svg>Zurück</button>
    ${mid || ''}
    <button class="btn ${mid && /data-act="check"/.test(mid) ? 'btn-line' : 'btn-red'}" type="button" data-go="${cur.i + 1}">${nextLabel}<svg aria-hidden="true"><use href="#arrow"/></svg></button></div>`;
}

// Video bleibt über allen Fragen des Teils stehen (wird beim Weiterblättern nicht neu geladen)
function drawVideo(s){
  const v = $('vid'), m = s.t && s.t.media;
  if (m && m.type === 'video' && m.youtube){
    if (v.dataset.yt !== m.youtube){
      v.innerHTML = `<div class="yt-wrap"><iframe class="yt-frame" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(m.youtube)}?rel=0&playsinline=1" title="${esc(m.title || 'Video')}" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>
        <p class="note" lang="de" dir="ltr">${esc(m.title || '')}</p>`;
      v.dataset.yt = m.youtube;
    }
    v.classList.remove('hidden');
  } else if (v.dataset.yt){ v.innerHTML = ''; delete v.dataset.yt; v.classList.add('hidden'); }
}
function draw(){
  stopAudio();
  const s = cur.S[cur.i], box = $('teil');
  drawVideo(s);
  drawSteps();
  if (s.kind === 'result') { box.innerHTML = result(); return; }
  let h = head(s);
  if (s.kind === 'intro') h += intro(s.t) + nav(s);
  if (s.kind === 'speak') h += speak(s.t) + nav(s);
  if (s.kind === 'q') h += question(s);
  box.innerHTML = h;
}

function intro(t){
  const m = t.media || {};
  let h = '';
  if (m.type === 'vocab'){
    h += `<div class="media"><h3 lang="de">Wortkarten</h3>${player(m.audio, 'Alle Wörter')}
      <div class="cards" lang="de" dir="ltr">${m.words.map((w, i) => {
        const pic = w.image ? imgTag(w.image, 'card-img') : w.letter ? `<span class="card-letter" aria-hidden="true">${esc(w.letter)}</span>` : '';
        return w.audio && aud(w.audio)
          ? `<button type="button" class="card" data-word="${i}">${pic}<span class="card-w"><span class="card-play">${ICON.play}</span>${esc(w.de)}</span></button>`
          : `<div class="card card-mute">${pic}<span class="card-w">${esc(w.de)}</span></div>`;
      }).join('')}</div></div>`;
  }
  if (t.image) h += imgTag(t.image, 'teil-img');
  if (m.type === 'video') h += `<p class="note" lang="de" dir="ltr">Sieh dir das Video oben an und beantworte dann die Fragen.</p>`;
  if (m.type === 'alphabet'){
    h += `<div class="media"><h3 lang="de">Das Alphabet</h3>${player(m.audio, 'Das Alphabet A–Z, Ä Ö Ü ß')}
      <div class="alpha" dir="ltr">${Object.entries(m.letters || {}).filter(([, k]) => aud(k)).map(([c]) => `<button type="button" data-letter="${esc(c)}" aria-label="${esc(c)} anhören">${esc(c)}</button>`).join('')}</div></div>`;
  }
  return h;
}

function question(s){
  const q = s.q, d = q.data || {}, st = cur.st[q.id] || {}, r = st.res, a = st.ans;
  const locked = !!r || !!cur.closed;
  let h = `<div class="q ${r ? (r.points >= 1 ? 'ok' : 'bad') : ''}" dir="ltr">`;
  h += imgTag(d.image);
  if (d.audio) h += `<div class="audio-q">${d.icon ? `<span class="qicon" title="${d.icon === 'pen' ? 'Diktat' : 'Hören'}">${ICON[d.icon]}</span>` : ''}${player(d.audio, d.icon === 'pen' ? 'Diktat' : 'Hör zu')}</div>`;
  h += `<p class="q-t" lang="de">${rich(q.prompt)}</p>`;
  if (d.darija) h += `<details class="dj" dir="rtl" ${djOpen ? 'open' : ''}><summary>ترجمة بالدارجة</summary><p>${bidi(d.darija)}</p></details>`;
  if (q.type === 'mc'){
    h += `<div class="opts" role="radiogroup" lang="de">` + d.options.map((o, k) => {
      const mark = r ? (o === r.right ? 'is-right' : (o === a ? 'is-wrong' : '')) : '';
      return `<label class="opt ${mark}"><input type="radio" name="${esc(q.id)}" value="${k}" ${a === o ? 'checked' : ''} ${locked ? 'disabled' : ''}><span>${formalIcon(o)}${esc(o)}</span></label>`;
    }).join('') + `</div>`;
  }
  if (q.type === 'text'){
    h += `<input class="txt" lang="de" type="text" data-q="${esc(q.id)}" value="${esc(typeof a === 'string' ? a : '')}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" ${locked ? 'disabled' : ''} aria-label="Antwort" placeholder="…">`;
  }
  if (q.type === 'match'){
    h += `<div class="match">` + d.rows.map((row, k) => {
      const v = Array.isArray(a) ? a[k] : null;
      const rc = r ? (r.right[k] === v ? 'row-ok' : 'row-bad') : '';
      const left = row.img ? imgTag(row.img, 'row-img') : `<span lang="de">${esc(row.text)}</span>`;
      return `<div class="match-row ${rc}"><div class="l">${left}</div>
        <select data-q="${esc(q.id)}" data-k="${k}" lang="de" ${locked ? 'disabled' : ''} aria-label="wählen">
          <option value="">– wählen –</option>${d.choices.map(c => `<option ${v === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select></div>`;
    }).join('') + `</div>`;
  }
  if (q.type === 'order') h += orderUI(q, a, r);
  if (r){
    let t;
    if (r.points >= 1) t = `<b>${ICON.check} Richtig!</b>`;
    else if (q.type === 'order') t = `<b>${ICON.cross} ${fmt(r.points * d.cards.length)} von ${d.cards.length} Plätzen richtig.</b> Die richtige Reihenfolge steht unten.`;
    else if (q.type === 'match') t = `<b>${ICON.cross} ${fmt(r.points * d.rows.length)} von ${d.rows.length} richtig.</b> Lösung: ${d.rows.map((row, k) => `<span>${row.text ? esc(row.text) + ' → ' : (k + 1) + '. '}${esc(r.right[k])}</span>`).join(' · ')}`;
    else t = `<b>${ICON.cross} Leider falsch.</b> Lösung: <span>${esc(r.right)}</span>`;
    h += `<div class="mark" lang="de" dir="ltr" role="status">${t}</div>`;
    if (r.after && r.after.dialog){
      h += `<div class="after"><p class="after-t" lang="de">${q.type === 'order' ? 'Richtige Reihenfolge:' : 'Hör dir den Dialog an:'}</p>${r.after.audio ? player(r.after.audio, 'Dialog') : ''}
        <ol class="dialog" lang="de" dir="ltr">${r.after.dialog.map(l => `<li>${esc(l)}</li>`).join('')}</ol></div>`;
    }
  } else if (cur.closed){
    h += `<div class="mark" lang="de" dir="ltr">${ICON.cross} Nicht beantwortet.</div>`;
  } else if (st.saved){
    h += `<div class="mark was" lang="de" dir="ltr">Schon beantwortet · ${st.saved.best >= 1 ? 'richtig' : fmt(st.saved.best) + ' / 1'} · du kannst es nochmal versuchen.</div>`;
  }
  h += `</div>`;
  const mid = cur.closed ? '' : r ? (r.points < 1 ? `<button class="btn btn-line" type="button" data-act="retry">${ICON.replay}Nochmal</button>` : '')
                : `<button class="btn btn-red" type="button" data-act="check" ${hasAnswer(q) ? '' : 'disabled'}>${q.type === 'order' ? 'Antworten' : 'Prüfen'}</button>`;
  h += nav(s, mid) + `<p class="msg bad hidden" id="teilErr" role="alert" style="margin-top:12px"></p>`;
  return h;
}
/* ---------- Dialog ordnen: Karten antippen → nächster freier Platz; Platz antippen → zurück ---------- */
function orderAns(q){
  const st = cur.st[q.id] = cur.st[q.id] || {};
  if (!Array.isArray(st.ans) || st.ans.length !== q.data.cards.length) st.ans = q.data.cards.map(() => null);
  return st.ans;
}
function orderUI(q, a, r){
  const cards = q.data.cards, n = cards.length, slots = Array.isArray(a) && a.length === n ? a : cards.map(() => null);
  const say = k => cards[k].audio && aud(cards[k].audio) ? `<button type="button" class="say" data-say="${k}" aria-label="Satz anhören">${ICON.speaker}</button>` : '';
  const idx = t => cards.findIndex(c => c.text === t);
  let h = `<ol class="slots" lang="de">` + slots.map((t, j) => {
    const k = idx(t), cls = r ? (r.right[j] === t ? 'slot-ok' : 'slot-bad') : '';
    return `<li class="slot ${t ? 'full' : ''} ${cls}"><span class="slot-n">${j + 1}</span>${t
      ? `<button type="button" class="slot-t" ${r ? 'disabled' : `data-slot="${j}" aria-label="Zurücklegen: ${esc(t)}"`}>${esc(t)}</button>${say(k)}${r ? (cls === 'slot-ok' ? ICON.check : ICON.cross) : ''}`
      : `<span class="slot-e">frei</span>`}</li>`;
  }).join('') + `</ol>`;
  const pool = cards.map((c, k) => k).filter(k => !slots.includes(cards[k].text));
  if (!r) h += pool.length ? `<p class="pool-t" lang="de">Tippe die Sätze in der richtigen Reihenfolge an:</p><div class="pool" lang="de">` + pool.map(k =>
      `<div class="ocard"><button type="button" class="ocard-t" data-card="${k}">${esc(cards[k].text)}</button>${say(k)}</div>`).join('') + `</div>`
    : `<p class="pool-t" lang="de">Alle Plätze sind voll. Tippe auf einen Satz, um ihn zurückzulegen – oder drücke „Antworten“.</p>`;
  return h;
}
function orderPut(k){
  const q = cur.S[cur.i].q, a = orderAns(q), j = a.indexOf(null);
  if (j < 0 || cur.st[q.id].res) return;
  a[j] = q.data.cards[k].text; draw();
}
function orderTake(j){
  const q = cur.S[cur.i].q, a = orderAns(q);
  if (cur.st[q.id].res) return;
  a[j] = null; draw();
}
function hasAnswer(q){
  const a = (cur.st[q.id] || {}).ans;
  if (q.type === 'match') return Array.isArray(a) && a.some(Boolean);
  if (q.type === 'order') return Array.isArray(a) && a.length === q.data.cards.length && a.every(Boolean);
  return typeof a === 'string' && a.trim() !== '';
}
function setAns(id, v){
  const st = cur.st[id] = cur.st[id] || {};
  st.ans = v;
  const q = cur.qs.find(x => x.id === id), b = document.querySelector('[data-act="check"]');
  if (b) b.disabled = !hasAnswer(q);
}

async function check(){
  const s = cur.S[cur.i], q = s.q, st = cur.st[q.id], btn = document.querySelector('[data-act="check"]');
  btn.disabled = true;
  const { data, error } = await sb.rpc('check_answer', { p_question: q.id, p_answer: st.ans });
  if (error && /homework closed/.test(error.message || '')){ const s2 = (await hwStates())[cur.hw.id] || {}; cur.reason = s2.reason || 'deadline'; cur.due = s2.due; cur.due_local = s2.due_local; cur.closed = s2.closed_at || s2.due || new Date().toISOString(); await loadCorrections(cur.hw.id); draw(); return; }
  if (error){ btn.disabled = false; msg('teilErr', 'Fehler. Bitte nochmal versuchen. / وقع مشكل، عاود جرّب.'); return; }
  st.res = { points: +data.points, best: +data.best, right: data.right, after: data.after };
  st.saved = { points: +data.points, best: +data.best };
  if (data.after && data.after.audio) await sign([P.audio(data.after.audio)]);
  draw();
  const m = document.querySelector('.mark'); if (m) m.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  if (q.type === 'order'){ const pl = document.querySelector('.after .pl'); if (pl) plToggle(pl); }
}

const TZ = 'Africa/Casablanca';
const fmtDate = d => new Date(d).toLocaleString('fr-MA', { dateStyle: 'short', timeStyle: 'short', timeZone: TZ });
// Frist: der Server liefert die Ortszeit Marokko schon fertig („2027-01-06 18:00“), unabhängig von der Zeitzone des Geräts
const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
function fmtDue(loc){
  const m = /^(\d{4})-(\d\d)-(\d\d) (\d\d:\d\d)/.exec(loc || ''); if (!m) return '';
  return `${WT[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()]}, ${m[3]}.${m[2]}. ${m[4]} Uhr`;
}
function left(d){                      // „noch 2 Tage“ / „noch 5 Std.“
  const ms = new Date(d) - Date.now(); if (ms <= 0) return '';
  const h = Math.floor(ms / 36e5); return h >= 48 ? `noch ${Math.floor(h / 24)} Tage` : h >= 1 ? `noch ${h} Std.` : `noch ${Math.max(1, Math.round(ms / 6e4))} Min.`;
}
// Status vom Server: Frist, Abgabe, gesperrt (abgegeben oder Frist vorbei)
async function hwStates(){ const { data } = await sb.rpc('my_hw_states'); return data || {}; }
function dueTag(st){
  if (st.reason === 'submitted') return ` <span class="tag done" lang="de">Abgegeben ✓</span>`;
  if (st.reason === 'deadline') return ` <span class="tag late" lang="de" dir="ltr">Frist vorbei · ${esc(fmtDue(st.due_local))}</span>`;
  if (st.due) return ` <span class="tag due" lang="de" dir="ltr">Abgabe bis ${esc(fmtDue(st.due_local))} · ${esc(left(st.due))}</span>`;
  return '';
}
function submitBox(open, speakT){
  if (cur.reason === 'deadline') return `<div class="closed late" dir="ltr" lang="de">${ICON.cross}<div><b>Die Abgabefrist ist vorbei (${esc(fmtDue(cur.due_local))}).</b><span>Deine Antworten wurden automatisch abgegeben. Du kannst alles ansehen, aber nichts mehr ändern.</span></div></div>`;
  if (cur.closed) return `<div class="closed" dir="ltr" lang="de">${ICON.check}<div><b>Abgegeben am ${esc(fmtDate(cur.closed))}</b><span>Du kannst alles ansehen, aber nichts mehr ändern.</span></div></div>`;
  const miss = [open ? `${open} Fragen ohne Antwort` : '', speakT && !cur.sent ? 'keine Aufnahme (Teil ' + speakT.n + ')' : ''].filter(Boolean);
  return `<div class="submit">
    <h3 lang="de">Hausaufgabe abgeben</h3>
    <p class="small">ملي تسلّم الواجب، كيتقفل: تقدر تشوف الأجوبة والتصحيح، ولكن ما تقدرش تعاود ولا تبدّل. قبل ما تسلّم، تقدر تعاود أي سؤال شحال ما بغيتي.</p>
    ${cur.due ? `<p class="due-line" lang="de" dir="ltr">Abgabe bis <b>${esc(fmtDue(cur.due_local))}</b> (${esc(left(cur.due))}). Danach wird die Hausaufgabe automatisch geschlossen.</p>` : ''}
    ${miss.length ? `<p class="warn" lang="de" dir="ltr">${ICON.cross} Noch offen: ${esc(miss.join(' · '))}</p>` : ''}
    <button class="btn btn-red" type="button" data-act="close" lang="de">Hausaufgabe abgeben</button></div>`;
}
async function closeHw(){
  const open = cur.qs.filter(q => bestOf(q.id) === null).length;
  if (!confirm((open ? `باقي ${open} أسئلة بلا جواب. ` : '') + 'واش متأكد بغيتي تسلّم الواجب؟ من بعد ما تقدرش تبدّل الأجوبة.')) return;
  const { data, error } = await sb.rpc('close_homework', { p_homework: cur.hw.id });
  if (error && /homework closed/.test(error.message || '')){ location.reload(); return; }
  if (error){ alert('وقع مشكل، عاود جرّب.'); return; }
  cur.closed = data || new Date().toISOString(); cur.reason = 'submitted';
  await loadCorrections(cur.hw.id); draw();
}
function result(){
  const teile = (cur.hw.teile || []);
  const graded = teile.filter(t => cur.qs.some(q => q.teil === t.n));
  const speakT = teile.find(t => t.media && t.media.type === 'speak');
  const max = cur.qs.length, total = cur.qs.reduce((s, q) => s + (bestOf(q.id) || 0), 0);
  const open = cur.qs.filter(q => bestOf(q.id) === null).length;
  const p = max ? Math.round(total / max * 100) : 0;
  return `<div class="teil-h" dir="ltr"><h2 lang="de">Ergebnis</h2></div>
    <p class="hint">${cur.closed ? (cur.reason === 'deadline' ? `فات الوقت ديال التسليم، والواجب تسلّم بوحدو.` : `سلّمتي هاد الواجب.`) + ` تقدر تشوف الأجوبة ديالك والتصحيح، ولكن ما تقدرش تبدّل والو.`
      : open ? `باقي ${open} ${open > 10 ? 'سؤال' : 'أسئلة'} ما جاوبتيش عليهم. ترجع ليهم ملي بغيتي.` : `برافو ${esc(me.full_name || '')}! هادي أحسن نتيجة ديالك.`}</p>
    <div class="result">
      <div class="ring" style="--p:${p}"><div dir="ltr">${fmt(total)}<small lang="de">von ${max}</small></div></div>
      <div><h3 lang="de">Punkte pro Teil</h3><div class="rows" dir="ltr">
        ${graded.map(t => { const qn = cur.qs.filter(q => q.teil === t.n), sc = qn.reduce((a, q) => a + (bestOf(q.id) || 0), 0);
          return `<div><span class="t" lang="de">Teil ${t.n} · ${esc(t.de)}</span><i><b style="width:${sc / qn.length * 100}%"></b></i><span>${fmt(sc)}/${qn.length}</span></div>`; }).join('')}
        ${speakT ? `<div><span class="t" lang="de">Teil ${speakT.n} · ${esc(speakT.de)}</span><span lang="de" class="${cur.sent ? 'sent' : 'small'}">${cur.sent ? 'Gesendet ✓' : 'Nicht gesendet'}</span><span></span></div>` : ''}
      </div></div>
    </div>
    ${submitBox(open, speakT)}
    <div class="nav" dir="ltr" lang="de"><button class="btn btn-line" type="button" data-go="${cur.i - 1}"><svg aria-hidden="true" style="transform:scaleX(-1)"><use href="#arrow"/></svg>Zurück</button>
      <a class="btn btn-red" href="#kurs">Zu meinen Aufgaben</a></div>`;
}

/* ---------- Teil 6: التسجيل (30–60 ثانية) ---------- */
const REC_MIN = 30, REC_MAX = 60;
let rec = null, chunks = [], recT0 = 0, recTimer = null, pending = null, pendingSec = 0;
function speak(t){
  const m = t.media || {};
  if (cur.closed) return `<div class="speak">${imgTag(t.image, 'teil-img')}<blockquote lang="de" dir="ltr">${esc(m.de || '')}</blockquote>
    <p class="msg ${cur.sent ? 'ok' : 'bad'}" lang="de" dir="ltr">${cur.sent ? 'Gesendet ✓' : 'Keine Aufnahme gesendet.'} Die Hausaufgabe ist abgegeben.</p></div>`;
  return `<div class="speak">${imgTag(t.image, 'teil-img')}
    <blockquote lang="de" dir="ltr">${esc(m.de || '')}</blockquote>
    <div class="rec" dir="ltr">
      <button class="rec-btn" type="button" id="recBtn" aria-label="Aufnahme starten">${ICON.mic}</button>
      <div><div class="rec-t" id="recT">0:00 / 1:00</div><div class="rec-bar"><i id="recBar"></i></div>
      <label class="file" lang="de">oder Datei wählen<input type="file" id="recFile" accept="audio/*"></label></div>
    </div>
    <div id="recOut">${cur.sent ? '<p class="msg ok" lang="de" dir="ltr">Gesendet ✓ – du kannst eine neue Aufnahme schicken, bis du die Hausaufgabe abgibst.</p>' : ''}</div></div>`;
}
async function toggleRec(){
  const btn = $('recBtn');
  if (rec && rec.state === 'recording'){ rec.stop(); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    rec = new MediaRecorder(stream); chunks = [];
    rec.ondataavailable = e => chunks.push(e.data);
    rec.onstop = () => {
      clearInterval(recTimer); stream.getTracks().forEach(t => t.stop());
      btn.classList.remove('rec-on'); btn.setAttribute('aria-label', 'Neu aufnehmen');
      preview(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }), (Date.now() - recT0) / 1000);
    };
    rec.start(); recT0 = Date.now(); btn.classList.add('rec-on'); btn.setAttribute('aria-label', 'Aufnahme stoppen');
    $('recOut').innerHTML = '';
    recTimer = setInterval(() => {
      const sec = (Date.now() - recT0) / 1000;
      $('recT').textContent = fmtT(sec) + ' / 1:00'; $('recBar').style.width = Math.min(100, sec / REC_MAX * 100) + '%';
      $('recBar').classList.toggle('ok', sec >= REC_MIN);
      if (sec >= REC_MAX) rec.stop();
    }, 250);
  } catch(e){
    $('recOut').innerHTML = '<p class="msg bad">ما قدرناش نوصلو للميكروفون. سمح بيه فالمتصفح، ولا ختار ملف صوتي.</p>';
  }
}
function preview(blob, sec){
  pending = blob; pendingSec = sec || 0;
  const short = sec && sec < REC_MIN;
  $('recOut').innerHTML = `<audio controls src="${URL.createObjectURL(blob)}"></audio>
    ${short ? `<p class="msg bad" lang="de" dir="ltr">Nur ${Math.round(sec)} Sekunden. Bitte mindestens 30 Sekunden sprechen.</p>` : ''}
    <div style="margin-top:12px"><button class="btn btn-red" type="button" id="send" lang="de" ${short ? 'disabled' : ''}>Senden</button></div>`;
}
async function send(){
  if (!pending) return;
  const btn = $('send'); btn.disabled = true; btn.textContent = '…';
  const type = pending.type || 'audio/webm';
  const ext = (type.split('/')[1] || 'webm').split(';')[0].replace('mpeg', 'mp3').replace('x-m4a', 'm4a');
  const path = `${me.id}/${cur.hw.id}-${Date.now()}.${ext}`;
  const up = await sb.storage.from('sprechen').upload(path, pending, { contentType: type });
  if (up.error){ btn.disabled = false; btn.textContent = 'Senden'; $('recOut').insertAdjacentHTML('beforeend', '<p class="msg bad">ما تصيفطش. عاود جرّب.</p>'); return; }
  const ins = await sb.from('submissions').insert({ homework_id: cur.hw.id, path });
  if (ins.error){ btn.disabled = false; btn.textContent = 'Senden'; $('recOut').insertAdjacentHTML('beforeend', '<p class="msg bad">ما تصيفطش. عاود جرّب.</p>'); return; }
  cur.sent = true; pending = null; drawSteps();
  $('recOut').innerHTML = '<p class="msg ok" lang="de" dir="ltr">Gesendet ✓ – die Lehrkraft hört deine Aufnahme.</p>';
}

/* ---------- صفحة الأستاذ ---------- */
async function saveDue(el){
  const v = $('due-' + el.dataset.due).value;
  const { error } = await sb.rpc('set_due', { p_homework: el.dataset.due, p_due: v ? v.replace('T', ' ') : '' });
  if (error){ alert('وقع مشكل: ' + error.message); return; }
  drawLehrer();
}
async function reopenHw(el){
  if (!confirm(`فتح الواجب من جديد لـ ${el.dataset.name}؟ تبقى أجوبته، ويستطيع أن يغيّرها ثم يسلّم مرة أخرى. إذا كان الموعد قد انتهى، يحصل على يومين إضافيين.`)) return;
  const { error } = await sb.rpc('reopen_homework', { p_user: el.dataset.reopen, p_homework: el.dataset.hw });
  if (error){ alert('وقع مشكل: ' + error.message); return; }
  drawLehrer();
}
async function drawLehrer(){
  show('loading');
  const [{ data: profs }, { data: hws }, { data: qs }, { data: ans }, { data: subs }, { data: closed }, states] = await Promise.all([
    sb.from('profiles').select('id, full_name, role, must_change_password, is_guest, needs_name, guest_label').order('full_name'),
    sb.from('homeworks').select('id, week, title, day, teile, due_at').order('week').order('sort'),
    sb.from('questions').select('id, homework_id, teil'),
    sb.from('answers').select('user_id, homework_id, teil, best_points, first_points, updated_at'),
    sb.from('submissions').select('user_id, homework_id, path, created_at').order('created_at', { ascending: false }),
    sb.from('hw_closed').select('user_id, homework_id, closed_at'),
    hwStates()
  ]);
  // الطلبة الرسميون أولًا، ثم ضيوف الحصة التجريبية الذين دخلوا فعلًا
  const students = (profs || []).filter(p => p.role === 'student' && !p.is_guest);
  const guests = (profs || []).filter(p => p.role === 'student' && p.is_guest && !p.needs_name)
    .sort((a, b) => a.guest_label.localeCompare(b.guest_label));
  let urls = {};
  if (subs && subs.length){
    const { data } = await sb.storage.from('sprechen').createSignedUrls(subs.map(s => s.path), 3600);
    (data || []).forEach(d => { if (d.signedUrl) urls[d.path] = d.signedUrl; });
  }
  $('results').innerHTML = (hws || []).map(h => {
    const qn = (qs || []).filter(q => q.homework_id === h.id), max = qn.length;
    const teile = [...new Set(qn.map(q => q.teil))].sort((a, b) => a - b);
    const per = t => qn.filter(q => q.teil === t).length;
    const row = s => {
      const mine = (ans || []).filter(a => a.user_id === s.id && a.homework_id === h.id);
      const sum = f => mine.reduce((x, a) => x + +a[f], 0);
      const last = mine.reduce((x, a) => a.updated_at > x ? a.updated_at : x, '');
      const sub = (subs || []).find(x => x.user_id === s.id && x.homework_id === h.id);
      const cl = (closed || []).find(x => x.user_id === s.id && x.homework_id === h.id);
      const late = !cl && h.due_at && new Date() > new Date(h.due_at);
      return `<tr><td>${esc(s.full_name)}${s.is_guest ? ` <span class="small" dir="ltr">(${esc(s.guest_label)})</span>` : ''}${s.must_change_password && !s.is_guest ? ' <span class="tag">لم يدخل بعد</span>' : ''}</td>
        ${teile.map(t => { const m = mine.filter(a => a.teil === t); return `<td class="num">${m.length ? fmt(m.reduce((x, a) => x + +a.best_points, 0)) + '/' + per(t) : '–'}</td>`; }).join('')}
        <td class="num"><b>${mine.length ? fmt(sum('best_points')) + '/' + max : '–'}</b></td>
        <td class="num">${mine.length ? fmt(sum('first_points')) : '–'}</td>
        <td class="num">${last ? esc(new Date(last).toLocaleString('fr-MA', { dateStyle: 'short', timeStyle: 'short' })) : '–'}</td>
        <td>${sub ? (urls[sub.path] ? `<audio controls preload="none" src="${esc(urls[sub.path])}"></audio>` : '✓') : '–'}</td>
        <td>${cl ? `<span class="sent">✓ ${esc(fmtDate(cl.closed_at))}</span>` : late ? '<span class="late-t">انتهى الوقت</span>' : '<span class="small">لم يسلّم بعد</span>'}
          ${cl || late ? `<br><button type="button" class="linkbtn" data-reopen="${esc(s.id)}" data-hw="${esc(h.id)}" data-name="${esc(s.full_name)}">فتح من جديد</button>` : ''}</td></tr>`;
    };
    const rows = students.map(row).join('')
      + (guests.length ? `<tr class="tbl-sep"><td colspan="${teile.length + 6}">ضيوف الحصة التجريبية (${guests.length})</td></tr>` + guests.map(row).join('') : '');
    return `<h3 class="tbl-h" lang="de">Woche ${h.week} · ${esc(h.title)}</h3>
      <div class="due-set"><label>آخر موعد للتسليم (بتوقيت المغرب): <input type="datetime-local" id="due-${esc(h.id)}" value="${(states[h.id] || {}).due_local ? esc(states[h.id].due_local.replace(' ', 'T')) : ''}"></label>
        <button type="button" class="btn btn-line btn-sm" data-due="${esc(h.id)}">حفظ</button>
        <span class="small">${(states[h.id] || {}).due_local ? 'الحالي: <span lang="de" dir="ltr">' + esc(fmtDue(states[h.id].due_local)) + '</span>' : 'بدون موعد بعد'}</span></div>
      <div class="scroll"><table class="tbl" lang="de"><thead><tr><th>Name</th>
      ${teile.map(t => `<th>T${t}</th>`).join('')}<th>Beste</th><th title="Punkte beim 1. Versuch">1. Versuch</th><th>Zuletzt</th><th>Sprechen</th><th>Abgabe</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="${teile.length + 6}">لا يوجد طلبة بعد.</td></tr>`}</tbody></table></div>`;
  }).join('') || '<p class="small">لا توجد واجبات.</p>';
  $('subs').innerHTML = subs && subs.length ? `<table class="tbl"><thead><tr><th>الطالب</th><th>الواجب</th><th>التاريخ</th><th>التسجيل</th></tr></thead><tbody>
    ${subs.map(s => `<tr><td>${esc(((profs || []).find(p => p.id === s.user_id) || {}).full_name || '')}</td><td lang="de">${esc(s.homework_id)}</td><td class="num">${esc(new Date(s.created_at).toLocaleString('fr-MA', { dateStyle: 'short', timeStyle: 'short' }))}</td><td>${urls[s.path] ? `<audio controls preload="none" src="${esc(urls[s.path])}"></audio>` : '–'}</td></tr>`).join('')}
  </tbody></table>` : '<p class="small">لا توجد تسجيلات بعد.</p>';
  show('lehrer');
}

/* ---------- الأحداث ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('button, .pl-bar');
  if (!el) return;
  const box = el.closest('.pl');
  if (box){
    if (el.classList.contains('pl-btn')) return plToggle(box);
    if (el.classList.contains('pl-speed')) return setRate(rate < 1 ? 1 : .75);
    if (el.classList.contains('pl-bar')) return plSeek(box, { currentTarget: el, clientX: e.clientX });
  }
  if (el.dataset.go !== undefined){
    const i = +el.dataset.go; if (i < 0 || i >= cur.S.length) return;
    cur.i = i; draw(); $('v-hw').scrollIntoView(); return;
  }
  if (el.dataset.act === 'check') return check();
  if (el.dataset.act === 'retry'){ const q = cur.S[cur.i].q; if (cur.closed) return; delete cur.st[q.id].res; cur.st[q.id].ans = q.type === 'match' ? q.data.rows.map(() => null) : q.type === 'order' ? q.data.cards.map(() => null) : (q.type === 'text' ? '' : null); draw(); return; }
  if (el.dataset.act === 'close') return closeHw();
  if (el.dataset.reopen) return reopenHw(el);
  if (el.dataset.due) return saveDue(el);
  if (el.id === 'recBtn') return toggleRec();
  if (el.id === 'send') return send();
  if (el.dataset.word !== undefined){
    const w = cur.S[cur.i].t.media.words[+el.dataset.word];
    return playShort(w.audio, el);
  }
  if (el.dataset.letter) return playShort(cur.S[cur.i].t.media.letters[el.dataset.letter], el);
  if (el.dataset.say !== undefined){ const c = cur.S[cur.i].q.data.cards[+el.dataset.say]; return playShort(c.audio, el); }
  if (el.dataset.card !== undefined) return orderPut(+el.dataset.card);
  if (el.dataset.slot !== undefined) return orderTake(+el.dataset.slot);
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.type === 'radio'){ const q = cur.qs.find(x => x.id === el.name); return setAns(q.id, q.data.options[+el.value]); }
  if (el.tagName === 'SELECT' && el.dataset.q){
    const q = cur.qs.find(x => x.id === el.dataset.q), st = cur.st[q.id] || {};
    const a = Array.isArray(st.ans) ? st.ans.slice() : q.data.rows.map(() => null);
    a[+el.dataset.k] = el.value || null; return setAns(q.id, a);
  }
  if (el.id === 'recFile' && el.files[0]) preview(el.files[0], 0);
});
document.addEventListener('input', e => { const el = e.target; if (el.classList.contains('txt')) setAns(el.dataset.q, el.value); });
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('txt')){ const b = document.querySelector('[data-act="check"]'); if (b && !b.disabled) check(); }
});

/* الوضع الداكن: اختياري، والافتراضي فاتح */
function setMode(dark){
  document.documentElement.classList.toggle('dark', dark);
  $('mode').setAttribute('aria-pressed', dark);
  $('mode').setAttribute('aria-label', dark ? 'الوضع الفاتح' : 'الوضع الداكن');
  try { localStorage.setItem('sw-mode', dark ? 'dark' : 'light'); } catch(e){}
}
$('mode').addEventListener('click', () => setMode(!document.documentElement.classList.contains('dark')));
setMode(document.documentElement.classList.contains('dark'));

boot();
}

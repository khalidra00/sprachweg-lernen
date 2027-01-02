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
  if (!key || !aud(key)) return '';            // kein Clip → kein Abspiel-Knopf (nie Browser-Stimme)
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
    sb.from('submissions').select('homework_id, slot').eq('user_id', me.id),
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
      <div><h3 lang="de">${esc(h.title)}${h.published ? '' : ' <span class="tag late" lang="ar">مسودة · يراها الأستاذ فقط</span>'}</h3><p lang="de" dir="ltr" style="text-align:right">Woche ${h.week} · ${esc(h.subtitle)}</p></div>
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
    const dl = deliverables(h.teile);
    const total = (counts[h.id] || 0) + dl.length;
    if (!total) return;
    const done = ans.filter(a => a.homework_id === h.id).length + dl.filter(x => subs.some(y => y.homework_id === h.id && y.slot === x.slot)).length;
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
  // Bild fehlt noch im Speicher → grauer Platzhalter mit der Bild-ID
  return u ? `<img class="${cls || 'qimg'}" src="${esc(u)}" alt="${esc(im.alt || '')}" loading="lazy" decoding="async" onerror="this.remove()">`
           : `<div class="${cls || 'qimg'} img-ph" role="img" aria-label="${esc(im.alt || '')}" lang="de" dir="ltr">${esc(im.src.replace(/^(HA\d+_\d+[a-z]?)_.*$/, '$1'))}</div>`;
}
function mediaPaths(hw, qs){
  const p = new Set();
  (hw.teile || []).forEach(t => {
    if (t.image) p.add(P.bild(t.image.src));
    const m = t.media || {};
    if (m.audio) p.add(P.audio(m.audio));
    (m.words || []).forEach(w => { if (w.image) p.add(P.bild(w.image.src)); if (w.audio) p.add(P.audio(w.audio)); });
    Object.values(m.letters || {}).forEach(k => p.add(P.audio(k)));
    (m.items || []).forEach(it => { if (it.image) p.add(P.bild(it.image.src)); (it.choose || []).forEach(c => c.image && p.add(P.bild(c.image.src))); });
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
    sb.from('submissions').select('id, slot, kind, body, path, ki, created_at').eq('homework_id', id).eq('user_id', me.id).order('created_at'),
    hwStates()
  ]);
  if (!hw){ location.hash = 'kurs'; return; }
  const stt = (cl || {})[id] || {};
  cur = { hw, qs: qs || [], urls: {}, st: {}, subs: subs || [], i: 0, mSel: null, due: stt.due || null, due_local: stt.due_local || null, reason: stt.reason || null,
          closed: stt.reason === 'submitted' ? stt.closed_at : stt.reason === 'deadline' ? stt.due : null };
  (ans || []).forEach(a => cur.st[a.question_id] = { ans: a.answer, saved: { points: +a.points, best: +a.best_points } });
  if (cur.closed) await loadCorrections(id);
  await sign(mediaPaths(hw, cur.qs));
  // الشاشات: مقدمة الجزء (إن وُجدت) ثم سؤال في كل شاشة، ثم النتيجة
  const S = [];
  (hw.teile || []).forEach(t => {
    const qn = cur.qs.filter(q => q.teil === t.n), m = t.media || {};
    if (m.type === 'speak') speakItems(t).forEach((it, k, all) => S.push({ kind: 'speak', t, it, k, n: all.length }));
    else if (m.type === 'write') S.push({ kind: 'write', t });
    else if (m.type || (t.image && qn.length)) S.push({ kind: 'intro', t });
    if (m.type === 'video' && qn.length){
      // DW-Stil: Übung 1 … n, eine Frage pro Bildschirm, am Ende jeder Übung die Punkte
      const ue = uebungen(t);
      ue.forEach((u, ui) => {
        const uq = qn.filter(q => ((q.data || {}).uebung || 1) === ui + 1);
        uq.forEach((q, k) => S.push({ kind: 'q', t, q, k, n: uq.length, u, ui, un: ue.length }));
        if (uq.length) S.push({ kind: 'uend', t, u, ui, un: ue.length, uq });
      });
    } else qn.forEach((q, k) => S.push({ kind: 'q', t, q, k, n: qn.length }));
  });
  S.push({ kind: 'result' });
  cur.S = S;
  // المتابعة من أول سؤال لم يُجب عنه
  let i = S.findIndex(s => s.kind === 'q' && !cur.st[s.q.id]);
  if (i < 0) i = S.findIndex(s => (s.kind === 'speak' && !sent(s.it.slot)) || (s.kind === 'write' && !sent('text')));
  if (i < 0) i = S.length - 1;
  else if (i > 0 && S[i - 1].kind === 'intro' && S[i - 1].t === S[i].t && !cur.qs.some(q => q.teil === S[i].t.n && cur.st[q.id])) i--;
  cur.i = i;
  $('hwTitle').textContent = `${hw.title} · Woche ${hw.week} · ${DAYS[hw.day] || hw.day}`;
  $('hwMeta').innerHTML = `<span lang="de" dir="ltr">${esc(hw.subtitle)}</span>` + dueTag(cur);
  show('hw'); draw();
}
/* ---------- Video-Übungen (gilt für alle Hausaufgaben) ---------- */
function uebungen(t){
  const m = t.media || {};
  return m.uebungen && m.uebungen.length ? m.uebungen : [{ de: '', aufgabe: 'Sieh dir das Video an. Beantworte dann die Fragen.' }];
}
const lastPts = q => { const s = cur.st[q.id]; return s ? (s.res ? s.res.points : s.saved ? s.saved.points : 0) : 0; };
function uend(s){
  const y = s.uq.length, x = s.uq.reduce((a, q) => a + lastPts(q), 0), b = s.uq.reduce((a, q) => a + (bestOf(q.id) || 0), 0);
  const open = s.uq.filter(q => bestOf(q.id) === null).length;
  return `<div class="uend" lang="de" dir="ltr">
    <p class="uend-x">${open ? `Noch ${open} ${open > 1 ? 'Fragen' : 'Frage'} offen.` : `Du hast ${fmt(x)} von ${y} ${y > 1 ? 'Punkten' : 'Punkt'}.`}</p>
    ${!open && b > x ? `<p class="small">Gespeichert ist deine beste Punktzahl: ${fmt(b)} von ${y}.</p>` : ''}
    ${cur.closed ? '' : `<button class="btn btn-line" type="button" data-act="ueretry">${ICON.replay}Übung wiederholen</button>`}</div>`;
}
function ueRetry(){
  const s = cur.S[cur.i]; if (cur.closed) return;
  s.uq.forEach(q => { const st = cur.st[q.id]; if (!st) return; delete st.res; st.ans = q.type === 'order' ? q.data.cards.map(() => null) : null; });
  cur.i = cur.S.findIndex(x => x.kind === 'q' && x.q === s.uq[0]); draw(); $('v-hw').scrollIntoView();
}
// „Video noch einmal“: Fenster über der Frage, ✕ schließt (Video stoppt)
function vidOpen(){
  const m = cur.S[cur.i].t.media; vidClose();
  const d = document.createElement('div'); d.className = 'vmodal'; d.id = 'vmodal'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Video');
  d.innerHTML = `<div class="vmodal-box"><button type="button" class="vmodal-x" data-act="vclose" aria-label="Schließen">${ICON.cross}</button>
    <div class="yt-wrap"><iframe class="yt-frame" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(m.youtube)}?rel=0&playsinline=1&autoplay=1" title="${esc(m.title || 'Video')}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div></div>`;
  document.body.appendChild(d); document.body.classList.add('noscroll'); d.querySelector('.vmodal-x').focus();
}
function vidClose(){ const d = $('vmodal'); if (d){ d.remove(); document.body.classList.remove('noscroll'); } }

/* ---------- Abgaben ohne Punkte: Aufnahmen (speak) und Text (write) ---------- */
function speakItems(t){
  const m = t.media || {};
  return m.items && m.items.length ? m.items : [{ slot: 'r1', de: m.de || '', min: 30, max: 60 }];
}
function deliverables(teile){            // [{t, slot, label}]
  const out = [];
  (teile || []).forEach(t => {
    const m = t.media || {};
    if (m.type === 'speak') speakItems(t).forEach((it, k, all) => out.push({ t, slot: it.slot, label: all.length > 1 ? `Aufnahme ${k + 1}` : 'Aufnahme' }));
    if (m.type === 'write') out.push({ t, slot: 'text', label: 'Text' });
  });
  return out;
}
const sent = slot => cur.subs.some(x => x.slot === slot);
const lastText = () => { const t = cur.subs.filter(x => x.kind === 'text'); return t.length ? t[t.length - 1].body : ''; };
function teilDone(t){
  const qn = cur.qs.filter(q => q.teil === t.n), m = t.media || {};
  if (qn.length) return qn.every(q => bestOf(q.id) !== null);
  if (m.type === 'speak') return speakItems(t).every(it => sent(it.slot));
  if (m.type === 'write') return korrigiert().length > 0;
  return false;
}
const done = () => cur.qs.filter(q => cur.st[q.id] && (cur.st[q.id].res || cur.st[q.id].saved)).length;
const bestOf = id => { const s = cur.st[id]; if (!s) return null; const r = s.res ? s.res.best : null, v = s.saved ? s.saved.best : null; return Math.max(r ?? -1, v ?? -1) < 0 ? null : Math.max(r ?? 0, v ?? 0); };

function drawSteps(){
  const S = cur.S, at = S[cur.i];
  const parts = (cur.hw.teile || []).map(t => {
    const qn = cur.qs.filter(q => q.teil === t.n);
    const ok = teilDone(t);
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
    <div class="teil-h" dir="ltr"><h2 lang="de">Teil ${t.n} – ${esc(t.de)}</h2>${s.u ? '' : s.kind === 'q' ? `<span class="pts" lang="de">Frage ${s.k + 1} von ${s.n}</span>` : s.kind === 'speak' && s.n > 1 ? `<span class="pts" lang="de">Aufnahme ${s.k + 1} von ${s.n}</span>` : ''}</div>
    ${s.u ? `<div class="ueb" lang="de" dir="ltr"><div class="ueb-top"><span class="ueb-n">Übung ${s.ui + 1} von ${s.un}${s.u.de ? ' · ' + esc(s.u.de) : ''}</span>
</div>
        <p class="ueb-a"><b>${esc(s.u.aufgabe || '')}</b></p>${s.kind === 'q' ? `<span class="ueb-f">Frage ${s.k + 1} / ${s.n}</span>` : ''}</div>` : ''}
    ${(s.u && s.u.hilfe) || t.hilfe ? `<details class="hilfe" ${(s.kind !== 'q' && s.kind !== 'speak' && s.kind !== 'uend') || !s.k ? 'open' : ''}><summary>شرح بالدارجة</summary><p>${bidi((s.u && s.u.hilfe) || t.hilfe)}</p></details>` : ''}`;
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
  if (m && m.type === 'video' && m.youtube){          // Video bleibt über allen Fragen des Teils (wird nicht neu geladen)
    if (v.dataset.yt !== m.youtube){
      v.innerHTML = `<div class="yt-wrap"><iframe class="yt-frame" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(m.youtube)}?rel=0&playsinline=1" title="${esc(m.title || 'Video')}" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>
        <p class="note" lang="de" dir="ltr">${esc(m.credit || m.title || '')}</p>`;
      v.dataset.yt = m.youtube;
    }
    v.classList.remove('hidden');
  } else if (v.dataset.yt){ v.innerHTML = ''; delete v.dataset.yt; v.classList.add('hidden'); }
}
function draw(){
  stopAudio(); vidClose();
  const s = cur.S[cur.i], box = $('teil');
  drawVideo(s);
  drawSteps();
  if (s.kind === 'result') { box.innerHTML = result(); return; }
  let h = head(s);
  if (s.kind === 'intro') h += intro(s.t) + nav(s);
  if (s.kind === 'speak') h += speak(s.t, s.it) + nav(s);
  if (s.kind === 'speak') setTimeout(myRec);
  if (s.kind === 'write') h += write(s.t) + nav(s);
  if (s.kind === 'q') h += question(s);
  if (s.kind === 'uend') h += uend(s) + nav(s);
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
  if (m.type === 'video' && cur.qs.some(q => q.teil === t.n)){
    const k = cur.S.indexOf(cur.S.find(x => x.kind === 'q' && x.t === t));
    h += `<div class="vstart" lang="de" dir="ltr"><p>${esc(m.start || 'Sieh dir das Video an. Dann mach die Übungen.')}</p>
      <button class="btn btn-red" type="button" data-go="${k}">Los geht’s<svg aria-hidden="true"><use href="#arrow"/></svg></button></div>`;
  }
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
  if (d.audio && aud(d.audio)) h += `<div class="audio-q">${d.icon ? `<span class="qicon" title="${d.icon === 'pen' ? 'Diktat' : 'Hören'}">${ICON[d.icon]}</span>` : ''}${player(d.audio, d.icon === 'pen' ? 'Diktat' : 'Hör zu')}</div>`;
  if (q.prompt) h += `<p class="q-t" lang="de">${rich(q.prompt)}</p>`;
  if (d.darija) h += `<details class="dj" dir="rtl" ${djOpen ? 'open' : ''}><summary>ترجمة بالدارجة</summary><p>${bidi(d.darija)}</p></details>`;
  if (q.type === 'mc'){
    h += `<div class="opts" role="radiogroup" lang="de">` + d.options.map((o, k) => {
      const mark = r ? (o === r.right ? 'is-right' : (o === a ? 'is-wrong' : '')) : '';
      const icon = d.flags && d.flags[o] ? `<img class="flag" src="img/flags/${esc(d.flags[o])}.svg" alt="" width="40" height="30">` : formalIcon(o);
      const sym = mark === 'is-right' ? `<i class="opt-s">${ICON.check}</i>` : mark === 'is-wrong' ? `<i class="opt-s">${ICON.cross}</i>` : '';
      return `<label class="opt ${mark} ${d.flags ? 'opt-flag' : ''}"><input type="radio" name="${esc(q.id)}" value="${k}" ${a === o ? 'checked' : ''} ${locked ? 'disabled' : ''}><span>${icon}${esc(o)}${sym}</span></label>`;
    }).join('') + `</div>`;
  }
  if (q.type === 'text'){
    h += `<input class="txt" lang="de" type="text" data-q="${esc(q.id)}" value="${esc(typeof a === 'string' ? a : '')}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" ${locked ? 'disabled' : ''} aria-label="Antwort" placeholder="…">`;
  }
  if (q.type === 'match') h += matchUI(q, a, r, locked);
  if (q.type === 'multi'){
    const v = Array.isArray(a) ? a : [];
    h += `<div class="multi">` + d.fields.map((f, k) => {
      const rc = r ? (r.right[k] === v[k] ? 'row-ok' : 'row-bad') : '';
      return `<label class="multi-row ${rc}"><span class="multi-l" lang="de">${esc(f.label)}</span>
        <select data-q="${esc(q.id)}" data-k="${k}" lang="de" ${locked ? 'disabled' : ''}>
          <option value="">– wählen –</option>${f.options.map(o => `<option ${v[k] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}
        </select></label>`;
    }).join('') + `</div>`;
  }
  if (q.type === 'order') h += orderUI(q, a, r);
  if (r){
    let t;
    if (r.points >= 1) t = `<b>${ICON.check} Richtig!</b>`;
    else if (q.type === 'order' && d.alles) t = `<b>${ICON.cross} Leider falsch.</b> Richtig ist die Reihenfolge unten.`;
    else if (q.type === 'order') t = `<b>${ICON.cross} ${fmt(r.points * d.cards.length)} von ${d.cards.length} Plätzen richtig.</b> Die richtige Reihenfolge steht unten.`;
    else if (q.type === 'match') t = `<b>${ICON.cross} ${fmt(r.points * d.rows.length)} von ${d.rows.length} richtig.</b> Lösung: ${d.rows.map((row, k) => `<span>${row.text ? esc(row.text) + ' → ' : (k + 1) + '. '}${esc(r.right[k])}</span>`).join(' · ')}`;
    else if (q.type === 'multi') t = `<b>${ICON.cross} ${fmt(r.points * d.fields.length)} von ${d.fields.length} richtig.</b> Lösung: ${d.fields.map((f, k) => `<span>${esc(f.label)} ${esc(r.right[k])}</span>`).join(' · ')}`;
    else t = `<b>${ICON.cross} Leider falsch.</b> Richtig ist: <span>${esc(r.right)}</span>`;
    const ex = r.after ? [r.after.text, r.points < 1 ? r.after.wrong : ''].filter(Boolean) : [];
    h += `<div class="mark" lang="de" dir="ltr" role="status">${t}${ex.map(x => `<span class="mark-x">${esc(x)}</span>`).join('')}</div>`;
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
/* ---------- Zuordnen per Tippen: links antippen, dann die passende Antwort ---------- */
function matchAns(q){
  const st = cur.st[q.id] = cur.st[q.id] || {};
  if (!Array.isArray(st.ans) || st.ans.length !== q.data.rows.length) st.ans = q.data.rows.map(() => null);
  return st.ans;
}
function matchUI(q, a, r, locked){
  const d = q.data, n = d.rows.length, v = Array.isArray(a) && a.length === n ? a : d.rows.map(() => null);
  const sel = locked ? null : cur.mSel;
  let h = `<div class="tmatch" lang="de">` + d.rows.map((row, k) => {
    const rc = r ? (r.right[k] === v[k] ? 'row-ok' : 'row-bad') : '';
    const left = row.img ? imgTag(row.img, 'row-img') : `<span>${esc(row.text)}</span>`;
    return `<div class="trow ${rc} ${sel === k ? 'sel' : ''}">
      <button type="button" class="trow-l" ${locked ? 'disabled' : `data-mrow="${k}"`} aria-pressed="${sel === k}">${left}</button>
      <button type="button" class="trow-a ${v[k] ? 'full' : ''}" ${locked || !v[k] ? 'disabled' : `data-mclear="${k}" aria-label="Antwort entfernen"`}>${v[k] ? esc(v[k]) : '…'}${r ? (rc === 'row-ok' ? ICON.check : ICON.cross) : ''}</button></div>`;
  }).join('') + `</div>`;
  if (!locked){
    const pool = d.choices.map((c, i) => i).filter(i => !v.includes(d.choices[i]));
    h += pool.length ? `<p class="pool-t" lang="de">${sel === null ? 'Tippe links auf eine Zeile, dann hier auf die passende Antwort:' : 'Jetzt die passende Antwort antippen:'}</p>
      <div class="pool" lang="de">${pool.map(i => `<button type="button" class="mch" data-mch="${i}">${esc(d.choices[i])}</button>`).join('')}</div>`
      : `<p class="pool-t" lang="de">Alles zugeordnet. Tippe auf eine Antwort, um sie zu entfernen – oder drücke „Prüfen“.</p>`;
  }
  return h;
}
function matchPick(k){ cur.mSel = cur.mSel === k ? null : k; draw(); }
function matchPut(i){
  const q = cur.S[cur.i].q, a = matchAns(q);
  let k = cur.mSel; if (k === null || k === undefined) k = a.indexOf(null);
  if (k < 0) return;
  a[k] = q.data.choices[i];
  const nx = a.indexOf(null); cur.mSel = null;
  setAns(q.id, a); draw();
  if (nx < 0){ const b = document.querySelector('[data-act="check"]'); if (b) b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}
function matchClear(k){ const q = cur.S[cur.i].q, a = matchAns(q); a[k] = null; cur.mSel = k; setAns(q.id, a); draw(); }
function hasAnswer(q){
  const a = (cur.st[q.id] || {}).ans;
  if (q.type === 'match') return Array.isArray(a) && a.some(Boolean);
  if (q.type === 'multi') return Array.isArray(a) && a.length === q.data.fields.length && a.every(Boolean);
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
function submitBox(open, dl){
  if (cur.reason === 'deadline') return `<div class="closed late" dir="ltr" lang="de">${ICON.cross}<div><b>Die Abgabefrist ist vorbei (${esc(fmtDue(cur.due_local))}).</b><span>Deine Antworten wurden automatisch abgegeben. Du kannst alles ansehen, aber nichts mehr ändern.</span></div></div>`;
  if (cur.closed) return `<div class="closed" dir="ltr" lang="de">${ICON.check}<div><b>Abgegeben am ${esc(fmtDate(cur.closed))}</b><span>Du kannst alles ansehen, aber nichts mehr ändern.</span></div></div>`;
  const miss = [open ? `${open} Fragen ohne Antwort` : '', ...dl.filter(x => !sent(x.slot)).map(x => `${x.label} fehlt (Teil ${x.t.n})`)].filter(Boolean);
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
  const dl = deliverables(teile);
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
        ${dl.map(x => `<div><span class="t" lang="de">Teil ${x.t.n} · ${esc(x.t.de)}${dl.filter(y => y.t === x.t).length > 1 ? ' · ' + esc(x.label) : ''}</span>${x.slot === 'text' ? `<span lang="de" class="${korrigiert().length ? 'sent' : 'small'}">${korrigiert().length ? 'Korrigiert ✓' : 'Nicht korrigiert'}</span>` : `<span lang="de" class="${sent(x.slot) ? 'sent' : 'small'}">${sent(x.slot) ? 'Gespeichert ✓' : 'Nicht gespeichert'}</span>`}<span></span></div>`).join('')}
      </div></div>
    </div>
    ${submitBox(open, dl)}
    <div class="nav" dir="ltr" lang="de"><button class="btn btn-line" type="button" data-go="${cur.i - 1}"><svg aria-hidden="true" style="transform:scaleX(-1)"><use href="#arrow"/></svg>Zurück</button>
      <a class="btn btn-red" href="#kurs">Zu meinen Aufgaben</a></div>`;
}

/* ---------- التسجيل الصوتي (Aufnahmen) ---------- */
let rec = null, chunks = [], recT0 = 0, recTimer = null, pending = null, pendingSec = 0, chosen = {};
const recLim = it => ({ min: it.min ?? 30, max: it.max ?? 60 });
function helpChips(list){ return list && list.length ? `<p class="chips" lang="de" dir="ltr">${list.map(x => `<span>${esc(x)}</span>`).join('')}</p>` : ''; }
function speak(t, it){
  const L = recLim(it), done = sent(it.slot);
  const img = it.choose ? '' : imgTag(it.image || (speakItems(t).length === 1 ? t.image : null), 'teil-img');
  const pick = it.choose ? `<div class="choose" dir="ltr" lang="de">${it.choose.map(c => {
      const on = chosen[it.slot] === c.name || (!chosen[it.slot] && lastBody(it.slot) === c.name);
      return `<button type="button" class="choose-c ${on ? 'on' : ''}" data-choose="${esc(c.name)}" ${cur.closed ? 'disabled' : ''} aria-pressed="${on}">${imgTag(c.image, 'choose-img')}<span>${esc(c.name)}</span></button>`;
    }).join('')}</div>` : '';
  if (cur.closed) return `<div class="speak">${img}<blockquote lang="de" dir="ltr">${esc(it.de)}</blockquote>${pick}
    <p class="msg ${done ? 'ok' : 'bad'}" lang="de" dir="ltr">${done ? 'Gespeichert ✓' : 'Keine Aufnahme gespeichert.'} Die Hausaufgabe ist abgegeben.</p></div>`;
  return `<div class="speak">${img}
    <blockquote lang="de" dir="ltr">${esc(it.de)}</blockquote>${pick}${helpChips(it.help)}
    <div class="rec" dir="ltr">
      <button class="rec-btn" type="button" id="recBtn" aria-label="Aufnahme starten">${ICON.mic}</button>
      <div><div class="rec-t" id="recT">0:00 / ${fmtT(L.max)}</div><div class="rec-bar"><i id="recBar"></i></div>
      <label class="file" lang="de">oder Datei wählen<input type="file" id="recFile" accept="audio/*"></label></div>
    </div>
    <div id="recOut">${done ? `<div data-myrec="${esc(lastPath(it.slot) || '')}"></div><p class="msg ok" lang="de" dir="ltr">Gespeichert ✓ Hör dir deine Aufnahme an. Du kannst neu aufnehmen, bis du die Hausaufgabe abgibst.</p>` : ''}</div></div>`;
}
const lastPath = slot => { const x = cur.subs.filter(y => y.slot === slot && y.path); return x.length ? x[x.length - 1].path : null; };
// eigene gespeicherte Aufnahme wieder anhören (signierte URL, nur für den Schüler selbst)
async function myRec(){
  const box = document.querySelector('[data-myrec]'); if (!box || !box.dataset.myrec) return;
  const { data } = await sb.storage.from('sprechen').createSignedUrl(box.dataset.myrec, 3600);
  if (data && data.signedUrl && box.isConnected) box.innerHTML = `<audio controls preload="none" src="${esc(data.signedUrl)}"></audio>`;
}
const lastBody = slot => { const x = cur.subs.filter(y => y.slot === slot); return x.length ? x[x.length - 1].body : null; };
async function toggleRec(){
  const btn = $('recBtn'), it = cur.S[cur.i].it, L = recLim(it);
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
      $('recT').textContent = fmtT(sec) + ' / ' + fmtT(L.max); $('recBar').style.width = Math.min(100, sec / L.max * 100) + '%';
      $('recBar').classList.toggle('ok', sec >= L.min);
      if (sec >= L.max) rec.stop();
    }, 250);
  } catch(e){
    $('recOut').innerHTML = '<p class="msg bad">ما قدرناش نوصلو للميكروفون. سمح بيه فالمتصفح، ولا ختار ملف صوتي.</p>';
  }
}
function preview(blob, sec){
  const it = cur.S[cur.i].it, L = recLim(it);
  pending = blob; pendingSec = sec || 0;
  const short = sec && sec < L.min;
  $('recOut').innerHTML = `<audio controls src="${URL.createObjectURL(blob)}"></audio>
    ${short ? `<p class="msg bad" lang="de" dir="ltr">Nur ${Math.round(sec)} Sekunden. Bitte mindestens ${L.min} Sekunden sprechen.</p>` : ''}
    <div style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-red" type="button" id="send" lang="de" ${short ? 'disabled' : ''}>Senden</button>
    <button class="btn btn-line" type="button" id="recAgain" lang="de">${ICON.replay}Neu aufnehmen</button></div>`;
}
async function send(){
  if (!pending) return;
  const it = cur.S[cur.i].it, btn = $('send');
  const who = it.choose ? (chosen[it.slot] || lastBody(it.slot)) : null;
  if (it.choose && !who){ $('recOut').insertAdjacentHTML('beforeend', '<p class="msg bad" lang="de" dir="ltr">Wähle zuerst oben eine Person. / ختار شخص من الفوق.</p>'); return; }
  btn.disabled = true; btn.textContent = '…';
  const type = pending.type || 'audio/webm';
  const ext = (type.split('/')[1] || 'webm').split(';')[0].replace('mpeg', 'mp3').replace('x-m4a', 'm4a');
  const path = `${me.id}/${cur.hw.id}-${it.slot}-${Date.now()}.${ext}`;
  const fail = () => { btn.disabled = false; btn.textContent = 'Senden'; $('recOut').insertAdjacentHTML('beforeend', '<p class="msg bad">ما تصيفطش. عاود جرّب.</p>'); };
  const up = await sb.storage.from('sprechen').upload(path, pending, { contentType: type });
  if (up.error) return fail();
  const row = { homework_id: cur.hw.id, path, kind: 'audio', slot: it.slot, body: who };
  const ins = await sb.from('submissions').insert(row);
  if (ins.error) return fail();
  const blobUrl = URL.createObjectURL(pending);
  cur.subs.push({ ...row, created_at: new Date().toISOString() }); pending = null; drawSteps();
  $('recOut').innerHTML = `<audio controls src="${blobUrl}"></audio><p class="msg ok" lang="de" dir="ltr">Gespeichert ✓ Hör dir deine Aufnahme noch einmal an.</p>`;
}

/* ---------- Schreiben mit KI-Korrektur (ohne Note, höchstens 3 Korrekturen) ---------- */
const KI_MAX = 3, KI_ZEICHEN = 600;
const draftKey = () => `sw-draft:${me.id}:${cur.hw.id}`;
const korrigiert = () => cur.subs.filter(x => x.kind === 'text' && x.ki && !x.ki.wartet && x.ki.ok !== false);
const kiBenutzt = () => cur.subs.filter(x => x.kind === 'text' && x.ki).length;
function wChecks(m, txt){
  const low = ' ' + (txt || '').toLowerCase().replace(/\s+/g, ' ') + ' ';
  const hat = w => new RegExp('(^|[^a-zäöüß])' + w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-zäöüß])').test(low);
  return (m.checks || []).map(c => ({ label: c.label, kurz: c.kurz || c.label, ok: c.any.some(hat) }));
}
function wList(m, txt){
  const c = wChecks(m, txt), fehlt = c.filter(x => !x.ok);
  return `<ul class="wcheck">${c.map(x => `<li class="${x.ok ? 'ok' : ''}">${x.ok ? ICON.check : '<i></i>'}${esc(x.label)}</li>`).join('')}</ul>
    ${fehlt.length ? `<p class="small wfehlt">Es fehlt noch: ${fehlt.map(x => esc(x.kurz)).join(' · ')}</p>` : ''}`;
}
// Wort-Vergleich: Änderungen im korrigierten Text markieren
function diffMark(a, b){
  const A = (a || '').split(/(\s+)/), B = (b || '').split(/(\s+)/), n = A.length, m = B.length;
  const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let i = 0, j = 0, out = '';
  while (j < m){
    if (i < n && A[i] === B[j]){ out += esc(B[j]); i++; j++; }
    else if (i < n && L[i + 1][j] >= L[i][j + 1]) i++;
    else { out += /^\s+$/.test(B[j]) ? B[j] : `<mark class="chg">${esc(B[j])}</mark>`; j++; }
  }
  return out;
}
function kiHtml(ki, text){
  if (!ki || ki.wartet) return '';
  if (ki.ok === false) return `<div class="ki ki-bad"><p>${esc(ki.lob || 'Bitte schreib 3 bis 5 Sätze auf Deutsch über dich.')}</p></div>`;
  const f = ki.fehler || [];
  let h = `<div class="ki">`;
  if (ki.einfach) h += `<p class="ki-einfach">Heute gibt es nur eine einfache Korrektur.</p>`;
  else if (ki.lob) h += `<p class="ki-lob"><b>Das ist gut:</b> ${esc(ki.lob)}</p>${ki.lob_darija ? `<p class="ki-dj ki-lob-dj" dir="rtl" lang="ar">${esc(ki.lob_darija)}</p>` : ''}`;
  if (!f.length) h += `<p class="ki-super">${ICON.check} Super! Dein Text ist richtig.</p>`;
  else h += `<ol class="ki-f">${f.map(x => `<li><p class="ki-fx"><s>${esc(x.original)}</s> <span aria-hidden="true">→</span> <b>${esc(x.korrektur)}</b></p>
      ${x.erklaerung_de ? `<p class="ki-de">${esc(x.erklaerung_de)}</p>` : ''}${x.erklaerung_darija ? `<p class="ki-dj" dir="rtl" lang="ar">${esc(x.erklaerung_darija)}</p>` : ''}</li>`).join('')}</ol>
    <p class="ki-t-h">Dein Text, korrigiert:</p><p class="ki-t">${diffMark(text, ki.korrigierter_text)}</p>`;
  return h + `</div>`;
}
function write(t){
  const m = t.media || {}, was = lastText(), ro = !!cur.closed;
  let draft = was; try { draft = localStorage.getItem(draftKey()) ?? was; } catch(e){}
  const txt = ro ? was : draft || '';
  const letzte = cur.subs.filter(x => x.kind === 'text' && x.ki && !x.ki.wartet).pop();
  const used = kiBenutzt(), rest = Math.max(0, KI_MAX - used), alle = wChecks(m, txt).every(c => c.ok);
  return `<div class="write" dir="ltr" lang="de">${imgTag(t.image, 'teil-img')}
    <p class="q-t">${esc(m.task || '')}</p>${helpChips(m.help)}
    <textarea id="wtxt" rows="6" maxlength="${KI_ZEICHEN}" lang="de" spellcheck="false" ${ro ? 'disabled' : ''} placeholder="Hallo! Ich heiße …">${esc(txt)}</textarea>
    <p class="wzahl small" id="wzahl">${txt.length} / ${KI_ZEICHEN}</p>
    <div id="wcheck">${wList(m, txt)}</div>
    ${ro ? '' : rest ? `<button class="btn btn-red" type="button" data-act="wsend" id="wsend" ${alle ? '' : 'disabled'}>Korrigieren lassen</button>
        <p class="small">${rest === KI_MAX ? `Du kannst deinen Text ${KI_MAX}-mal korrigieren lassen.` : `Noch ${rest} ${rest > 1 ? 'Korrekturen' : 'Korrektur'}.`}</p>`
      : `<p class="msg bad">Du hast alle Korrekturen benutzt.</p>`}
    <div id="wOut">${letzte ? kiHtml(letzte.ki, letzte.body) : ''}</div>
    ${korrigiert().length && m.muster ? `<details class="muster"><summary>Vergleiche mit dem Muster</summary><p>${esc(m.muster)}</p></details>` : ''}</div>`;
}
const KI_AUS = '<p class="msg bad">Die Korrektur geht gerade nicht. Dein Text ist gespeichert. Versuch es später noch einmal.</p>';
async function wsend(){
  const t = cur.S[cur.i].t, m = t.media || {}, txt = $('wtxt').value.trim(), btn = $('wsend');
  if (txt.length < 10 || !wChecks(m, txt).every(c => c.ok)) return;
  btn.disabled = true; $('wtxt').disabled = true;
  $('wOut').innerHTML = '<p class="ki-wait" role="status">Dein Text wird korrigiert …</p>';
  const row = { homework_id: cur.hw.id, kind: 'text', slot: 'text', body: txt.slice(0, KI_ZEICHEN) };
  const ins = await sb.from('submissions').insert(row).select('id').single();
  if (ins.error){ btn.disabled = false; $('wtxt').disabled = false; $('wOut').innerHTML = '<p class="msg bad">Dein Text ist nicht gespeichert. Bitte nochmal versuchen. / ما تحفظش، عاود جرّب.</p>'; return; }
  const sub = { ...row, id: ins.data.id, ki: null, created_at: new Date().toISOString() };
  cur.subs.push(sub);
  try { localStorage.setItem(draftKey(), txt); } catch(e){}
  const { data, error } = await sb.functions.invoke('korrigiere-text', { body: { submission_id: sub.id } });
  if (error){
    const st = error.context && error.context.status;
    if (st === 429){ cur.subs.filter(x => x.kind === 'text' && !x.ki).forEach(x => x.ki = { wartet: true }); }
    draw(); if (st !== 429 && $('wOut')) $('wOut').innerHTML = KI_AUS; return;
  }
  sub.ki = data; draw();
  const o = $('wOut'); if (o) o.scrollIntoView({ block: 'start', behavior: 'smooth' });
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
    sb.from('submissions').select('user_id, homework_id, path, created_at, kind, slot, body, ki').order('created_at', { ascending: false }),
    sb.from('hw_closed').select('user_id, homework_id, closed_at'),
    hwStates()
  ]);
  // الطلبة الرسميون أولًا، ثم ضيوف الحصة التجريبية الذين دخلوا فعلًا
  const students = (profs || []).filter(p => p.role === 'student' && !p.is_guest);
  const guests = (profs || []).filter(p => p.role === 'student' && p.is_guest && !p.needs_name)
    .sort((a, b) => a.guest_label.localeCompare(b.guest_label));
  let urls = {};
  const auds = (subs || []).filter(s => s.kind !== 'text' && s.path);
  if (auds.length){
    const { data } = await sb.storage.from('sprechen').createSignedUrls(auds.map(s => s.path), 3600);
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
      // neueste Abgabe pro Aufgabe (Aufnahme 1, Aufnahme 2, Text)
      const mineSubs = (subs || []).filter(x => x.user_id === s.id && x.homework_id === h.id);
      const latest = deliverables(h.teile).map(d => ({ d, x: mineSubs.find(y => y.slot === d.slot) })).filter(o => o.x);
      const cl = (closed || []).find(x => x.user_id === s.id && x.homework_id === h.id);
      const late = !cl && h.due_at && new Date() > new Date(h.due_at);
      return `<tr><td>${esc(s.full_name)}${s.is_guest ? ` <span class="small" dir="ltr">(${esc(s.guest_label)})</span>` : ''}${s.must_change_password && !s.is_guest ? ' <span class="tag">لم يدخل بعد</span>' : ''}</td>
        ${teile.map(t => { const m = mine.filter(a => a.teil === t); return `<td class="num">${m.length ? fmt(m.reduce((x, a) => x + +a.best_points, 0)) + '/' + per(t) : '–'}</td>`; }).join('')}
        <td class="num"><b>${mine.length ? fmt(sum('best_points')) + '/' + max : '–'}</b></td>
        <td class="num">${mine.length ? fmt(sum('first_points')) : '–'}</td>
        <td class="num">${last ? esc(new Date(last).toLocaleString('fr-MA', { dateStyle: 'short', timeStyle: 'short' })) : '–'}</td>
        <td class="abg">${latest.length ? latest.map(({ d, x }) => x.kind === 'text'
            ? `<details><summary>${esc(d.label)} ✓ (${mineSubs.filter(y => y.kind === 'text').length})</summary><p class="txtsub" lang="de" dir="ltr">${esc(x.body)}</p><div lang="de" dir="ltr">${kiHtml(x.ki, x.body)}</div></details>`
            : `<div><span class="small">${esc(d.label)}${x.body ? ' · ' + esc(x.body) : ''}</span>${urls[x.path] ? `<audio controls preload="none" src="${esc(urls[x.path])}"></audio>` : ' ✓'}</div>`).join('') : '–'}</td>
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
      ${teile.map(t => `<th>T${t}</th>`).join('')}<th>Beste</th><th title="Punkte beim 1. Versuch">1. Versuch</th><th>Zuletzt</th><th>Aufnahmen / Text</th><th>Abgabe</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="${teile.length + 6}">لا يوجد طلبة بعد.</td></tr>`}</tbody></table></div>`;
  }).join('') || '<p class="small">لا توجد واجبات.</p>';
  const lbl = s => s.kind === 'text' ? 'Text' : s.slot === 'r2' ? 'Aufnahme 2' : 'Aufnahme' + (s.slot === 'r1' ? ' 1' : '');
  $('subs').innerHTML = subs && subs.length ? `<table class="tbl"><thead><tr><th>الطالب</th><th>الواجب</th><th>النوع</th><th>التاريخ</th><th>المحتوى</th></tr></thead><tbody>
    ${subs.map(s => `<tr><td>${esc(((profs || []).find(p => p.id === s.user_id) || {}).full_name || '')}</td><td lang="de">${esc(s.homework_id)}</td><td lang="de">${esc(lbl(s))}${s.kind !== 'text' && s.body ? ' · ' + esc(s.body) : ''}</td><td class="num">${esc(new Date(s.created_at).toLocaleString('fr-MA', { dateStyle: 'short', timeStyle: 'short' }))}</td>
      <td>${s.kind === 'text' ? `<p class="txtsub" lang="de" dir="ltr">${esc(s.body)}</p>${s.ki && !s.ki.wartet ? `<details class="ki-l"><summary>KI-Korrektur${s.ki.anbieter === 'languagetool' ? ' (einfach)' : ''}</summary><div lang="de" dir="ltr">${kiHtml(s.ki, s.body)}</div></details>` : '<span class="small">ohne KI-Korrektur</span>'}` : urls[s.path] ? `<audio controls preload="none" src="${esc(urls[s.path])}"></audio>` : '–'}</td></tr>`).join('')}
  </tbody></table>` : '<p class="small">لا توجد تسجيلات أو نصوص بعد.</p>';
  show('lehrer');
}

/* ---------- الأحداث ---------- */
document.addEventListener('click', e => {
  if (e.target.id === 'vmodal') return vidClose();       // Klick neben das Video schließt das Fenster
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
    cur.i = i; cur.mSel = null; pending = null; draw(); $('v-hw').scrollIntoView(); return;
  }
  if (el.dataset.act === 'check') return check();
  if (el.dataset.act === 'retry'){ const q = cur.S[cur.i].q; if (cur.closed) return; delete cur.st[q.id].res; cur.mSel = null; cur.st[q.id].ans = q.type === 'match' ? q.data.rows.map(() => null) : q.type === 'order' ? q.data.cards.map(() => null) : q.type === 'multi' ? q.data.fields.map(() => null) : (q.type === 'text' ? '' : null); draw(); return; }
  if (el.dataset.act === 'close') return closeHw();
  if (el.dataset.reopen) return reopenHw(el);
  if (el.dataset.due) return saveDue(el);
  if (el.id === 'recBtn') return toggleRec();
  if (el.id === 'send') return send();
  if (el.id === 'recAgain'){ pending = null; $('recOut').innerHTML = ''; return toggleRec(); }
  if (el.dataset.choose){ chosen[cur.S[cur.i].it.slot] = el.dataset.choose; document.querySelectorAll('.choose-c').forEach(b => { const on = b.dataset.choose === el.dataset.choose; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); return; }
  if (el.dataset.act === 'wsend') return wsend();
  if (el.dataset.act === 'ueretry') return ueRetry();
  if (el.dataset.act === 'vid') return vidOpen();
  if (el.dataset.act === 'vclose') return vidClose();
  if (el.dataset.mrow !== undefined) return matchPick(+el.dataset.mrow);
  if (el.dataset.mch !== undefined) return matchPut(+el.dataset.mch);
  if (el.dataset.mclear !== undefined) return matchClear(+el.dataset.mclear);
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
    const a = Array.isArray(st.ans) ? st.ans.slice() : (q.data.rows || q.data.fields).map(() => null);
    a[+el.dataset.k] = el.value || null; return setAns(q.id, a);
  }
  if (el.id === 'recFile' && el.files[0]) preview(el.files[0], 0);
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.classList.contains('txt')) setAns(el.dataset.q, el.value);
  if (el.id === 'wtxt'){
    const m = cur.S[cur.i].t.media; $('wcheck').innerHTML = wList(m, el.value); $('wzahl').textContent = el.value.length + ' / ' + KI_ZEICHEN;
    const b = $('wsend'); if (b) b.disabled = !wChecks(m, el.value).every(c => c.ok) || el.value.trim().length < 10;
    try { localStorage.setItem(draftKey(), el.value); } catch(x){}
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('vmodal')) return vidClose();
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

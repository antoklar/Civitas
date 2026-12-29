// Civitas site navigation: one bar on every page, so you can always get
// home. Include with <script src="/nav.js" defer></script>. No dependencies.
(function () {
  if (document.querySelector('.cv-nav')) return;
  const LINKS = [
    ['/', 'Home'],
    ['/dashboard.html', 'My Dashboard'],
    ['/ballot.html', 'Bills'],
    ['/courts.html', 'Courts'],
    ['/issues.html', 'Issues'],
    ['/calendar.html', 'Calendar'],
    ['/money.html', 'Money'],
    ['/quiz.html', 'Values Quiz'],
  ];
  // Signed in? supabase-js keeps the session under sb-<project>-auth-token.
  let signedIn = false;
  try { signedIn = Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k)); } catch {}

  const here = location.pathname.replace(/\/index\.html$/, '/') || '/';
  const css = `
    .cv-nav { position:sticky; top:0; z-index:1000; background:#0f1923; color:#f4f1eb; font-family:'DM Sans',system-ui,sans-serif; }
    .cv-nav-in { max-width:1200px; margin:0 auto; padding:0 20px; height:46px; display:flex; align-items:center; gap:18px; }
    .cv-brand { font-family:'DM Serif Display',Georgia,serif; font-size:1.15rem; color:#f4f1eb; text-decoration:none; margin-right:6px; white-space:nowrap; }
    .cv-links { display:flex; gap:2px; align-items:center; flex:1; overflow:hidden; }
    .cv-links a { color:#cfc9bf; text-decoration:none; font-size:.8rem; font-weight:500; padding:6px 9px; border-radius:2px; white-space:nowrap; }
    .cv-links a:hover { color:#fff; background:rgba(255,255,255,.08); }
    .cv-links a.cv-on { color:#fff; box-shadow:inset 0 -2px 0 #b5371f; border-radius:0; }
    .cv-acct { color:#f4f1eb; font-size:.78rem; font-weight:600; text-decoration:none; border:1px solid rgba(255,255,255,.3); padding:5px 10px; border-radius:2px; white-space:nowrap; }
    .cv-acct:hover { border-color:#fff; }
    .cv-menu { display:none; background:none; border:1px solid rgba(255,255,255,.3); color:#f4f1eb; font:inherit; font-size:.8rem; padding:5px 10px; border-radius:2px; cursor:pointer; }
    .cv-drawer { display:none; }
    @media (max-width: 860px) {
      .cv-links a:not(.cv-keep) { display:none; }
      .cv-menu { display:inline-block; }
      .cv-drawer.open { display:block; background:#0f1923; border-top:1px solid rgba(255,255,255,.1); padding:6px 20px 12px; }
      .cv-drawer a { display:block; color:#f4f1eb; text-decoration:none; padding:10px 0; border-bottom:1px solid rgba(255,255,255,.08); font-size:.95rem; }
      .cv-drawer a.cv-on { color:#e8a08f; }
    }
    @media print { .cv-nav { display:none; } }
  `;
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);

  const isOn = href => href === '/' ? here === '/' : here.startsWith(href.replace(/\.html$/, ''));
  const nav = document.createElement('nav');
  nav.className = 'cv-nav';
  nav.setAttribute('aria-label', 'Site');
  nav.innerHTML = `<div class="cv-nav-in">
      <a class="cv-brand" href="/" aria-label="Civitas home">Civitas</a>
      <div class="cv-links">${LINKS.map(([h, t], i) => `<a href="${h}" class="${isOn(h) ? 'cv-on' : ''}${i < 1 ? ' cv-keep' : ''}">${t}</a>`).join('')}</div>
      <button class="cv-menu" type="button" aria-expanded="false" aria-controls="cvDrawer">Menu</button>
      <a class="cv-acct" href="${signedIn ? '/dashboard.html' : '/auth.html'}">${signedIn ? 'My account' : 'Sign in'}</a>
    </div>
    <div class="cv-drawer" id="cvDrawer">${LINKS.map(([h, t]) => `<a href="${h}" class="${isOn(h) ? 'cv-on' : ''}">${t}</a>`).join('')}
      <a href="/members">All members of Congress</a><a href="/about.html">About Civitas</a></div>`;
  const btn = nav.querySelector('.cv-menu');
  btn.addEventListener('click', () => {
    const open = nav.querySelector('.cv-drawer').classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'Close' : 'Menu';
  });
  document.body.prepend(nav);

  // ── Free preview meter ──────────────────────────────────────────────────
  // Visitors who aren't signed in get FREE_LOOKS deeper looks (a profile, a
  // bill, a rep's money page, a court case). Repeat visits to the same item
  // don't count. After that, a free sign-up is required to keep going.
  // Search engines start with empty storage, so pages stay indexable.
  const FREE_LOOKS = 3;
  const KEY = 'civitas_free_looks';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
  const write = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
  const nextUrl = () => encodeURIComponent(location.pathname + location.search);

  function gateCss() {
    if (document.getElementById('cvGateCss')) return;
    const st = document.createElement('style'); st.id = 'cvGateCss';
    st.textContent = `
      .cv-meter { background:#faf8f3; border-bottom:1px solid #ddd8ce; font:500 .8rem 'DM Sans',system-ui,sans-serif; color:#0f1923; text-align:center; padding:7px 14px; }
      .cv-meter a { color:#b5371f; font-weight:600; text-decoration:none; margin-left:6px; }
      .cv-gate { position:fixed; inset:46px 0 0 0; z-index:1200; background:rgba(244,241,235,.72); backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); display:flex; align-items:center; justify-content:center; padding:20px; }
      .cv-gate-card { background:#fff; border:1px solid #0f1923; max-width:470px; width:100%; padding:30px 28px; box-shadow:0 20px 50px rgba(15,25,35,.18); font-family:'DM Sans',system-ui,sans-serif; color:#0f1923; }
      .cv-gate-card .eyebrow { font-size:.66rem; letter-spacing:3px; text-transform:uppercase; font-weight:600; color:#b5371f; margin-bottom:10px; }
      .cv-gate-card h2 { font-family:'DM Serif Display',Georgia,serif; font-weight:normal; font-size:1.75rem; line-height:1.15; margin:0 0 10px; }
      .cv-gate-card p { font-size:.93rem; line-height:1.65; color:#3b3833; margin:0 0 8px; }
      .cv-gate-card ul { margin:10px 0 18px 18px; padding:0; font-size:.88rem; line-height:1.8; color:#3b3833; }
      .cv-gate-btns { display:flex; gap:10px; flex-wrap:wrap; }
      .cv-gate-btns a { display:inline-block; padding:12px 18px; font-weight:600; font-size:.88rem; text-decoration:none; border-radius:2px; }
      .cv-gate-btns .primary { background:#0f1923; color:#f4f1eb; } .cv-gate-btns .primary:hover { background:#b5371f; }
      .cv-gate-btns .ghost { border:1px solid #ddd8ce; color:#0f1923; }
      .cv-gate-back { display:inline-block; margin-top:14px; font-size:.8rem; color:#6e6860; }
      .cv-walled [data-deep] { display:none !important; }
      .cv-walled [data-teaser] .vote-row:nth-of-type(n+4) { display:none; }
      .cv-lock { border:1px solid #0f1923; background:#fff; padding:22px 24px; margin:22px 0; font-family:'DM Sans',system-ui,sans-serif; color:#0f1923; }
      .cv-lock .eyebrow { font-size:.64rem; letter-spacing:3px; text-transform:uppercase; font-weight:600; color:#b5371f; margin-bottom:8px; }
      .cv-lock h3 { font-family:'DM Serif Display',Georgia,serif; font-weight:normal; font-size:1.35rem; margin:0 0 6px; }
      .cv-lock p { font-size:.9rem; line-height:1.6; color:#3b3833; margin:0 0 14px; }
      .cv-lock .cv-gate-btns a { padding:10px 16px; font-size:.84rem; }
    `;
    document.head.appendChild(st);
  }

  function showGate() {
    gateCss();
    if (document.querySelector('.cv-gate')) return;
    const g = document.createElement('div');
    g.className = 'cv-gate';
    g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); g.setAttribute('aria-labelledby', 'cvGateTitle');
    g.innerHTML = `<div class="cv-gate-card">
      <div class="eyebrow">You've used your ${FREE_LOOKS} free looks</div>
      <h2 id="cvGateTitle">Keep exploring with a free account</h2>
      <p>Civitas is free. An account just takes your email, and you get:</p>
      <ul>
        <li>Every representative's votes, donors and bills</li>
        <li>Plain-English bill breakdowns and Supreme Court cases</li>
        <li>Your saved addresses, local meetings and issues near you</li>
      </ul>
      <div class="cv-gate-btns">
        <a class="primary" href="/auth.html?next=${nextUrl()}">Create a free account</a>
        <a class="ghost" href="/auth.html?next=${nextUrl()}">Log in</a>
      </div>
      <a class="cv-gate-back" href="/">← Back to search</a>
    </div>`;
    document.body.appendChild(g);
    document.body.style.overflow = 'hidden';
    g.querySelector('.primary').focus();
  }

  // Soft wall: once the free looks are used, the page still shows its
  // headline content; sections marked data-deep are replaced by one card
  // explaining what a free account unlocks.
  function lockCardHTML(what) {
    gateCss();
    return `<div class="cv-lock" role="note">
      <div class="eyebrow">🔒 Free account required</div>
      <h3>See ${what || 'the full picture'}</h3>
      <p>You've used your ${FREE_LOOKS} free deep dives. Headlines stay free. A free account (just your email) unlocks every detail, on every page.</p>
      <div class="cv-gate-btns">
        <a class="primary" href="/auth.html?next=${nextUrl()}">Create a free account</a>
        <a class="ghost" href="/auth.html?next=${nextUrl()}">Log in</a>
      </div>
    </div>`;
  }
  function wallPage() {
    gateCss();
    document.documentElement.classList.add('cv-walled');
    const first = document.querySelector('[data-deep]');
    if (!first) return showGate(); // page has no headline view
    const what = document.querySelector('[data-wall-what]')?.dataset.wallWhat;
    first.insertAdjacentHTML('beforebegin', lockCardHTML(what));
  }

  function showMeter(left) {
    gateCss();
    const old = document.querySelector('.cv-meter'); if (old) old.remove();
    const m = document.createElement('div');
    m.className = 'cv-meter';
    m.innerHTML = `Free preview: ${left === 0 ? 'this is your last free look' : `${left} free look${left === 1 ? '' : 's'} left`}.<a href="/auth.html?next=${nextUrl()}">Sign up free to keep exploring →</a>`;
    nav.after(m);
  }

  // Count one deeper look at `item`. Returns false once the free looks are
  // used up; the caller (or wallPage) then shows the headline version.
  function use(item, { wall = false } = {}) {
    if (signedIn || !item) return true;
    const seen = read();
    if (!seen.includes(item)) {
      if (seen.length >= FREE_LOOKS) { if (wall) wallPage(); return false; }
      seen.push(item); write(seen);
    }
    showMeter(Math.max(0, FREE_LOOKS - seen.length));
    return true;
  }

  // Which page loads count as a deeper look.
  const q = new URLSearchParams(location.search);
  let item = null;
  if (here === '/representative.html') {
    let name = '';
    try { name = JSON.parse(sessionStorage.getItem('civitas_selected_official') || 'null')?.official?.name || ''; } catch {}
    item = `rep:${q.get('bioguide') || name || 'unknown'}`;
  } else if (here === '/ballot.html' && q.get('number')) {
    item = `bill:${q.get('congress')}-${q.get('type')}-${q.get('number')}`;
  } else if (here === '/money.html' && q.get('bioguide')) {
    item = `money:${q.get('bioguide')}`;
  }
  if (item) use(item, { wall: true });

  window.CivitasMeter = { use, signedIn, limit: FREE_LOOKS, lockCardHTML };
})();

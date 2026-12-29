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
})();

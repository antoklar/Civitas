// Civitas Structured Civil Discourse (V7).
//
// Usage: CivitasDiscourse.mount(containerEl, { billKey: '119-hr-1234', billLabel: 'H.R. 1234' })
// Requires supabase-js v2 (window.supabase) on the page.
//
// Every argument is structured: a side, a one-line claim, the reasoning, an
// optional source, and the strongest point on the other side. Members mark
// arguments "helpful" (quality, not agreement). Members are anonymous here.

(function () {
  const SUPABASE_URL = 'https://mhcupdxtgvhmxnddshhd.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_z2i0uc0CrH47APPNlyH_6g_8Kjb37vA';
  const SIDES = { support: 'Support', oppose: 'Oppose' };
  const FLAG_REASONS = { incivility: 'Uncivil or a personal attack', misinformation: 'Misleading or false', spam: 'Spam or advertising', off_topic: 'Off topic', personal_info: 'Shares personal information' };
  const SHOW = 4;

  const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const day = d => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

  const css = `
    .cd-intro { font-size:.88rem; color:var(--muted,#6e6860); line-height:1.6; margin-bottom:16px; }
    .cd-cols { display:grid; grid-template-columns:1fr 1fr; gap:18px; }
    @media (max-width:720px) { .cd-cols { grid-template-columns:1fr; } }
    .cd-col h3 { font-size:.7rem; letter-spacing:3px; text-transform:uppercase; font-weight:600; margin-bottom:10px; display:flex; justify-content:space-between; }
    .cd-col.support h3 { color:#2f6f4f; } .cd-col.oppose h3 { color:#8a2d1a; }
    .cd-arg { background:#fff; border:1px solid var(--border,#ddd8ce); border-radius:2px; padding:14px 16px; margin-bottom:10px; }
    .cd-col.support .cd-arg { border-top:3px solid #2f6f4f; } .cd-col.oppose .cd-arg { border-top:3px solid #8a2d1a; }
    .cd-claim { font-family:'DM Serif Display',serif; font-size:1.05rem; line-height:1.3; }
    .cd-body { font-size:.86rem; line-height:1.6; margin-top:6px; white-space:pre-wrap; }
    .cd-steel { font-size:.8rem; line-height:1.55; margin-top:8px; padding:8px 10px; background:var(--cream,#faf8f3); border-left:2px solid var(--gold,#c9973a); color:#3b3833; }
    .cd-steel b { font-weight:600; }
    .cd-foot { display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-top:10px; font-size:.75rem; color:var(--muted,#6e6860); }
    .cd-foot a { color:var(--accent,#b5371f); }
    .cd-btn { background:none; border:1px solid var(--border,#ddd8ce); border-radius:2px; font:inherit; font-size:.75rem; padding:4px 9px; cursor:pointer; color:var(--ink,#0f1923); }
    .cd-btn:hover { border-color:var(--ink,#0f1923); }
    .cd-btn.on { background:var(--accent-light,#f5ece9); border-color:var(--accent,#b5371f); color:var(--accent,#b5371f); font-weight:600; }
    .cd-btn.link { border:none; padding:4px 2px; color:var(--muted,#6e6860); text-decoration:underline; }
    .cd-empty { font-size:.85rem; color:var(--muted,#6e6860); font-style:italic; padding:12px 0; }
    .cd-more { margin-top:4px; }
    .cd-form { background:#fff; border:1px solid var(--ink,#0f1923); border-radius:2px; padding:16px; margin-top:16px; display:grid; gap:8px; }
    .cd-form label { font-size:.7rem; letter-spacing:1.5px; text-transform:uppercase; font-weight:600; color:var(--muted,#6e6860); margin-top:4px; }
    .cd-form input, .cd-form textarea, .cd-form select { font:inherit; font-size:.9rem; padding:9px 11px; border:1px solid var(--border,#ddd8ce); border-radius:2px; width:100%; }
    .cd-form .hint { font-size:.75rem; color:var(--muted,#6e6860); }
    .cd-sides { display:flex; gap:8px; }
    .cd-sides label { text-transform:none; letter-spacing:0; font-size:.9rem; color:var(--ink,#0f1923); display:flex; gap:6px; align-items:center; border:1px solid var(--border,#ddd8ce); padding:8px 12px; cursor:pointer; margin:0; }
    .cd-msg { font-size:.82rem; color:var(--accent,#b5371f); min-height:1.1em; }
    .cd-flagbox { margin-top:8px; display:flex; gap:6px; flex-wrap:wrap; align-items:center; }
  `;

  let sb = null;
  function client() {
    if (!sb && window.supabase) sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    return sb;
  }

  async function mount(el, { billKey, billLabel }) {
    if (!el || !billKey) return;
    if (!document.getElementById('cd-style')) {
      const st = document.createElement('style'); st.id = 'cd-style'; st.textContent = css; document.head.appendChild(st);
    }
    const db = client();
    if (!db) { el.innerHTML = '<p class="cd-empty">Discussion is unavailable right now.</p>'; return; }

    const state = { el, billKey, billLabel, user: null, args: [], helpful: new Set(), flagged: new Set(), expanded: { support: false, oppose: false }, formSide: null };
    el.dataset.billKey = billKey;
    el.innerHTML = '<p class="cd-empty">Loading the discussion…</p>';
    try { const { data: { session } } = await db.auth.getSession(); state.user = session?.user || null; } catch {}
    await load(state);
    el.onclick = e => onClick(state, e);
  }

  async function load(state) {
    const db = client();
    const { data, error } = await db.from('discourse_arguments')
      .select('id,user_id,side,claim,reasoning,steelman,source_url,helpful_count,created_at')
      .eq('bill_key', state.billKey)
      .order('helpful_count', { ascending: false })
      .order('created_at', { ascending: true })
      .limit(200);
    if (state.el.dataset.billKey !== state.billKey) return; // a different bill loaded meanwhile
    if (error) { state.el.innerHTML = '<p class="cd-empty">Discussion is unavailable right now.</p>'; return; }
    state.args = data || [];
    if (state.user && state.args.length) {
      const ids = state.args.map(a => a.id);
      const [h, f] = await Promise.all([
        db.from('discourse_helpful').select('argument_id').eq('user_id', state.user.id).in('argument_id', ids),
        db.from('discourse_flags').select('argument_id').eq('user_id', state.user.id).in('argument_id', ids),
      ]);
      state.helpful = new Set((h.data || []).map(x => x.argument_id));
      state.flagged = new Set((f.data || []).map(x => x.argument_id));
    }
    render(state);
  }

  function argHtml(state, a) {
    const own = state.user && a.user_id === state.user.id;
    const other = a.side === 'support' ? 'oppose' : 'support';
    return `<div class="cd-arg" data-id="${a.id}">
      <div class="cd-claim">${esc(a.claim)}</div>
      <div class="cd-body">${esc(a.reasoning)}</div>
      <div class="cd-steel"><b>Best point on the ${SIDES[other].toLowerCase()} side, in this member's words:</b> ${esc(a.steelman)}</div>
      <div class="cd-foot">
        <button class="cd-btn${state.helpful.has(a.id) ? ' on' : ''}" type="button" data-act="helpful" ${own ? 'disabled title="Your argument"' : ''}>Helpful · ${a.helpful_count ?? 0}</button>
        ${a.source_url ? `<a href="${esc(a.source_url)}" target="_blank" rel="noopener nofollow ugc">Source</a>` : ''}
        <span>${day(a.created_at)}</span>
        ${own ? '<button class="cd-btn link" type="button" data-act="delete">Delete</button>'
              : state.flagged.has(a.id) ? '<span>Flagged</span>' : '<button class="cd-btn link" type="button" data-act="flag">Flag</button>'}
      </div>
    </div>`;
  }

  function colHtml(state, side) {
    const list = state.args.filter(a => a.side === side);
    const shown = state.expanded[side] ? list : list.slice(0, SHOW);
    const mine = state.user && list.some(a => a.user_id === state.user.id);
    return `<div class="cd-col ${side}">
      <h3><span>${SIDES[side]}</span><span>${list.length}</span></h3>
      ${list.length ? shown.map(a => argHtml(state, a)).join('') : `<p class="cd-empty">No one has made the case to ${SIDES[side].toLowerCase()} this bill yet.</p>`}
      ${list.length > SHOW && !state.expanded[side] ? `<button class="cd-btn cd-more" type="button" data-act="more" data-side="${side}">Show all ${list.length}</button>` : ''}
      ${mine ? '' : `<button class="cd-btn" type="button" data-act="write" data-side="${side}" style="margin-top:6px">+ Make the case to ${SIDES[side].toLowerCase()}</button>`}
    </div>`;
  }

  function render(state) {
    // Keep a half-written argument intact across re-renders.
    const openForm = state.el.querySelector('#cdForm');
    state.el.innerHTML = `
      <p class="cd-intro">Make your best case for or against ${esc(state.billLabel || 'this bill')}. Every argument has to name the strongest point on the other side, and members rate arguments as <em>helpful</em> for how well they're made, not whether they agree.</p>
      <div class="cd-cols">${colHtml(state, 'support')}${colHtml(state, 'oppose')}</div>
      <div id="cdFormSlot"></div>`;
    if (openForm) state.el.querySelector('#cdFormSlot').appendChild(openForm);
    else if (state.formSide) showForm(state, state.formSide);
  }

  function showForm(state, side) {
    state.formSide = side;
    const slot = state.el.querySelector('#cdFormSlot');
    if (!state.user) {
      slot.innerHTML = `<p class="cd-intro"><a href="/auth.html?next=${encodeURIComponent(location.pathname + location.search)}" style="color:var(--accent,#b5371f);font-weight:600">Sign in</a> to add an argument.</p>`;
      return;
    }
    const other = side === 'support' ? 'oppose' : 'support';
    slot.innerHTML = `<form class="cd-form" id="cdForm">
      <div class="cd-sides">
        <label><input type="radio" name="cdSide" value="support" ${side === 'support' ? 'checked' : ''}> Support</label>
        <label><input type="radio" name="cdSide" value="oppose" ${side === 'oppose' ? 'checked' : ''}> Oppose</label>
      </div>
      <label for="cdClaim">Your claim, in one line</label>
      <input id="cdClaim" maxlength="160" required minlength="10" placeholder="e.g. This would lower prescription costs for seniors">
      <label for="cdReason">Why: your reasoning and evidence</label>
      <textarea id="cdReason" rows="5" maxlength="1500" required minlength="40" placeholder="Explain how and why. Facts, numbers, and examples persuade more than adjectives."></textarea>
      <label for="cdSteel">The strongest point on the <span id="cdOther">${SIDES[other].toLowerCase()}</span> side</label>
      <textarea id="cdSteel" rows="2" maxlength="400" required minlength="20" placeholder="State the other side's best argument fairly, the way they would."></textarea>
      <div class="hint">Required. If you can't state the other side's best point, you're not ready to argue against it.</div>
      <label for="cdSource">Source link (optional)</label>
      <input id="cdSource" type="url" maxlength="500" placeholder="https://…">
      <div class="cd-msg" id="cdMsg" aria-live="polite"></div>
      <div style="display:flex;gap:8px"><button class="cd-btn on" type="submit" id="cdSubmit">Post argument</button><button class="cd-btn" type="button" data-act="cancel">Cancel</button></div>
      <div class="hint">Posted anonymously as a Civitas member. Attack ideas, not people.</div>
    </form>`;
    const form = slot.querySelector('#cdForm');
    form.addEventListener('change', e => {
      if (e.target.name === 'cdSide') slot.querySelector('#cdOther').textContent = SIDES[e.target.value === 'support' ? 'oppose' : 'support'].toLowerCase();
    });
    form.addEventListener('submit', e => submit(state, e));
    slot.querySelector('#cdClaim').focus();
  }

  async function submit(state, e) {
    e.preventDefault();
    const f = e.target, msg = f.querySelector('#cdMsg');
    const side = f.querySelector('input[name=cdSide]:checked').value;
    const src = f.querySelector('#cdSource').value.trim();
    if (src && !/^https:\/\//i.test(src)) { msg.textContent = 'Source links must start with https://'; return; }
    f.querySelector('#cdSubmit').disabled = true; msg.textContent = 'Posting…';
    const { error } = await client().from('discourse_arguments').insert({
      bill_key: state.billKey, user_id: state.user.id, side,
      claim: f.querySelector('#cdClaim').value.trim(),
      reasoning: f.querySelector('#cdReason').value.trim(),
      steelman: f.querySelector('#cdSteel').value.trim(),
      source_url: src || null,
    });
    if (error) {
      msg.textContent = /duplicate|unique/i.test(error.message) ? `You've already made the case to ${SIDES[side].toLowerCase()} this bill. Delete it first to post a new one.`
        : /check/i.test(error.message) ? 'Claim needs 10+ characters, reasoning 40+, and the other side\'s best point 20+.'
        : 'Couldn\'t post right now. Try again in a minute.';
      f.querySelector('#cdSubmit').disabled = false;
      return;
    }
    state.formSide = null;
    f.remove(); // so render() doesn't carry the finished form over
    load(state);
  }

  async function onClick(state, e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, card = b.closest('.cd-arg'), id = card?.dataset.id;
    const db = client();
    if (act === 'more') { state.expanded[b.dataset.side] = true; return render(state); }
    if (act === 'write') { showForm(state, b.dataset.side); return; }
    if (act === 'cancel') { state.formSide = null; state.el.querySelector('#cdForm')?.remove(); return; }
    if (!state.user) { location.href = `/auth.html?next=${encodeURIComponent(location.pathname + location.search)}`; return; }
    const a = state.args.find(x => x.id === id); if (!a) return;

    if (act === 'helpful') {
      const had = state.helpful.has(id);
      had ? (state.helpful.delete(id), a.helpful_count--) : (state.helpful.add(id), a.helpful_count++);
      render(state);
      const { error } = had
        ? await db.from('discourse_helpful').delete().eq('argument_id', id).eq('user_id', state.user.id)
        : await db.from('discourse_helpful').insert({ argument_id: id, user_id: state.user.id });
      if (error) { had ? (state.helpful.add(id), a.helpful_count++) : (state.helpful.delete(id), a.helpful_count--); render(state); }
    }
    if (act === 'delete') {
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Click again to delete'; return; }
      await db.from('discourse_arguments').delete().eq('id', id);
      load(state);
    }
    if (act === 'flag') {
      const box = document.createElement('div'); box.className = 'cd-flagbox';
      box.innerHTML = `<select aria-label="Reason">${Object.entries(FLAG_REASONS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
        <button class="cd-btn" type="button" data-act="flag-send">Send flag</button>`;
      b.replaceWith(box);
    }
    if (act === 'flag-send') {
      const reason = card.querySelector('.cd-flagbox select').value;
      const { error } = await db.from('discourse_flags').insert({ argument_id: id, user_id: state.user.id, reason });
      if (!error || /duplicate/i.test(error.message)) state.flagged.add(id);
      render(state);
    }
  }

  window.CivitasDiscourse = { mount };
})();

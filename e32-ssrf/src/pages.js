// Lab Shop's pages: plain HTML, one style. Text #1f2430 on #ffffff is about 15.5 to 1, links and buttons #3b3fc4 about
// 7.8 to 1, the muted #545b6b 6.4 to 6.8, the red and green 7.1 to 7.3 (WCAG AA asks 4.5 to 1). Checked once for this style, 2026-11-06.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const css = `
*{box-sizing:border-box}body{margin:0;font:17px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;color:#1f2430;background:#ffffff}
header{display:flex;align-items:center;gap:20px;padding:12px 24px;border-bottom:1px solid #d9dce3;background:#f6f7fa}
header b{font-size:19px}header nav{display:flex;gap:16px;flex:1}header form{margin:0}
a{color:#3b3fc4}main{max-width:820px;padding:20px 24px}h1{font-size:26px;margin:4px 0 14px}
.card{border:1px solid #d9dce3;border-radius:10px;padding:14px 18px;margin:12px 0}
.muted{color:#545b6b}.tag{display:inline-block;padding:1px 8px;border-radius:6px;background:#eceefe;color:#2b2f99;font-size:15px}
button,.btn{font:inherit;padding:6px 14px;border-radius:8px;border:1px solid #3b3fc4;background:#3b3fc4;color:#fff;cursor:pointer;text-decoration:none}
button.plain{background:#fff;color:#3b3fc4}input{font:inherit;padding:6px 10px;border:1px solid #9aa0ad;border-radius:8px}
table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #d9dce3;vertical-align:top}
th{font-size:15px;color:#545b6b}.on{color:#14662f;font-weight:600}.off{color:#a8200d;font-weight:600}
.idor{color:#a8200d;font-weight:600}.fetch th{width:190px}.fetch td,.fetch code{overflow-wrap:anywhere}pre{background:#f6f7fa;border-radius:8px;padding:12px;white-space:pre-wrap}
`;

const page = (title, me, body, lab = false) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${css}</style></head><body>
<header><b>${lab ? 'Lab Shop · the lab' : 'Lab Shop'}</b><nav><a href="/orders">My orders</a><a href="/profile">My profile</a>${lab ? '<a href="/lab">Switches</a><a href="/lab/happened">What happened</a>' : ''}</nav>
${me ? `<span class="muted">Signed in as ${esc(me.name.split(' ')[0])}</span><form method="post" action="/logout"><button class="plain">Sign out</button></form>` : '<a href="/login">Sign in</a>'}</header>
<main>${body}</main></body></html>`;

export const home = ({ me, state, files }) => page('Lab Shop', me, `
<h1>Lab Shop</h1>
<p>A made-up web shop on this computer, for PeelSec's videos. Test users and sample data only.</p>
<div class="card"><b>Test users</b><table><tr><th>User</th><th>Sign in with</th><th>Password</th></tr>
<tr><td>Ana Lee (user 1)</td><td>ana</td><td>ana-lab-pass</td></tr><tr><td>Ben Cole (user 2)</td><td>ben</td><td>ben-lab-pass</td></tr></table></div>
<p><a class="btn" href="/login">Sign in</a> &nbsp; <a href="/lab">The lab's switches</a> · <a href="/lab/happened">What happened</a></p>
<p class="muted">Ownership check: ${esc(state.checks)} · Order IDs: ${esc(state.ids)}</p>`);

export const login = ({ me, error }) => page('Sign in · Lab Shop', me, `
<h1>Sign in</h1>${error ? `<p class="off">${esc(error)}</p>` : ''}
<form method="post" action="/login" class="card" style="max-width:360px">
<p><label>User<br><input name="username" autocomplete="off"></label></p>
<p><label>Password<br><input name="password" type="password" autocomplete="off"></label></p>
<button>Sign in</button></form>
<p class="muted">Test users: ana / ana-lab-pass, ben / ben-lab-pass.</p>`);

export const myOrders = ({ me, orders }) => page('My orders · Lab Shop', me, `
<h1>My orders</h1>${orders.map(o => `<div class="card"><a href="/orders/${esc(o.id)}"><b>Order ${esc(o.number)}</b></a>
<div>${esc(o.items)}</div><div class="muted">Total ${esc(o.total)} · <a href="/invoices/invoice-${esc(o.number)}.pdf">Invoice</a></div></div>`).join('') || '<p>No orders.</p>'}`);

export const orderPage = ({ me, id }) => page('Order · Lab Shop', me, `
<h1 id="t">Order</h1><div id="o" class="card muted">Loading...</div>
<script>
fetch(location.pathname, { headers: { Accept: 'application/json' } }).then(r => r.json().catch(() => null).then(o => {
  const box = document.getElementById('o');
  if (!r.ok || !o) { box.textContent = r.ok ? 'No order here.' : 'Not found.'; return; }
  document.getElementById('t').textContent = 'Order ' + o.number;
  box.className = 'card';
  box.innerHTML = '';
  for (const [k, v] of [['Owner', o.owner], ['Items', o.items], ['Total', o.total], ['Deliver to', o.address], ['Delivery note', o.note]]) {
    const d = document.createElement('div'); d.innerHTML = '<b></b> '; d.firstChild.textContent = k + ':'; d.append(String(v)); box.append(d);
  }
}));
</script>`);

export const profile = ({ me }) => page('My profile · Lab Shop', me, `
<h1>My profile</h1>
<form id="f" class="card" style="max-width:460px">
<p><label>Name<br><input id="name" value="${esc(me.name)}" autocomplete="off"></label></p>
<input type="hidden" id="user_id" value="${esc(me.id)}">
<button>Save</button> <span id="saved" class="on"></span></form>
<p class="muted">Deliver to: ${esc(me.address)}</p>
<script>
document.getElementById('f').addEventListener('submit', async e => {
  e.preventDefault();
  const r = await fetch('/profile', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: document.getElementById('name').value, user_id: Number(document.getElementById('user_id').value) }) });
  document.getElementById('saved').textContent = r.ok ? 'Saved' : 'Not saved';
});
</script>`);

export const userCard = ({ me, user }) => page(`${user.name} · Lab Shop`, me, `
<h1>${esc(user.name)}</h1><div class="card"><div class="muted">User ${esc(user.id)} · a Lab Shop customer</div>
${me && me.id === user.id ? '<p><a class="btn" href="/profile">Edit</a></p>' : ''}</div>`);

export const notFound = () => page('Not found · Lab Shop', null, '<h1>Not found</h1>');

export const lab = ({ me, state, files, names, ssrfFiles, ssrfNames, imdsNames }) => page('The lab · Lab Shop', me, `
<h1>The lab's switches</h1>
<div class="card"><b>Ownership check:</b> <span class="${state.checks === 'off' ? 'off' : 'on'}">${esc(names[state.checks])}</span>
<p>${['off', 'read', 'on'].map(c => `<a class="btn" ${c === state.checks ? 'style="opacity:.55"' : ''} href="/lab/set?checks=${c}">${esc(names[c])}</a>`).join(' ')}</p>
<table><tr><th>Part</th><th>File in use</th></tr>${Object.entries(files).map(([k, f]) => `<tr><td>${esc(k)}</td><td><code>${esc(f)}</code></td></tr>`).join('')}</table></div>
<div class="card"><b>Order IDs:</b> ${esc(state.ids)}
<p><a class="btn" href="/lab/set?ids=numbers">numbers</a> <a class="btn" href="/lab/set?ids=random">random</a> &nbsp; <a href="/lab/story">The story card</a></p></div>
<div class="card"><b>URL check (E32):</b> <span class="${state.ssrf === 'on' ? 'on' : 'off'}">${esc(ssrfNames[state.ssrf])}</span>
<p>${['off', 'text', 'on'].map(c => `<a class="btn" ${c === state.ssrf ? 'style="opacity:.55"' : ''} href="/lab/set?ssrf=${c}">${esc(c === 'text' ? 'text only' : c)}</a>`).join(' ')}</p>
<table><tr><th>Part</th><th>File in use</th></tr>${Object.entries(ssrfFiles).map(([k, f]) => `<tr><td>${esc(k)}</td><td><code>${esc(f)}</code></td></tr>`).join('')}</table></div>
<div class="card"><b>Token (the IMDSv2 imitation):</b> <span class="${state.imds === 'v2' ? 'on' : 'off'}">${esc(imdsNames[state.imds])}</span>
<p><a class="btn" ${state.imds === 'v1' ? 'style="opacity:.55"' : ''} href="/lab/set?imds=v1">off</a> <a class="btn" ${state.imds === 'v2' ? 'style="opacity:.55"' : ''} href="/lab/set?imds=v2">on</a> &nbsp; <a href="/lab/inside-log">The stock service's log</a></p></div>
<div class="card"><b>Resets</b><p><a class="btn" href="/lab/reset?data">Sample data back</a> <span class="muted">(everyone stays signed in)</span></p>
<p><a class="btn" href="/lab/reset?all">Everything</a> <span class="muted">(signs everyone out, both checks off, token off, number IDs, logs cleared)</span></p></div>
<p class="muted">A switch swaps the route files in the running server: everyone stays signed in.</p>`, true);

export const happened = ({ me, state, names }) => page('What happened · Lab Shop', me, `
<h1>What happened</h1><p class="muted">The app's two questions for each request. Ownership check now: ${esc(names[state.checks])}. Newest first.</p>
<table><tr><th>Request</th><th>Who are you?</th><th>Whose is it?</th><th>Was question 2 asked?</th><th>Sent back</th><th>Verdict</th></tr>
${state.happened.map(h => `<tr><td><code>${esc(h.request)}</code></td><td>${esc(h.who)}</td><td>${esc(h.whose)}</td><td>${esc(h.asked)}</td>
<td>${esc(h.sent)}</td><td class="${h.verdict.includes('IDOR') ? 'idor' : ''}">${esc(h.verdict)}</td></tr>`).join('') || '<tr><td colspan="6">Nothing yet.</td></tr>'}</table>
<h1 style="margin-top:28px">The shop's server's own fetches</h1><p class="muted">Caido never sees these: they start inside the server. URL check now: ${esc(state.ssrf)} · token: ${esc(state.imds === 'v2' ? 'on' : 'off')}. Newest first.</p>
${state.fetches.map(f => `<div class="card fetch"><p class="${/SSRF|401/.test(f.verdict) ? 'idor' : ''}" style="margin:0 0 8px">Verdict: ${esc(f.verdict)}</p>
<table><tr><th>Asked by</th><td>${esc(f.asked)}<div class="muted"><code>${esc(f.request)}</code></div></td></tr>
<tr><th>URL as typed</th><td><code>${esc(f.url)}</code></td></tr>
<tr><th>The check saw</th><td>${esc(f.saw)}</td></tr>
<tr><th>Where the name really pointed</th><td>${esc(f.pointed)}</td></tr>
<tr><th>Hops</th><td>${f.hops.map(h => h.kind === 'refused' ? `<div>${esc(h.key)}: refused, ${esc(h.why)}</div>` : `<div>${esc(h.method)} ${esc(h.key.replace(/:80$/, ''))}${esc(h.path)}: ${esc(h.status)}${h.location ? ', go to ' + esc(h.location) : ''}</div>`).join('') || '<span class="muted">no connection</span>'}</td></tr>
<tr><th>Answer</th><td>${esc(f.status)}</td></tr></table></div>`).join('') || '<p>Nothing yet.</p>'}`, true);

export const insideLog = ({ me, state }) => page("The stock service's log · Lab Shop", me, `
<h1>The stock service's log</h1><p class="muted">stock.test, inside only: each visit it got. Newest first.</p>
<table><tr><th>Time</th><th>Request</th><th>From</th></tr>
${state.stockLog.map(l => `<tr><td>${esc(l.at)}</td><td><code>${esc(l.method)} ${esc(l.path)}</code></td><td>${esc(l.from)}</td></tr>`).join('') || '<tr><td colspan="3">No visits yet.</td></tr>'}</table>`, true);

export const pictureForm = ({ me, product, has }) => page(`${product.name} · Lab Shop`, me, `
<h1>${esc(product.name)}</h1>
<form id="f" class="card" style="max-width:620px"><b>Add a picture from a URL</b>
<p><input id="url" style="width:100%" placeholder="http://pics.test/lamp.png" autocomplete="off"></p>
<button>Add</button></form>
<div id="out" class="card">${has ? `<img alt="The product's picture" src="/products/${esc(product.id)}/image" style="max-width:240px">` : '<span class="muted">No picture yet.</span>'}</div>
<script>
document.getElementById('f').addEventListener('submit', async e => {
  e.preventDefault();
  const r = await fetch(location.pathname.replace(/picture$/, 'image-from-url'), { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: document.getElementById('url').value }) });
  const out = document.getElementById('out');
  if (r.ok) {
    const img = document.createElement('img'); img.alt = 'The product picture'; img.style.maxWidth = '240px';
    img.src = location.pathname.replace(/picture$/, 'image') + '?' + Date.now(); out.replaceChildren(img); return;
  }
  const pre = document.createElement('pre'); pre.textContent = await r.text(); out.replaceChildren(pre);
});
</script>`);

export const webhookForm = ({ me, url }) => page('Order updates · Lab Shop', me, `
<h1>Order updates by webhook</h1>
<form id="f" class="card" style="max-width:620px"><p>We send a message to this address when an order changes.</p>
<p><input id="url" style="width:100%" value="${esc(url)}" placeholder="http://..." autocomplete="off"></p>
<button>Save and send a test</button> <span id="saved" class="on"></span></form>
<script>
document.getElementById('f').addEventListener('submit', async e => {
  e.preventDefault();
  const r = await fetch('/account/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: document.getElementById('url').value }) });
  const j = await r.json().catch(() => ({}));
  const s = document.getElementById('saved'); s.className = r.ok ? 'on' : 'off'; s.textContent = j.message || j.error || 'Not saved';
});
</script>`);

export const story = ({ me, state, benId }) => page('The story card · Lab Shop', me, `
<h1>The story card</h1>
<div class="card"><p>A link to Ben's order reached Ana by mistake (a forwarded email):</p>
<pre>http://shop.test:8027/orders/${esc(benId)}</pre>
<p class="muted">Order IDs are ${esc(state.ids)} now. The link was hard to guess; whoever has it has the ID.</p></div>`, true);

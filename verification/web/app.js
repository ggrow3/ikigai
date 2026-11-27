// Ikigai's specification checks page. It shows what the Z3 validator found: open issues, the result of each stage,
// and the workflow. How each sentence was translated is shown by the EARS tools' own page, a separate project that
// verification/serve.ps1 starts at http://127.0.0.1:5174/. This page links to it and loads none of its files.
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const $ = (id) => document.getElementById(id);
const OUT = '../out/';
const TRANSLATOR = 'http://127.0.0.1:5174/';
const get = async (name) => {
  const r = await fetch(OUT + name, { cache: 'no-store' });
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return r.json();
};

let data, results;
let resolved = { note: '', issues: [] };

for (const b of document.querySelectorAll('nav button')) b.addEventListener('click', () => showTab(b.dataset.tab));

try {
  [data, results] = await Promise.all([get('translation.json'), get('results.json')]);
  try { resolved = await get('resolved-issues.json'); } catch { /* the log is optional */ }
  start();
} catch (e) {
  $('error').hidden = false;
  $('error').textContent = `Could not load the validator's output (${e.message}). Run validate.ps1 first, then open this page through a local web server.`;
}

function start() {
  const reqs = data.items.filter((i) => i.kind === 'requirement');
  const tables = data.items.filter((i) => i.kind === 'table');
  $('summary').textContent = `${data.sentences.length} EARS sentences read, ${reqs.length} translated to SMT, ` +
    `${tables.length} table rules, base hash ${data.baseHash.slice(0, 12)}`;
  const v = $('verdict');
  v.className = 'verdict ' + (results.passed ? 'ok' : 'bad');
  v.innerHTML = (results.passed ? 'No contradiction found' : `${results.findings.length} problem(s) found`) +
    `<small>${escapeHtml(results.z3)}, ${results.queries} queries${results.provisional ? ', provisional: draft records' : ''}</small>`;
  renderIssues();
  renderChecks();
}

function showTab(name) {
  for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-selected', b.dataset.tab === name);
  for (const s of document.querySelectorAll('.tab')) s.hidden = s.id !== name;
}

// The sentence, table row or constraint behind an id, for showing next to it.
function describe(id) {
  const s = data.sentences.find((x) => x.id === id);
  if (s) return s.text;
  const i = data.items.find((x) => x.id === id);
  return i ? i.readback || i.text : '';
}

// Each id links to its translation in the EARS translator's visualiser.
function idList(ids) {
  return `<ul class="ids">${ids.map((id) => `<li>${data.items.some((i) => i.id === id)
    ? `<a href="${TRANSLATOR}#${encodeURIComponent(id)}">${escapeHtml(id)}</a>` : `<span class="mono">${escapeHtml(id)}</span>`}
    <span class="muted">${escapeHtml(describe(id))}</span></li>`).join('')}</ul>`;
}

function findingHtml(f) {
  return `<div class="finding"><span class="badge fail">stage ${escapeHtml(f.stage)}</span><strong>${escapeHtml(f.title)}</strong>
    ${idList(f.ids)}${f.situation ? `<p class="muted">Situation Z3 found: <code>${escapeHtml(f.situation)}</code></p>` : ''}</div>`;
}

function renderIssues() {
  const lintProblems = results.lint.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('ears lint:'));
  const lintFailed = results.stages.some((s) => s.stage.startsWith('0') && !s.passed);
  const undecided = results.stages.filter((s) => !s.passed && !s.stage.startsWith('0') && !results.findings.some((f) => f.stage === s.stage));
  const open = results.findings.length + (lintFailed ? lintProblems.length : 0) + undecided.length;
  $('issuesTab').textContent = `Issues (${open} open, ${resolved.issues.length} fixed)`;
  const openHtml = open === 0
    ? `<p><span class="badge pass">none</span> The last run found no open issue${results.provisional ? ' (provisional: draft records are included)' : ''}.</p>`
    : (lintFailed ? lintProblems.map((l) => `<div class="finding"><span class="badge fail">stage 0 EARS</span>${escapeHtml(l)}</div>`).join('') : '') +
      results.findings.map(findingHtml).join('') +
      undecided.map((s) => `<div class="finding"><span class="badge fail">stage ${escapeHtml(s.stage)}</span><strong>Z3 could not decide this stage in the time allowed.</strong>
        <p class="muted">That counts as a failure. The report (out/report.md) names the question.</p></div>`).join('');
  const fixedHtml = resolved.issues.length === 0 ? '<p class="muted">No fixed issues are recorded.</p>'
    : resolved.issues.map((r) => `<div class="finding fixed"><span class="badge pass">fixed</span><strong>${escapeHtml(r.title)}</strong>
        <p>${escapeHtml(r.clash)}</p>
        <p><strong>Fix:</strong> ${escapeHtml(r.fix)}</p>
        <p class="muted">Found ${escapeHtml(r.found)} by ${escapeHtml(r.foundBy)}. Sentences as they read now:</p>${idList(r.ids)}</div>`).join('');
  $('issues').innerHTML = `<h2>Open issues in the last run</h2>${openHtml}
    <h2 style="margin-top:24px">Issues found earlier and fixed</h2><p class="muted">${escapeHtml(resolved.note)}</p>${fixedHtml}`;
}

function renderChecks() {
  $('checks').innerHTML =
    `<p class="muted">Each stage is a question put to Z3. A later stage only means something if the earlier ones pass.</p>` +
    results.stages.map((s) => `<div class="stage"><div><span class="badge ${s.passed ? 'pass' : 'fail'}">${s.passed ? 'pass' : 'fail'}</span></div>
      <div><strong>${escapeHtml(s.stage)}</strong> — ${escapeHtml(s.question)}
      ${results.findings.filter((f) => f.stage === s.stage).map(findingHtml).join('')}</div></div>`).join('') +
    `<h2 style="margin-top:20px">EARS sentence check</h2><pre class="code">${escapeHtml(results.lint)}</pre>`;
}

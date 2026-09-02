(function() {
  const fmt = n => '$' + Math.round(n).toLocaleString('en-US');
  const fmtDate = d => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const STORE_KEY = 'harbor:v1';
  const GIT_KEY = 'harbor:gitconfig';

  let state = {
    people: { p1: 'You', p2: 'Partner' },
    accounts: [
      { id: 'a1', name: '401(k)', institution: '', owner: 'p1', balance: 0 },
      { id: 'a2', name: 'Roth IRA', institution: '', owner: 'p2', balance: 0 }
    ],
    goalAmount: null,
    goalDate: null,
    snapshots: [] // { date, p1, p2, total }
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) state = Object.assign(state, JSON.parse(raw));
    } catch (e) { console.error('Could not read saved data', e); }
    render();
    refreshGitNote();
  }

  let saveTimer = null;
  function scheduleSave() {
    clearTimeout(saveTimer);
    document.getElementById('hb-status').textContent = 'Saving…';
    saveTimer = setTimeout(persist, 400);
  }
  function persist() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      document.getElementById('hb-status').textContent = 'Saved on this device';
    } catch (e) {
      document.getElementById('hb-status').textContent = 'Could not save';
      console.error(e);
    }
  }

  function subtotal(owner) {
    return state.accounts.filter(a => a.owner === owner).reduce((s, a) => s + (parseFloat(a.balance) || 0), 0);
  }
  function total() { return subtotal('p1') + subtotal('p2'); }

function updateTotals() {
  const p1 = subtotal('p1'), p2 = subtotal('p2'), t = p1 + p2;
  document.getElementById('hb-total').textContent = fmt(t);
  document.getElementById('hb-p1-total').textContent = fmt(p1);
  document.getElementById('hb-p2-total').textContent = fmt(p2);
  document.getElementById('hb-p1-subtotal').textContent = fmt(p1);
  document.getElementById('hb-p2-subtotal').textContent = fmt(p2);

  const goal = parseFloat(state.goalAmount) || 0;
  const pct = goal > 0 ? Math.min(100, (t / goal) * 100) : 0;
  document.getElementById('hb-progress-fill').style.width = pct + '%';
  document.getElementById('hb-pct').textContent = Math.round(pct) + '%';
}

  function render() {
    document.getElementById('hb-date').textContent = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    const p1 = subtotal('p1'), p2 = subtotal('p2'), t = p1 + p2;
    document.getElementById('hb-total').textContent = fmt(t);
    document.getElementById('hb-p1-total').textContent = fmt(p1);
    document.getElementById('hb-p2-total').textContent = fmt(p2);
    document.getElementById('hb-p1-name').textContent = state.people.p1;
    document.getElementById('hb-p2-name').textContent = state.people.p2;
    document.getElementById('hb-p1-name-input').value = state.people.p1;
    document.getElementById('hb-p2-name-input').value = state.people.p2;
    document.getElementById('hb-p1-subtotal').textContent = fmt(p1);
    document.getElementById('hb-p2-subtotal').textContent = fmt(p2);

    const goal = parseFloat(state.goalAmount) || 0;
    const pct = goal > 0 ? Math.min(100, (t / goal) * 100) : 0;
    document.getElementById('hb-progress-fill').style.width = pct + '%';
    document.getElementById('hb-pct').textContent = Math.round(pct) + '%';

    let remainingText = '';
    if (state.goalDate) {
      const days = Math.ceil((new Date(state.goalDate) - new Date()) / 86400000);
      remainingText = days > 0 ? days.toLocaleString() + ' days left' : 'Target date passed';
    }
    document.getElementById('hb-remaining').textContent = remainingText;

    document.getElementById('hb-goal-amount').value = state.goalAmount || '';
    document.getElementById('hb-goal-date').value = state.goalDate || '';

    renderAccounts('p1');
    renderAccounts('p2');
    renderChart();
    renderSnapLog();
  }

  function renderAccounts(owner) {
    const el = document.getElementById('hb-accounts-' + owner);
    el.innerHTML = '';
    state.accounts.filter(a => a.owner === owner).forEach(acc => {
      const row = document.createElement('div');
      row.className = 'account-row';
      row.innerHTML = `
        <div class="account-row-top">
          <input class="name" value="${escapeHtml(acc.name)}" data-id="${acc.id}" data-field="name">
          <button class="remove" data-id="${acc.id}" title="Remove">×</button>
        </div>
        <div class="account-row-bottom">
          <input class="institution" placeholder="Institution (e.g. Fidelity)" value="${escapeHtml(acc.institution || '')}" data-id="${acc.id}" data-field="institution">
          <input class="balance" type="number" value="${acc.balance}" data-id="${acc.id}" data-field="balance" inputmode="decimal">
        </div>
      `;
      el.appendChild(row);
    });

    el.querySelectorAll('input').forEach(inp => {
      inp.addEventListener('input', e => {
        const id = e.target.dataset.id;
        const field = e.target.dataset.field;
        const acc = state.accounts.find(a => a.id === id);
        if (!acc) return;
        acc[field] = e.target.value;
        updateTotals();
        scheduleSave();
      });
    });
    el.querySelectorAll('.remove').forEach(btn => {
      btn.addEventListener('click', e => {
        const id = e.target.dataset.id;
        state.accounts = state.accounts.filter(a => a.id !== id);
        render();
        scheduleSave();
      });
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  function renderChart() {
    const box = document.getElementById('hb-chart-box');
    if (state.snapshots.length < 2) {
      box.innerHTML = '<div class="chart-empty">' + (state.snapshots.length === 0 ? "Save your first snapshot to start the timeline." : "One more snapshot and you'll see a trend line.") + '</div>';
      return;
    }
    const sorted = [...state.snapshots].sort((a, b) => new Date(a.date) - new Date(b.date));
    const allVals = sorted.flatMap(s => [s.total, s.p1, s.p2]);
    const goal = parseFloat(state.goalAmount);
    const min = Math.min(...allVals, 0);
    const max = Math.max(...allVals, goal || -Infinity);
    const range = (max - min) || 1;
    const w = 400, h = 150, pad = 8;

    function toPoints(key) {
      return sorted.map((s, i) => {
        const x = pad + (i / (sorted.length - 1)) * (w - pad * 2);
        const y = h - pad - (((s[key] || 0) - min) / range) * (h - pad * 2);
        return [x, y];
      });
    }
    function toPath(points) {
      return points.map((p, i) => (i === 0 ? 'M' : 'L') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
    }

    const totalPts = toPoints('total');
    const p1Pts = toPoints('p1');
    const p2Pts = toPoints('p2');
    const areaPath = toPath(totalPts) + ` L${totalPts[totalPts.length-1][0].toFixed(1)},${h-pad} L${totalPts[0][0].toFixed(1)},${h-pad} Z`;

    let goalLine = '';
    if (goal && goal >= min && goal <= max) {
      const gy = h - pad - ((goal - min) / range) * (h - pad * 2);
      goalLine = `<line x1="${pad}" y1="${gy.toFixed(1)}" x2="${w-pad}" y2="${gy.toFixed(1)}" stroke="var(--accent)" stroke-width="1" stroke-dasharray="3,3" opacity="0.6"/>`;
    }

    box.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" width="100%" height="150" preserveAspectRatio="none">
        <defs>
          <linearGradient id="hbFade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--growth)" stop-opacity="0.25"/>
            <stop offset="100%" stop-color="var(--growth)" stop-opacity="0"/>
          </linearGradient>
        </defs>
        ${goalLine}
        <path d="${areaPath}" fill="url(#hbFade)" stroke="none"/>
        <path d="${toPath(p1Pts)}" fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" opacity="0.85"/>
        <path d="${toPath(p2Pts)}" fill="none" stroke="var(--accent-3)" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" opacity="0.85"/>
        <path d="${toPath(totalPts)}" fill="none" stroke="var(--growth)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
        ${totalPts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.5" fill="var(--growth)"/>`).join('')}
      </svg>
      <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-dim);margin-top:2px;">
        <span>${fmtDate(sorted[0].date)}</span>
        <span>${fmtDate(sorted[sorted.length-1].date)}</span>
      </div>
      <div class="chart-legend">
        <span><span class="dot dot-total"></span>Combined</span>
        <span><span class="dot dot-p1"></span>${escapeHtml(state.people.p1)}</span>
        <span><span class="dot dot-p2"></span>${escapeHtml(state.people.p2)}</span>
      </div>
    `;
  }

  function renderSnapLog() {
    const el = document.getElementById('hb-snap-log');
    if (state.snapshots.length === 0) { el.textContent = ''; return; }
    const last = [...state.snapshots].sort((a, b) => new Date(b.date) - new Date(a.date))[0];
    el.textContent = 'Last saved ' + fmtDate(last.date) + ' — ' + fmt(last.total) + ' combined';
  }

  document.querySelectorAll('.add-account').forEach(btn => {
    btn.addEventListener('click', e => {
      const owner = e.target.dataset.owner;
      state.accounts.push({ id: 'a' + Date.now(), name: 'New account', institution: '', owner, balance: 0 });
     // render();
      scheduleSave();
    });
  });

  document.getElementById('hb-p1-name-input').addEventListener('input', e => {
    state.people.p1 = e.target.value || 'You';
  //  render();
    scheduleSave();
  });
  document.getElementById('hb-p2-name-input').addEventListener('input', e => {
    state.people.p2 = e.target.value || 'Partner';
 //   render();
    scheduleSave();
  });

  document.getElementById('hb-goal-amount').addEventListener('input', e => {
    state.goalAmount = e.target.value;
  //  render();
    scheduleSave();
  });
  document.getElementById('hb-goal-date').addEventListener('input', e => {
    state.goalDate = e.target.value;
  //  render();
    scheduleSave();
  });

  document.getElementById('hb-snapshot-btn').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    const p1 = subtotal('p1'), p2 = subtotal('p2');
    const t = p1 + p2;
    const idx = state.snapshots.findIndex(s => s.date === today);
    const snap = { date: today, p1, p2, total: t };
    if (idx >= 0) state.snapshots[idx] = snap; else state.snapshots.push(snap);
    render();
    persist();
    document.getElementById('hb-status').textContent = 'Snapshot saved';
  });

  // Export / Import
  document.getElementById('hb-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'futurehaven-data-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    document.getElementById('hb-status').textContent = 'Exported';
  });
  document.getElementById('hb-import').addEventListener('click', () => {
    document.getElementById('hb-import-file').click();
  });
  document.getElementById('hb-import-file').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = evt => {
      try {
        const imported = JSON.parse(evt.target.result);
        if (!imported.accounts) throw new Error('Not a FutureHaven data file');
        state = Object.assign(state, imported);
        render();
        persist();
        document.getElementById('hb-status').textContent = 'Imported successfully';
      } catch (err) {
        document.getElementById('hb-status').textContent = 'Could not import — invalid file';
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  // Git backup / sync
  function getGitConfig() {
    try {
      const raw = localStorage.getItem(GIT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function refreshGitNote() {
    const cfg = getGitConfig();
    const note = document.getElementById('hb-git-note');
    if (cfg && cfg.token && cfg.owner && cfg.repo) {
      note.innerHTML = `Backing up to <b>${escapeHtml(cfg.owner)}/${escapeHtml(cfg.repo)}</b>. <a href="admin.html">Change settings →</a>` +
        (cfg.lastBackup ? `<br>Last pushed: ${fmtDate(cfg.lastBackup)}` : '');
    } else {
      note.innerHTML = `Git backup isn't set up yet. <a href="admin.html">Configure it in Settings →</a><br>Once it's set up on both phones, push after updating balances and pull before reviewing.`;
    }
  }

  async function githubRequest(cfg, method, body) {
    const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${encodeURIComponent(cfg.path)}?ref=${encodeURIComponent(cfg.branch || 'main')}`;
    const headers = {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
    if (method === 'GET') {
      return fetch(url, { headers });
    }
    headers['Content-Type'] = 'application/json';
    return fetch(url.split('?')[0], { method, headers, body: JSON.stringify(body) });
  }

  document.getElementById('hb-git-push').addEventListener('click', async () => {
    const cfg = getGitConfig();
    if (!cfg || !cfg.token || !cfg.owner || !cfg.repo) {
      document.getElementById('hb-status').textContent = 'Set up Git backup in Settings first';
      return;
    }
    document.getElementById('hb-status').textContent = 'Pushing to Git…';
    try {
      let sha = null;
      const getResp = await githubRequest(cfg, 'GET');
      if (getResp.ok) {
        const data = await getResp.json();
        sha = data.sha;
      }
      const content = btoa(unescape(encodeURIComponent(JSON.stringify(state, null, 2))));
      const body = { message: 'FutureHaven backup ' + new Date().toISOString(), content, branch: cfg.branch || 'main' };
      if (sha) body.sha = sha;
      const putResp = await githubRequest(cfg, 'PUT', body);
      if (!putResp.ok) {
        const errData = await putResp.json().catch(() => ({}));
        throw new Error(errData.message || ('GitHub error ' + putResp.status));
      }
      cfg.lastBackup = new Date().toISOString();
      localStorage.setItem(GIT_KEY, JSON.stringify(cfg));
      refreshGitNote();
      document.getElementById('hb-status').textContent = 'Pushed to Git';
    } catch (e) {
      console.error(e);
      document.getElementById('hb-status').textContent = 'Push failed: ' + e.message;
    }
  });

  document.getElementById('hb-git-pull').addEventListener('click', async () => {
    const cfg = getGitConfig();
    if (!cfg || !cfg.token || !cfg.owner || !cfg.repo) {
      document.getElementById('hb-status').textContent = 'Set up Git backup in Settings first';
      return;
    }
    document.getElementById('hb-status').textContent = 'Pulling from Git…';
    try {
      const getResp = await githubRequest(cfg, 'GET');
      if (!getResp.ok) {
        const errData = await getResp.json().catch(() => ({}));
        throw new Error(errData.message || ('GitHub error ' + getResp.status));
      }
      const data = await getResp.json();
      const decoded = decodeURIComponent(escape(atob(data.content)));
      const imported = JSON.parse(decoded);
      if (!imported.accounts) throw new Error('Backup file looks invalid');
      state = Object.assign(state, imported);
      render();
      persist();
      document.getElementById('hb-status').textContent = 'Pulled latest from Git';
    } catch (e) {
      console.error(e);
      document.getElementById('hb-status').textContent = 'Pull failed: ' + e.message;
    }
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('service-worker.js').catch(err => console.error('SW registration failed', err));
    });
  }

  load();
})();
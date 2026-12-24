// UTOL が表示した一覧の列だけを読む。本文、点数、ログイン情報は取り込まない。
function readTasks(root) {
  const clean = s => (s || '').replace(/\s+/g, ' ').trim();
  const compact = s => clean(s).normalize('NFKC').replace(/\s/g, '');
  const cols = [/^コース名$/, /^コンテンツ(種別)?$/, /^(タイトル|課題名)$/, /^(期限|提出期限|受付期間|実施期間)$/, /^(ステータス|提出状況|状態)$/];
  const items = new Map();
  let invalid = 0, empty = false;
  for (const table of root.querySelectorAll('table')) {
    let pos;
    for (const row of table.rows) {
      const cells = Array.from(row.cells);
      const values = cells.map(c => clean(c.textContent) || clean(c.querySelector('img')?.alt));
      const header = cols.map(re => values.findIndex(v => re.test(compact(v).replace(/[▲▼△▽↕↑↓]/g,''))));
      if (header.every(i => i >= 0)) { pos = header; continue; }
      if (!pos || !values.some(Boolean)) continue;
      if (cells.length === 1) {
        if (/ありません|該当.*なし|見つかりません|^0件/.test(values[0])) empty = true;
        continue;
      }
      let [course,kind,title,period,status] = pos.map(i => values[i] || '');
      kind = compact(kind);
      status = compact(status);
      if (!/^(課題|テスト|アンケート)$/.test(kind) || !course || !title || !status ||
          course.length > 240 || title.length > 320 || status.length > 70) { invalid++; continue; }
      const done = /^(提出済み?|回答済み?|受験済み?|期限内提出|期限後提出|採点済み?)([（(]期限[内後][）)])?$/.test(status);
      const normalized = period.normalize('NFKC');
      const date = [...normalized.matchAll(/(\d{4})[年\/.-](\d{1,2})[月\/.-](\d{1,2})日?\s*(?:\([^)]*\))?\s*(\d{1,2}):(\d\d)/g)].at(-1);
      let due = '', time = null;
      if (date && !/[〜~]\s*$/.test(normalized)) {
        const [,y,m,d,h,n] = date.map(Number);
        const stamp = Date.UTC(y,m-1,d);
        if (new Date(stamp).getUTCDate() === d && m >= 1 && m <= 12 && n < 60 && (h < 24 || (h === 24 && !n))) {
          const pad = x => String(x).padStart(2,'0');
          due = y + '/' + pad(m) + '/' + pad(d) + ' ' + pad(h) + ':' + pad(n);
          time = stamp + ((h-9)*60+n)*60000;
        }
      }
      let path = '';
      for (const a of cells[pos[2]].querySelectorAll('a[href]')) {
        try {
          const url = new URL(a.getAttribute('href'), 'https://utol.ecc.u-tokyo.ac.jp/lms/task');
          if (url.origin !== 'https://utol.ecc.u-tokyo.ac.jp' || url.pathname !== '/lms/course/report/submission') continue;
          const args = new URLSearchParams();
          for (const k of ['idnumber','reportId']) {
            const v = url.searchParams.get(k);
            if (v && /^[A-Za-z0-9_.-]{1,90}$/.test(v)) args.set(k,v);
          }
          if (args.size === 2) path = url.pathname + '?' + args;
        } catch {}
      }
      const id = path || JSON.stringify([course,kind,title,due]);
      if (items.has(id) && items.get(id).status !== status) return {error:'format'};
      items.set(id,{id,course,kind,title,due,time,status,done,path});
    }
  }
  if (invalid || items.size > 1500 || (!items.size && !empty)) return {error:'format'};
  return {items:[...items.values()]};
}

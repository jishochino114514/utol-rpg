const base = 'https://utol.ecc.u-tokyo.ac.jp';
const list = base + '/lms/task';
const board = chrome.runtime.getURL('demo/index.html');
const store = chrome.storage.local;
const access = store.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
const clock = 'utol-read';
async function plan() {
  await access;
  const {auto=true} = await store.get('auto');
  if (!auto) return chrome.alarms.clear(clock);
  if (!(await chrome.alarms.get(clock))) await chrome.alarms.create(clock,{periodInMinutes:20});
}
chrome.runtime.onInstalled.addListener(plan);
chrome.runtime.onStartup.addListener(plan);
chrome.alarms.onAlarm.addListener(a => { if (a.name === clock) queue({type:'tick'}); });
async function openBoard(url) {
  const {items=[]} = await store.get('items');
  const match=url && items.find(t=>{
    if (!t.path) return false;
    const target = new URL(t.path,base);
    return ['idnumber','reportId'].every(k=>target.searchParams.get(k) === url.searchParams.get(k));
  });
  if (url) await chrome.storage.session.set({focusTask:{id:match?.id || null,at:Date.now()}});
  else await chrome.storage.session.remove('focusTask');
  const [tab] = await chrome.runtime.getContexts({contextTypes:['TAB'],documentUrls:[board]});
  if (tab) {
    await chrome.tabs.update(tab.tabId,{active:true});
    await chrome.windows.update(tab.windowId,{focused:true});
  } else await chrome.tabs.create({url:board});
}
chrome.action.onClicked.addListener(()=>openBoard());

async function fetchList() {
  const resp = await fetch(list,{credentials:'include',redirect:'manual',cache:'no-store',
    signal:AbortSignal.timeout(14000),referrerPolicy:'no-referrer'});
  if (resp.type === 'opaqueredirect' || [401,403].includes(resp.status)) return {error:'login'};
  if (resp.status === 429) return {error:'limit'};
  if (!resp.ok) return {error:'network'};
  const html = await resp.text();
  if (html.length > 6000000) return {error:'format'};
  if (!(await chrome.offscreen.hasDocument())) {
    await chrome.offscreen.createDocument({url:'parse.html',reasons:['DOM_PARSER'],
      justification:'UTOLの一覧表を読み取り、課題名・期限・状態を取り出します'});
  }
  try {
    const data = await chrome.runtime.sendMessage({type:'parse',html});
    return data || {error:'format'};
  } finally { await chrome.offscreen.closeDocument(); }
}
async function sync(msg) {
  await access;
  const {auto=true,error,last=0,attempt=0} = await store.get(['auto','error','last','attempt']);
  const now = Date.now();
  if (msg.type === 'clear') {
    await chrome.storage.session.remove('focusTask');
    await store.set({auto:false,items:[],progress:{},last:0,error:'',attempt:0});
    await plan();
    return chrome.action.setBadgeText({text:''});
  }
  if (msg.type === 'auto') {
    await store.set({auto:!!msg.value});
    await plan();
    if (!msg.value) return;
  } else if (msg.type !== 'manual' && !auto) return;
  if (msg.type === 'start' && (error || now - Math.max(last,attempt)<90000)) return;
  if (msg.type === 'tick' && ['login','limit','format'].includes(error)) return;
  if (msg.type === 'return' && (error || now - Math.max(last,attempt) < 15000)) return;
  if (msg.type === 'visit' && now - Math.max(last,attempt) < (error === 'login' ? 10000 : 90000)) return;
  if (msg.type === 'tick' && now - last < 600000) return;
  if (msg.type !== 'list' && error === 'limit' && now-attempt < 1200000) return;
  let data;
  try { data = msg.type === 'list' ? msg : await fetchList(); }
  catch { data = {error:'network'}; }
  if (data.error) {
    await store.set({error:data.error,attempt:now});
    return chrome.action.setBadgeText({text:'!'});
  }
  const items = data.items;
  // 絞り込みやページ送りで見えない課題の手順も保持する。
  await store.set({items,last:now,error:'',attempt:now});
  const pending = items.filter(t => /^(未提出|未回答|未受験)$/.test(t.status) && (!t.time || t.time > now)).length;
  await chrome.action.setBadgeBackgroundColor({color:'#744026'});
  await chrome.action.setBadgeText({text:pending ? String(pending) : ''});
}
let chain = Promise.resolve();
function queue(msg) {
  chain = chain.then(async () => {
    if (msg.type !== 'step') return sync(msg);
    const {items=[],progress={}} = await store.get(['items','progress']);
    if (!items.some(t => t.id === msg.id && !t.done)) return;
    const bits = (progress[msg.id] || 0) ^ (1 << msg.index);
    delete progress[msg.id];
    if (bits) progress[msg.id] = bits;
    await store.set({progress:Object.fromEntries(Object.entries(progress).slice(-500))});
  }).catch(() => ({failed:true}));
  return chain;
}
chrome.runtime.onMessage.addListener((msg,sender,reply) => {
  if (sender.id !== chrome.runtime.id || !sender.url) return;
  const url = new URL(sender.url);
  const fromUTOL = url.origin === base && url.pathname.startsWith('/lms/');
  if (fromUTOL && (msg.type === 'visit' ||
      (msg.type === 'list' && /^\/lms\/task\/?$/.test(url.pathname) && Array.isArray(msg.items)))) {
    queue(msg);
  } else if (fromUTOL && msg.type === 'open' && url.pathname === '/lms/course/report/submission') {
    chain.then(()=>openBoard(url));
  } else if (sender.url === board && ['manual','auto','clear','step','return','start'].includes(msg.type)) {
    queue(msg).then(result => reply(result || {ok:true}));
    return true;
  }
});

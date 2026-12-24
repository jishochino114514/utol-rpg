'use strict';
const $ = selector => document.querySelector(selector);
const originUTOL = 'https://utol.ecc.u-tokyo.ac.jp';
const taskList = originUTOL + '/lms/task';
const S = {b:{}};
let enemy = 'spectra', selected, state = {}, previous = '', flash, filter = 'all';
const route = () => ['b',enemy];
const hp = k => S.b[k].won ? 0 : 1000-200*S.b[k].done.filter(Boolean).length;
function toast(text) {
  $('#toast').textContent=text;
  $('#toast').className='on';
  clearTimeout(flash);
  flash=setTimeout(()=>$('#toast').className='',3400);
}
const send = async (type,extra={}) => {
  try {
    const result=await chrome.runtime.sendMessage({type,...extra});
    if (!result?.ok) toast('更新できませんでした。拡張機能を再読み込みしてください。');
  } catch { toast('このタブを再読み込みしてください。'); }
};
function el(tag,txt,cls) {
  const node=document.createElement(tag);
  node.className=cls || '';
  node.textContent=txt;
  return node;
}
const errors = {
  login:'ログインが必要です。UTOLでログインして一覧を開いてください。',
  network:'通信できません。接続を確認して再試行してください。',
  limit:'UTOLでアクセスが制限されました。20分以上待って再試行してください。',
  format:'一覧を確認できません。UTOLで日本語の課題一覧を開いてください。'
};
const expired = t => t.time && t.time<Date.now();
const pending = t => !t.done && t.status!=='提出不要' && !expired(t);
const order = t => pending(t)?0:t.done?2:1;
const dueLabel = t => (t.due || '期限はUTOLで確認')+(!t.done && expired(t)?' ｜ 期限経過':'');
function listTasks() {
  const all = state.items || [];
  const q = $('#query').value.trim().toLowerCase();
  const tasks=all.filter(t => (filter==='all'||(filter==='open'?pending(t):t.done)) &&
    [t.title,t.course,t.kind].join(' ').toLowerCase().includes(q))
    .sort((a,b)=>order(a)-order(b)||(a.time??Infinity)-(b.time??Infinity));
  const list=$('#entries');
  list.replaceChildren();
  $('#count').textContent=all.filter(pending).length+' 件が進行中';
  $('#score').textContent='◆ '+all.filter(t=>t.done).length+' 討伐';
  if (!tasks.some(t=>t.id===selected)) selected=tasks[0]?.id;
  for (const t of tasks) {
    const b=el('button','','entry');
    b.setAttribute('aria-pressed',String(t.id===selected));
    b.append(el('small',t.course),el('strong',t.title),el('small',t.kind+' ・ '+t.status+'　'+dueLabel(t), t.done?'won':''));
    b.onclick=()=>{ selected=t.id; listTasks(); };
    list.append(b);
  }
  if (!tasks.length) list.append(el('p',all.length?'検索条件に一致する課題がありません。':state.last?'一覧に課題はありません。':'UTOLから取り込むと、ここに課題が並びます。','info'));
  battle(tasks.find(t=>t.id===selected));
}
let lastTask;
function battle(t) {
  const area=$('#arena');
  const bits=state.progress?.[t?.id] || 0;
  const signature=JSON.stringify([t,bits,!!state.last]);
  if (signature===previous) return;
  previous=signature;
  const old=lastTask;
  lastTask=t && {...t,bits};
  if (!t) {
    area.innerHTML='<div class="welcome"><div class="art i-boss"></div><span>✦　UTOL RPG　✦</span><h1></h1><p></p><a class="quest" target="_blank" rel="noreferrer">UTOLの一覧を開く ↗</a></div>';
    $('.welcome h1').textContent=state.last?'課題を選ぼう':'最初の課題を迎えに行こう';
    $('.welcome p').textContent=state.last?'左の一覧や絞り込みを確認してください。':'このChromeでUTOLにログインして、課題・テスト・アンケート一覧を開いてください。取り込んだ課題が1件ずつボスになります。';
    $('.welcome a').href=taskList;
    window.enchant();
    return;
  }
  const same=old?.id===t.id, hit=same && bits>old.bits && !t.done, finishing=same && !old.done && t.done;
  const done=[0,1,2,3].map(i=>!!(bits & (1<<i)));
  if (hit) window.duelStep=Math.log2(bits^old.bits)|0;
  const king=/量子/.test(t.course) || (!/数値/.test(t.course) && Array.from(t.title+t.course).reduce((n,c)=>n+c.codePointAt(0),0)%2);
  enemy=king?'knight':'spectra';
  S.b[enemy]={phase:'open',done,won:t.done?{rank:'金'}:null};
  const health=hp(enemy);
  area.innerHTML='<div class="subject"><div><small></small><h2></h2></div><a class="quest" rel="noreferrer" target="_blank"></a></div>'+
    '<section class="stage"><div class="view open"><div class="art"></div><div class="hd"><div><h1></h1><b class="m"></b></div><div class="bar"><i></i></div></div><div class="cap"></div></div></section>'+
    '<div class="moves"></div><p class="info" id="guide"></p>';
  $('.subject small').textContent=t.course+'　／　'+t.kind+'　・　'+dueLabel(t);
  $('.subject h2').textContent=t.title;
  const link=$('.subject a');
  const direct=/^\/lms\/course\/report\/submission\?idnumber=[\w.-]+&reportId=[\w.-]+$/.test(t.path);
  link.href=direct?originUTOL+t.path:taskList;
  link.textContent=direct?'課題を開く ↗':'UTOLで確認 ↗';
  const view=$('.view');
  $('.art').classList.add(king?'i-knight':'i-boss');
  $('.hd h1').textContent=king?'騎士王シュレーダ':'機竜スペクトラ';
  $('.hd .m').textContent='HP '+health+' / 1,000';
  $('.hd .bar i').style.width=(health/10)+'%';
  $('.cap').textContent='UTOL　'+t.status;
  if (hit) {
    view.classList.add('hitting');
    view.insertAdjacentHTML('beforeend','<div class="dmg"><small>命中</small><b>−200</b></div>');
  }
  if (t.done) {
    if (finishing) view.dataset.finishing='yes';
    view.insertAdjacentHTML('beforeend','<div class="win"><h2>討伐</h2><span class="gem">◆</span><b></b></div>');
    $('.win b').textContent='UTOLで確認　・　'+t.status;
  } else if (t.status!=='提出不要') {
    ['問題を読む','方針を決める','解き進める','見直す'].forEach((label,index)=>{
      const b=el('button',(done[index]?'✓ ':('0'+(index+1)+'　'))+label);
      b.setAttribute('aria-pressed',String(done[index]));
      b.onclick=()=>send('step',{id:t.id,index});
      $('.moves').append(b);
    });
  }
  $('#guide').textContent=t.done?'提出状況はUTOLの一覧から取得しました。':t.status==='提出不要'?'この課題は提出不要です。':'手順を押して攻撃。もう一度押すと取り消せます。最後の一撃はUTOL側の提出・回答確認で発動します。';
  window.enchant();
}
async function update() {
  state=await chrome.storage.local.get(['last','error','auto','items','progress']);
  $('#auto').checked=state.auto!==false;
  $('#notice').hidden=!state.error;
  $('#notice').textContent=(errors[state.error] || '')+(state.last?' 表示中の内容は前回の記録です。':'');
  $('#time').textContent=state.last?'最終取得 '+new Date(state.last).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'未取得';
  listTasks();
}
function draw() {
  $('#ctl').remove();
  $('#app').innerHTML='<header><div class="logo">UTOL RPG</div><b id="score"></b><button class="soto" aria-haspopup="dialog">♫ <span>視線BGM</span></button><a id="portal" target="_blank" rel="noreferrer">UTOL ↗</a></header>'+
   '<div id="notice" role="alert" hidden></div><div id="desk"><aside id="quests"><div class="taskRow"><h2>討伐依頼</h2><span id="count"></span></div>'+
   '<div class="taskRow"><input type="search" id="query" placeholder="科目・課題を検索" aria-label="科目・課題を検索"><select id="filter" aria-label="絞り込み"><option value="all">すべて</option><option value="open">進行中</option><option value="done">討伐済</option></select></div><div id="entries"></div>'+
   '<div class="sync"><div class="taskRow"><span id="time"></span><button id="refresh">今すぐ同期</button></div><label><input type="checkbox" id="auto"> 自動同期（20分ごと・UTOL閲覧時）</label>'+
   '<details><summary>同期の範囲とデータ管理</summary><p>取得できた一覧だけを表示します。期限は日本時間です。ログインが切れたらUTOLを開いてください。課題の自動提出はしません。端末に保存した課題と進捗はログアウト後も残ります。</p><button id="clear">記録を消去して同期を停止</button></details></div></aside><div id="arena"></div></div>';
  $('#portal').href=taskList;
  $('#filter').onchange=e=>{filter=e.target.value;listTasks()};
  $('#query').oninput=listTasks;
  $('#refresh').onclick=async e=>{
    const b=e.target;
    b.disabled=true;b.textContent='同期中…';
    await send('manual');
    b.disabled=false;b.textContent='今すぐ同期';
  };
  $('#auto').onchange=e=>send('auto',{value:e.target.checked});
  $('#clear').onclick=()=>{if(confirm('この端末の課題と進捗の記録を消去し、自動同期を停止しますか？'))send('clear')};
  async function focusTask() {
    const {focusTask:target}=await chrome.storage.session.get('focusTask');
    if (!target || Date.now()-target.at>30000) return;
    await chrome.storage.session.remove('focusTask');
    if (!target.id) { toast('この課題を特定できませんでした。一覧から選んでください。'); return; }
    selected=target.id;
    filter=$('#filter').value='all';
    $('#query').value='';
    await update();
    $('.entry[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  }
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==='local') update();
    if(area==='session' && changes.focusTask?.newValue) focusTask();
  });
  window.addEventListener('focus',()=>{if(state.auto!==false && !state.error)send('return')});
  update().then(focusTask);
  send('start');
}

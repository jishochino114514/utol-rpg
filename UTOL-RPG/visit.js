// UTOL 画面のフォームやリンクには干渉しない。
(() => {
  const send = msg => {
    if (chrome.runtime.id) chrome.runtime.sendMessage(msg).catch(() => {});
  };
  if (!/^\/lms\/task\/?$/.test(location.pathname)) {
    send({type:'visit'});
    if (location.pathname === '/lms/course/report/submission') {
      const host = document.createElement('div');
      const shadow = host.attachShadow({mode:'closed'});
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = '◆  3D対戦を開く';
      button.style.cssText = 'position:fixed;right:18px;bottom:18px;padding:11px 18px;background:#251e35;color:#ffda98;border:1px solid #d1ac71;border-radius:24px;font:bold 14px system-ui;cursor:pointer;box-shadow:0 5px 18px #16162933;z-index:1000';
      button.addEventListener('click',e => { if(e.isTrusted)send({type:'open'}); });
      shadow.append(button);
      document.body.append(host);
    }
    return;
  }
  let previous = '', timer;
  function inspect() {
    const data = readTasks(document);
    if (!data.items) return;
    const next = JSON.stringify(data.items);
    if (next === previous) return;
    previous = next;
    send({type:'list', items:data.items});
  }
  const observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(inspect,450);
  });
  observer.observe(document.body,{childList:true,subtree:true,characterData:true});
  inspect();
  window.addEventListener('pageshow', e => { if (e.persisted) send({type:'visit'}); });
})();

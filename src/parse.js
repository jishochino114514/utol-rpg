chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id || sender.tab || msg.type !== 'parse') return;
  const template = document.createElement('template');
  template.innerHTML = msg.html;
  const root = template.content;
  if (root.querySelector('input[type=password]') || /ログイン|Login/i.test(root.querySelector('title')?.textContent || '')) {
    reply({error:'login'});
  } else reply(readTasks(root));
});

(() => {
  const tag = document.currentScript;
  const siteId = tag.dataset.siteId;
  if (!/^[a-f0-9]{32}$/i.test(siteId || '')) return;
  const base = new URL('./', tag.src);
  const workPages = new Set([
    'pop-up-atlas', 'cape-meridian', 'abyssal', 'cinderline', 'forma-index',
    'huazhao', 'valley-chapel', 'sunless-belfry', 'tidebound', 'concepts'
  ]);
  function route(url) {
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return '';
    return url.pathname.slice(base.pathname.length).replace(/(?:\/|^)index\.html$/, '').replace(/\/$/, '');
  }
  const page = new URL(location.href);
  if (page.origin !== base.origin || !page.pathname.startsWith(base.pathname)) return;
  const work = route(page);
  if (work && !workPages.has(work)) return;

  const queue = window._hmt = window._hmt || [];
  // Send a canonical path for PV, independent of search parameters and fragments.
  queue.push(['_setAutoPageview', false]);
  queue.push(['_trackPageview', base.pathname + (work ? work + '/' : '')]);
  const collector = document.createElement('script');
  collector.async = true;
  collector.src = 'https://hm.baidu.com/hm.js?' + siteId;
  collector.referrerPolicy = 'origin';
  document.head.append(collector);
  const send = (action, name, seconds) => {
    const command = ['_trackEvent', 'portfolio', action, name];
    if (seconds !== undefined) command.push(seconds);
    window._hmt.push(command);
  };

  const partnerSites = new Map([
    ['https://huazhao-card-parlor.sunnyvale19.chatgpt.site', 'huazhao-online'],
    ['https://tidebound-relic-sea.sunnyvale19.chatgpt.site', 'tidebound-online']
  ]);
  function trackLink(event) {
    if (work === 'huazhao' && event.type === 'click' && event.button === 0 &&
        event.target.closest?.('button[data-ui="create"], button[data-ui="join"]')) {
      send('work_click', 'huazhao-online');
      return;
    }
    const anchor = event.target.closest?.('a[href]');
    if (!anchor || (event.type === 'auxclick' ? event.button !== 1 : event.button !== 0)) return;
    const url = new URL(anchor.href);
    const partner = partnerSites.get(url.origin);
    if (partner) { send('work_click', partner); return; }
    const destination = route(url);
    if (work || !workPages.has(destination)) return;
    let label = destination;
    if (destination === 'concepts' && ['#chapel', '#cards'].includes(url.hash)) {
      label += '-' + url.hash.slice(1);
    }
    send('work_click', label);
  }
  document.addEventListener('click', trackLink, true);
  document.addEventListener('auxclick', trackLink, true);
  if (!work) return;

  // A long-running page periodically reports a delta so closing a tab does not
  // lose the entire visit. Summing the values yields foreground seconds.
  function beginDwell() {
    send('work_open', work);
    let started = null;
    let remainder = 0;
    let timer;
    function flush(continueCounting) {
      clearTimeout(timer);
      if (started !== null) {
        const now = performance.now();
        remainder += now - started;
        const seconds = Math.floor(remainder / 1000);
        if (seconds > 0) {
          send('foreground_seconds', work, seconds);
          remainder -= seconds * 1000;
        }
      }
      started = continueCounting ? performance.now() : null;
      if (continueCounting) timer = setTimeout(sync, 60000);
    }
    function sync() { flush(document.visibilityState === 'visible' && document.hasFocus()); }
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('focus', sync);
    window.addEventListener('blur', () => flush(false));
    window.addEventListener('pagehide', () => flush(false));
    window.addEventListener('pageshow', sync);
    sync();
  }

  const godot = work === 'valley-chapel' || work === 'sunless-belfry';
  const isReady = godot
    ? () => !document.querySelector('#status') && !!document.querySelector('#canvas')
    : work === 'pop-up-atlas'
      ? () => !!document.querySelector('#loading.ready')
      : () => true;
  if (isReady()) {
    beginDwell();
  } else {
    // Reuse the loading UI's existing completion signal.
    const observer = new MutationObserver(() => {
      if (!isReady()) return;
      observer.disconnect();
      beginDwell();
    });
    const loading = document.querySelector(godot ? '#status' : '#loading');
    if (loading) observer.observe(godot ? loading.parentElement : loading, godot
      ? {childList:true}
      : {attributes:true, attributeFilter:['class']});
  }
})();

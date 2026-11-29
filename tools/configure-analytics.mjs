import { readFile, writeFile } from 'node:fs/promises';

const siteId = process.env.BAIDU_TONGJI_SITE_ID?.trim();
if (!siteId) {
  console.log('Baidu Tongji is disabled. No tracking script was added.');
} else {
  if (!/^[a-f0-9]{32}$/i.test(siteId)) {
    throw new Error('BAIDU_TONGJI_SITE_ID must be the 32 hexadecimal characters after hm.js?.');
  }
  const site = new URL('../site/', import.meta.url);
  const pages = ['', 'pop-up-atlas', 'cape-meridian', 'abyssal', 'cinderline', 'forma-index',
    'huazhao', 'valley-chapel', 'sunless-belfry', 'tidebound', 'concepts'];
  // Keep the public collector URL in the generated HTML for Baidu's code checker.
  const loader = `<script data-baidu-tongji>
var _hmt = window._hmt || [];
_hmt.push(['_setAutoPageview', false]);
(function () {
  var hm = document.createElement('script');
  hm.async = true;
  hm.src = 'https://hm.baidu.com/hm.js?${siteId}';
  document.head.append(hm);
})();
</script>`;
  for (const page of pages) {
    const path = new URL(page ? page + '/index.html' : 'index.html', site);
    const html = await readFile(path, 'utf8');
    const withoutTag = html
      .replace(/^<script data-baidu-tongji>[\s\S]*?<\/script>\r?\n/gm, '')
      .replace(/^<script src="(?:\.\/|\.\.\/)analytics\.js" data-site-id="[a-f0-9]+" defer><\/script>\r?\n/gmi, '');
    if (!withoutTag.includes('<head>') || !withoutTag.includes('</head>')) {
      throw Error('Missing HTML head: ' + path.pathname);
    }
    const prefix = page ? '../' : './';
    const tag = '<script src="' + prefix + 'analytics.js" data-site-id="' + siteId + '" defer></script>';
    await writeFile(path, withoutTag.replace('<head>', '<head>\n' + loader).replace('</head>', tag + '\n</head>'));
  }
}

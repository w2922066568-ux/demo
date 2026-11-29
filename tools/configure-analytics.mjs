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
  // Use the vendor's install snippet so its HTML checks can recognize it.
  const loader = `<!-- baidu-tongji:start -->
<script>
var _hmt = _hmt || [];
(function() {
  var hm = document.createElement("script");
  hm.src = "https://hm.baidu.com/hm.js?${siteId}";
  var s = document.getElementsByTagName("script")[0];
  s.parentNode.insertBefore(hm, s);
})();
</script>
<!-- baidu-tongji:end -->`;
  for (const page of pages) {
    const path = new URL(page ? page + '/index.html' : 'index.html', site);
    const html = await readFile(path, 'utf8');
    const withoutTag = html
      .replace(/^<!-- baidu-tongji:start -->[\s\S]*?<!-- baidu-tongji:end -->\r?\n/gm, '')
      .replace(/^<script src="(?:\.\/|\.\.\/)analytics\.js(?:\?v=\d+)?" data-site-id="[a-f0-9]+" defer><\/script>\r?\n/gmi, '');
    if (!withoutTag.includes('</head>')) {
      throw Error('Missing HTML head: ' + path.pathname);
    }
    const prefix = page ? '../' : './';
    const tag = '<script src="' + prefix + 'analytics.js?v=2" data-site-id="' + siteId + '" defer></script>';
    await writeFile(path, withoutTag.replace('</head>', loader + '\n' + tag + '\n</head>'));
  }
}

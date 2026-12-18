#!/usr/bin/env node
/* يبني الصفحة من ملفات المحتوى (content/*.json) — من غير أي مكتبات */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'dist');

/* الجذر اللي الصفحة هتتنشر عليه، والعنوان النهائي بتاعها */
const BASE = (process.env.BASE || '/serag-portfolio/').replace(/\/?$/, '/');
const SITE_URL = (process.env.SITE_URL || 'https://seragsayed.github.io/serag-portfolio').replace(/\/$/, '');

/* كل الروابط المطلقة تتحول للجذر الجديد، والروابط القديمة تتحدث للعنوان النهائي */
function rebase(s) {
  s = s.replace(/https:\/\/serag-sayed\.netlify\.app/g, SITE_URL);
  s = s.replace(/https:\/\/serag-sayed\.surge\.sh/g, SITE_URL);
  if (BASE !== '/') {
    /* srcset ممكن فيه أكتر من لينك مفصولين بفاصلة: بنشيلهم مؤقتًا، نظبط باقي اللينكات،
       وبعدين نرجّعهم وكل لينك فيهم يتظبط لوحده */
    var lists = [];
    s = s.replace(/((?:data-)?srcset=")([^"]*)"/g, function (m, pre, list) {
      lists.push(list);
      return pre + '\u0000' + (lists.length - 1) + '\u0000"';
    });
    s = s.replace(/(=")\/(?!\/)/g, '$1' + BASE);
    s = s.replace(/url\(\s*\//g, 'url(' + BASE);
    s = s.replace(/((?:data-)?srcset=")\u0000(\d+)\u0000"/g, function (m, pre, i) {
      var out = lists[+i].split(',').map(function (item) {
        item = item.trim();
        return (item.charAt(0) === '/' && item.indexOf('//') !== 0) ? BASE + item.slice(1) : item;
      }).join(', ');
      return pre + out + '"';
    });
  }
  return s;
}

function readJSON(p) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'content', p), 'utf8'));
}
function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function pub(v) {
  if (!v) return '';
  v = String(v).trim();
  if (v.startsWith('assets/img/uploads/')) return '/img/uploads/' + v.slice('assets/img/uploads/'.length);
  if (v.startsWith('assets/img/')) return '/img/' + v.slice('assets/img/'.length);
  return v;
}
function localImg(p) {
  if (!p) return '';
  p = String(p);
  if (p.startsWith('/img/')) return path.join(ROOT, 'assets', 'img', p.slice('/img/'.length));
  return '';
}
/* نص عادي من اللوحة → HTML آمن، والأرقام والمدىات بتتحط في span dir=ltr
   عشان العربي ما يقلبش الأرقام (زي 45/40 أو 250 لـ420) */
/* مسافة في اسم الصورة تتكود عشان اللينك ما يتكسرش */
function u(p) {
  return esc(p).replace(/ /g, '%20');
}
function ltrDigits(s) {
  return esc(s).replace(/([0-9]+(?:[\/.,:][0-9]+)*)/g, '<span dir="ltr">$1</span>');
}
function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dest, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

/* صور الهيرو بتتسمى ببصمة محتواها: لو الصورة اتغيرت اللينك بيتغير،
   فالنسخة القديمة ما ينفعش تتخدم من كاش قديم، واللينك القديم مش موجود أصلاً */
function hashHeroImages(html) {
  const files = {};
  const out = html.replace(/\/img\/(wide-[a-z0-9-]+)\.(jpe?g|webp)/g, function (m, name, ext) {
    const src = path.join(ROOT, 'assets', 'img', name + '.' + ext);
    if (!fs.existsSync(src)) return m;
    const h = crypto.createHash('md5').update(fs.readFileSync(src)).digest('hex').slice(0, 8);
    const hashed = name + '-' + h + '.' + ext;
    files[hashed] = src;
    return '/img/' + hashed;
  });
  return { html: out, files: files };
}

const site = readJSON('site.json');
const services = readJSON('services.json');
const prices = readJSON('prices.json');
const pay = readJSON('pay.json');
const work = readJSON('work.json');

let html = fs.readFileSync(path.join(ROOT, 'templates', 'index.html'), 'utf8');

/* ---------- النصوص ---------- */
const textMap = {
  brand: site.brand,
  avail: site.avail,
  hero_eyebrow: site.eyebrow,
  hero_title_1: site.heroTitle,
  hero_title_em: site.heroEm,
  hero_lead: site.heroLead,
  cta_hero: site.ctaHero,
  cta_ghost: site.ctaGhost,
  best_title: site.bestTitle,
  best_lead: site.bestLead,
  clients_title: site.clientsTitle,
  services_title: services.title,
  prices_title: prices.title,
  prices_lead: prices.lead,
  prices_eg_tab: prices.egTab,
  prices_kw_tab: prices.kwTab,
  prices_mod_tab: prices.modTab,
  prices_dep: prices.deposit,
  prices_note: prices.note,
  pay_title: pay.title,
  pay_lead: pay.lead,
  pay_instapay_btn: pay.cards[0] ? pay.cards[0].button : '',
  invoices_title: pay.invoiceTitle,
  invoices_sub: pay.invoiceSub,
  contact_title: site.contactTitle,
  contact_text: site.contactText,
  footer: site.footer,
  cta_bottom: site.barCta,
  cta_prices: site.ctaPrices,
  cta_prices_note: site.ctaPricesNote,
  cta_contact: site.ctaContact,
  about_title: site.aboutTitle,
  about_p1: site.aboutP1,
  about_p2: site.aboutP2,
  about_p3: site.aboutP3,
  quote_text: site.quoteText,
  quote_who: site.quoteWho,
};
for (const [key, val] of Object.entries(textMap)) {
  if (val === undefined || val === null || String(val).trim() === '') continue;
  const re = new RegExp('(<([a-zA-Z0-9]+)[^>]*data-c="' + key + '"[^>]*>)([\\s\\S]*?)(</\\2>)', 'g');
  html = html.replace(re, (m, open, tag, inner, close) => open + esc(val) + close);
}

/* ---------- لينك الواتساب ---------- */
if (site.waLink && String(site.waLink).trim()) {
  const wa = String(site.waLink).trim();
  html = html.replace(/(<a class="cta" href=")[^"]*(")/g, (m, a, b) => a + esc(wa) + b);
  html = html.replace(/(<div class="bar">\s*<a href=")[^"]*(")/, (m, a, b) => a + esc(wa) + b);
}

/* ---------- الخدمات ---------- */
function servicesHTML(list) {
  return list.map(s =>
    '<li><h3>' + esc(s.name) + '</h3>' + (s.desc ? '<p>' + esc(s.desc) + '</p>' : '') + '</li>'
  ).join('\n      ');
}
html = html.replace(/(<ul class="svc" data-list="services">)[\s\S]*?(<\/ul>)/,
  (m, a, b) => a + '\n      ' + servicesHTML(services.items || []) + '\n      ' + b);

/* ---------- الأسعار ---------- */
function priceCats(list) {
  return (list || []).map(cat => {
    const rows = (cat.rows || []).map(r =>
      '<div class="row"><span class="k">' + esc(r.label) + '</span><span class="v"><span dir="ltr">' + esc(r.value) + '</span></span></div>'
    ).join('\n          ');
    return '<li>\n          <h3>' + esc(cat.name) + '</h3>\n' +
      (cat.inc ? '          <p class="inc">' + esc(cat.inc) + '</p>\n' : '') +
      '          <div class="pr">\n          ' + rows + '\n          </div>\n' +
      (cat.when ? '          <p class="when">' + esc(cat.when) + '</p>\n' : '') +
      '        </li>';
  }).join('\n        ');
}
html = html.replace(/(<ul class="svc" data-prices="مصري">)[\s\S]*?(<\/ul>)/,
  (m, a, b) => a + '\n        ' + priceCats(prices.eg) + '\n      ' + b);
html = html.replace(/(<ul class="svc" data-prices="خليجي">)[\s\S]*?(<\/ul>)/,
  (m, a, b) => a + '\n        ' + priceCats(prices.kw) + '\n      ' + b);

/* ---------- جدول السعر بعملتين: صف واحد لكل بند، جنيه و د.ك جنب بعض ---------- */
function stripCur(v) {
  return String(v == null ? '' : v).replace(/\s*(جنيه|ج\.م|دينار|د\.ك)\s*$/, '').trim();
}
function priceTable(eg, kw) {
  const kws = (kw || []).map(r => ({ label: String(r.label || '').trim(), value: stripCur(r.value), used: false }));
  const rows = (eg || []).map(r => {
    const label = String(r.label || '').trim();
    const hit = kws.find(k => !k.used && k.label === label);
    if (hit) hit.used = true;
    return { label: label, eg: stripCur(r.value), kw: hit ? hit.value : '' };
  });
  /* لو الإنجليزي/العربي اتكتبوا بصيغة مختلفة، نطابق بالترتيب لو الصف لسه فاضي */
  (eg || []).forEach((r, i) => {
    if (!rows[i].kw && kws[i] && !kws[i].used) { kws[i].used = true; rows[i].kw = kws[i].value; }
  });
  return rows;
}
function priceTableHTML(egCats, kwCats) {
  return (egCats || []).map(cat => {
    const kwCat = (kwCats || []).find(c => String(c.name || '').trim() === String(cat.name || '').trim()) || {};
    const rows = priceTable(cat.rows, kwCat.rows);
    const body = rows.map(r =>
      '<div class="row"><span class="k">' + esc(r.label) + '</span>' +
      '<span class="v" dir="ltr">' + (r.eg ? esc(r.eg) : '—') + '</span>' +
      '<span class="v" dir="ltr">' + (r.kw ? esc(r.kw) : '—') + '</span></div>'
    ).join('\n          ');
    return '<li>\n          <h3>' + esc(cat.name) + '</h3>\n' +
      (cat.inc ? '          <p class="inc">' + esc(cat.inc) + '</p>\n' : '') +
      '          <div class="pr p2">\n          ' +
      '<div class="row hd"><span class="k">البند</span><span class="v">جنيه</span><span class="v">د.ك</span></div>\n          ' +
      body + '\n          </div>\n' +
      (cat.when ? '          <p class="when">' + esc(cat.when) + '</p>\n' : '') +
      '        </li>';
  }).join('\n        ');
}
html = html.replace(/(<ul class="svc" data-prices="both">)[\s\S]*?(<\/ul>)/,
  (m, a, b) => a + '\n        ' + priceTableHTML(prices.eg, prices.kw) + '\n      ' + b);
html = html.replace(/(<ul class="fac-list" data-modifiers="1">)[\s\S]*?(<\/ul>)/,
  (m, a, b) => a + '\n          ' + (prices.modItems || []).map(t => '<li>' + esc(typeof t === 'string' ? t : (t.text || '')) + '</li>').join('\n          ') + '\n        ' + b);

/* ---------- الدفع ---------- */
(function(){
  const parts = html.split('<div class="paycard" data-pay="');
  for (let i = 1; i < parts.length; i++) {
    const card = (pay.cards || [])[i - 1];
    if (!card) continue;
    let seg = parts[i];
    seg = seg.replace(/(<span class="payname">)[\s\S]*?(<\/span>)/, (m, a, b) => a + esc(card.name) + b);
    seg = seg.replace(/(<div class="paynum"><b>)[\s\S]*?(<\/b>)/, (m, a, b) => a + esc(card.value) + b);
    seg = seg.replace(/data-copy="[^"]*"/, 'data-copy="' + esc(card.value) + '"');
    if (card.link) seg = seg.replace(/(<a class="paybtn" href=")[^"]*(")/, (m, a, b) => a + esc(card.link) + b);
    if (card.button) seg = seg.replace(/(<span data-c="pay_instapay_btn">)[\s\S]*?(<\/span>)/, (m, a, b) => a + esc(card.button) + b);
    if (card.note) {
      if (/<p class="payhint">/.test(seg)) seg = seg.replace(/(<p class="payhint">)[\s\S]*?(<\/p>)/, (m, a, b) => a + esc(card.note) + b);
      else seg = seg.replace(/(<\/div>\s*)(?=<\/div>)/, '<p class="payhint">' + esc(card.note) + '</p>$1');
    } else {
      seg = seg.replace(/<p class="payhint">[\s\S]*?<\/p>\s*/, '');
    }
    parts[i] = seg;
  }
  html = parts.join('<div class="paycard" data-pay="');
})();

/* ---------- معرض الشغل ---------- */
let figCount = 0;
function figure(it) {
  const thumbSrc = it.thumb || it.full || '';
  if (!thumbSrc) return '';
  const thumbFile = localImg(thumbSrc);
  /* لو الصورة اتشالت من اللوحة، الكارت بيتشال بدل ما تبقى صورة مكسورة */
  if (thumbFile && !fs.existsSync(thumbFile)) return '';
  const fullSrc = (it.full && fs.existsSync(localImg(it.full))) ? it.full : thumbSrc;
  const webpFile = thumbFile ? thumbFile.replace(/\.jpe?g$/i, '.webp') : '';
  const hasWebp = webpFile && fs.existsSync(webpFile);
  const thumb = pub(thumbSrc);
  const full = pub(fullSrc);
  const webp = hasWebp ? pub(thumbSrc).replace(/\.jpe?g$/i, '.webp') : '';
  const eager = figCount < 2;
  figCount++;
  const loading = eager ? 'eager' : 'lazy';
  const prio = eager ? 'high' : 'auto';
  const source = hasWebp ? '<source type="image/webp" srcset="' + u(webp) + '">' : '';
  let out = '<figure>\n        <button class="shot" type="button" data-full="' + u(full) + '" aria-label="' + esc(it.alt || '') + '">'
    + '<picture>' + source + '<img src="' + u(thumb) + '" alt="" width="760" height="950" loading="' + loading + '" decoding="async" fetchpriority="' + prio + '"></picture>'
    + '</button>\n        <figcaption><span class="what">' + esc(it.what) + '</span></figcaption>';
  if (it.link) {
    out += '\n        <a class="sitelink" href="' + esc(it.link) + '" target="_blank" rel="noopener">' + esc(it.linkText || 'شوف البوست ↗') + '</a>';
  }
  return out + '\n      </figure>';
}
function figures(items) {
  return (items || []).map(figure).join('\n      ');
}
html = html.replace(/(<div class="work" data-work="best">)[\s\S]*?(<\/div>)/,
  (m, a, b) => a + '\n      ' + figures(work.best && work.best.items) + '\n        ' + b);

(work.clients || []).forEach((c, idx) => {
  const n = idx + 1;
  html = html.replace(new RegExp('(<span class="acc-t" data-client-title="' + n + '">)[\\s\\S]*?(</span>)'),
    (m, a, b) => a + esc(c.title) + b);
  if (c.sub) {
    html = html.replace(new RegExp('(<p class="csub" data-csub="' + n + '">)[\\s\\S]*?(</p>)'),
      (m, a, b) => a + esc(c.sub) + b);
  }
  if (c.need) {
    html = html.replace(new RegExp('(<span data-need="' + n + '">)[\\s\\S]*?(</span>)'),
      (m, a, b) => a + ltrDigits(c.need) + b);
  }
  if (c.did) {
    html = html.replace(new RegExp('(<span data-did="' + n + '">)[\\s\\S]*?(</span>)'),
      (m, a, b) => a + ltrDigits(c.did) + b);
  }
  (c.blocks || []).forEach((blk, bi) => {
    const k = bi + 1;
    html = html.replace(new RegExp('(<div class="work" data-block="' + n + '-' + k + '">)[\\s\\S]*?(</div>)'),
      (m, a, b) => a + '\n      ' + figures(blk.items) + '\n        ' + b);
    const headRe = new RegExp('<h3 class="work-sub" data-block-head="' + n + '-' + k + '">[\\s\\S]*?</h3>');
    if (blk.heading) {
      html = html.replace(headRe, '<h3 class="work-sub" data-block-head="' + n + '-' + k + '">' + esc(blk.heading) + '</h3>');
    } else {
      html = html.replace(new RegExp('\\s*' + headRe.source), '');
    }
  });
});

/* ---------- الإخراج ---------- */
const invoiceHtml = rebase(fs.readFileSync(path.join(ROOT, 'assets', 'invoice.html'), 'utf8'));
const hero = hashHeroImages(html);
html = rebase(hero.html);

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');
copyDir(path.join(ROOT, 'assets', 'img'), path.join(OUT, 'img'));
/* الصور الخام بتاعت الهيرو ما تتنشرش، بس النسخ المسمّاة بالبصمة */
for (const f of fs.readdirSync(path.join(OUT, 'img'))) {
  if (f.indexOf('wide-') === 0) fs.unlinkSync(path.join(OUT, 'img', f));
}
for (const name of Object.keys(hero.files)) {
  fs.copyFileSync(hero.files[name], path.join(OUT, 'img', name));
}
copyDir(path.join(ROOT, 'assets', 'fonts'), path.join(OUT, 'fonts'));
for (const f of ['favicon.svg', 'og.png', 'qr-instapay.png']) {
  fs.copyFileSync(path.join(ROOT, 'assets', f), path.join(OUT, f));
}
fs.writeFileSync(path.join(OUT, 'invoice.html'), invoiceHtml, 'utf8');
fs.mkdirSync(path.join(OUT, 'invoice'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'invoice', 'index.html'), invoiceHtml, 'utf8');
fs.writeFileSync(path.join(OUT, '.nojekyll'), '', 'utf8');

fs.writeFileSync(path.join(OUT, 'robots.txt'),
  'User-agent: *\nAllow: /\n\nSitemap: ' + SITE_URL + '/sitemap.xml\n', 'utf8');
fs.writeFileSync(path.join(OUT, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  '  <url>\n    <loc>' + SITE_URL + '/</loc>\n    <lastmod>' + new Date().toISOString().slice(0, 10) + '</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>1.0</priority>\n  </url>\n' +
  '  <url>\n    <loc>' + SITE_URL + '/invoice.html</loc>\n    <lastmod>' + new Date().toISOString().slice(0, 10) + '</lastmod>\n    <changefreq>yearly</changefreq>\n    <priority>0.3</priority>\n  </url>\n' +
  '</urlset>\n', 'utf8');

fs.mkdirSync(path.join(OUT, 'admin'), { recursive: true });
copyDir(path.join(ROOT, 'admin'), path.join(OUT, 'admin'));
fs.writeFileSync(path.join(OUT, 'admin', 'index.html'),
  rebase(fs.readFileSync(path.join(ROOT, 'admin', 'index.html'), 'utf8')), 'utf8');

console.log('base', BASE, '| site', SITE_URL);
console.log('built dist/index.html', (html.length / 1024).toFixed(1) + ' KB',
  '| figures:', (html.match(/<figure>/g) || []).length,
  '| price rows:', (html.match(/class="row"/g) || []).length);

#!/usr/bin/env node
/* يبني الصفحة من ملفات المحتوى (content/*.json) — من غير أي مكتبات */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'dist');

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
function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dest, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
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
};
for (const [key, val] of Object.entries(textMap)) {
  if (val === undefined || val === null || String(val).trim() === '') continue;
  const re = new RegExp('(<([a-zA-Z0-9]+)[^>]*data-c="' + key + '"[^>]*>)([\\s\\S]*?)(</\\2>)', 'g');
  html = html.replace(re, (m, open, tag, inner, close) => open + esc(val) + close);
}

/* ---------- لينك الواتساب ---------- */
if (site.waLink && String(site.waLink).trim()) {
  const wa = String(site.waLink).trim();
  html = html.replace(/(<a class="cta" href=")[^"]*(")/, (m, a, b) => a + esc(wa) + b);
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
html = html.replace(/(<ul class="fac-list" data-modifiers="1">)[\s\S]*?(<\/ul>)/,
  (m, a, b) => a + '\n          ' + (prices.modItems || []).map(t => '<li>' + esc(typeof t === 'string' ? t : (t.text || '')) + '</li>').join('\n          ') + '\n        ' + b);

/* ---------- الدفع ---------- */
for (let i = 0; i < (pay.cards || []).length; i++) {
  const card = pay.cards[i];
  const n = i + 1;
  const re = new RegExp('(<div class="paycard" data-pay="' + n + '">[\\s\\S]*?)(</div>\\s*</div>\\s*(?=<a class="invt"|<p class="note"|</section>))');
  html = html.replace(re, (m, body, tail) => {
    let b = body;
    b = b.replace(/(<span class="payname">)[\s\S]*?(<\/span>)/, (x, o, c) => o + esc(card.name) + c);
    b = b.replace(/(<div class="paynum"><b>)[\s\S]*?(<\/b>)/, (x, o, c) => o + esc(card.value) + c);
    b = b.replace(/data-copy="[^"]*"/, 'data-copy="' + esc(card.value) + '"');
    if (card.button) {
      b = b.replace(/(<span data-c="pay_instapay_btn">)[\s\S]*?(<\/span>)/, (x, o, c) => o + esc(card.button) + c);
    }
    if (card.link) {
      b = b.replace(/(<a class="paybtn" href=")[^"]*(")/, (x, o, c) => o + esc(card.link) + c);
    }
    // الهامش تحت الرقم
    if (card.note) {
      if (/<p class="payhint">/.test(b)) {
        b = b.replace(/(<p class="payhint">)[\s\S]*?(<\/p>)/, (x, o, c) => o + esc(card.note) + c);
      } else {
        b = b.replace(/(<\/div>\s*)$/, '<p class="payhint">' + esc(card.note) + '</p>\n        $1');
      }
    } else {
      b = b.replace(/<p class="payhint">[\s\S]*?<\/p>\s*/, '');
    }
    return b + tail;
  });
}

/* ---------- معرض الشغل ---------- */
function figure(it) {
  const thumb = pub(it.thumb || it.full || '');
  const full = pub(it.full || it.thumb || '');
  let out = '<figure>\n        <button class="shot" type="button" data-full="' + esc(full) + '" aria-label="' + esc(it.alt || '') + '" style="background-image:url(' + esc(thumb) + ')"></button>\n        <figcaption><span class="what">' + esc(it.what) + '</span><span class="who">' + esc(it.who) + '</span></figcaption>';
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
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');
copyDir(path.join(ROOT, 'assets', 'img'), path.join(OUT, 'img'));
copyDir(path.join(ROOT, 'assets', 'fonts'), path.join(OUT, 'fonts'));
for (const f of ['favicon.svg', 'og.png', 'invoice.html']) {
  fs.copyFileSync(path.join(ROOT, 'assets', f), path.join(OUT, f));
}
fs.mkdirSync(path.join(OUT, 'admin'), { recursive: true });
copyDir(path.join(ROOT, 'admin'), path.join(OUT, 'admin'));

console.log('built dist/index.html', (html.length / 1024).toFixed(1) + ' KB',
  '| figures:', (html.match(/<figure>/g) || []).length,
  '| price rows:', (html.match(/class="row"/g) || []).length);

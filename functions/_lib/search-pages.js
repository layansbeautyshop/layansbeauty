import { applyNewYearSale, saleCacheSeconds } from '../../new-year-sale.mjs';
import { resolveCategory } from '../../category-rules.mjs';
const origin = 'https://layansbeauty.pages.dev';
const store = "Layan's Beauty Shop";
const categories = {
  all: ['مكياج أصلي', 'Original Makeup'],
  face: ['مكياج وعناية للوجه', 'Face Makeup and Skincare'],
  lips: ['مكياج الشفاه', 'Lip Makeup'],
  eyes: ['مكياج العيون', 'Eye Makeup'],
  foundation: ['الأساس والكونسيلر', 'Foundation & Concealer'],
  setting: ['مثبتات المكياج', 'Makeup Setting Products'],
  packages: ['مجموعات المكياج', 'Makeup Sets'],
  gifts: ['هدايا الجمال', 'Beauty Gifts'],
  nails: ['منتجات الأظافر', 'Nail Products'],
  accessories: ['إكسسوارات المكياج', 'Makeup Accessories'],
  skincare: ['العناية بالبشرة', 'Skincare'],
  body: ['العناية بالجسم', 'Body Care'],
  fragrance: ['العطور ومعطرات الجسم', 'Perfume & Fragrance'],
  other: ['منتجات أخرى', 'More Products'],
  sale: ['عروض المكياج', 'Makeup Offers']
};
const escape = value => String(value ?? '').replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const productPath = id => '/shop/product/' + encodeURIComponent(id);
const categoryPath = key => '/shop/' + key;
const validId = /^[\w-]{1,100}$/;
const delivery = 'توصيل للضفة الغربية والقدس والداخل، ودفع عند الاستلام.';
const deliveryEn = 'Delivery across the West Bank, Jerusalem and the Interior. Cash on delivery.';

function categoryKey(category) {
  const value = String(category ?? '').trim().toLowerCase();
  if (Object.hasOwn(categories, value)) return value;
  const aliases = {
    face: /وجه|face/, lips: /شف|lip/, eyes: /عين|عيون|eye/,
    foundation: /أساس|اساس|foundat|base/, setting: /مثبت|setting/,
    gifts: /هدية|gift/, packages: /بكج|set/,
    nails: /أظافر|اظافر|ظافر|nail/, accessories: /اكسسوارات|اكسسوار/,
    sale: /مخفض|تخفيض/
  };
  return Object.keys(aliases).find(key => aliases[key].test(value)) || 'other';
}

function photo(product) {
  return (product.images || []).find(image => typeof image === 'string' &&
    (/^\/api\/photo\/[a-f0-9]{24}$/.test(image) || /^https:\/\//i.test(image)));
}

function page(title, description, pathname, content, status = 200) {
  return new Response(`<!doctype html>
<html lang="ar" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
${status === 200 ? '<link rel="canonical" href="' + origin + pathname + '">' : '<meta name="robots" content="noindex">'}
<style>
*{box-sizing:border-box}body{margin:0;background:#fff7fa;color:#1f1418;font:1rem/1.7 system-ui,sans-serif}
a{color:#7b1040}header{background:#3a0a20;padding:1rem 5vw}header a{color:white;font-weight:700}
main{max-width:1120px;margin:auto;padding:2rem 5vw}h1{line-height:1.25}img{max-width:100%;object-fit:contain}
nav{display:flex;flex-wrap:wrap;gap:.6rem 1.25rem;margin:1rem 0}
.grid{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:1rem}
.grid li,.detail{background:white;border:1px solid #efe3e8;border-radius:14px;padding:1rem}
.grid img{width:100%;height:140px}.grid a{display:block}.detail img{display:block;max-height:340px}
.buy{display:inline-block;background:#7b1040;color:white;padding:.65rem 1.2rem;border-radius:2rem}
</style></head><body><header><a href="/">متجر ليان · <bdi>${escape(store)}</bdi></a></header>
<main>${content}</main></body></html>`, {
    status, headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': status === 200 ? `public, max-age=${saleCacheSeconds(Date.now(), 60)}` : 'no-store'
    }
  });
}

function card(product) {
  const name = escape(product.name || product.nameEn);
  const image = photo(product);
  return `<li><a href="${productPath(product.id)}">
${image ? '<img src="' + escape(image) + '" alt="" loading="lazy" width="160" height="140">' : ''}
${name}</a><bdi lang="en">${escape(product.nameEn)}</bdi>
${product.price == null ? '' : '<div><bdi>₪' + escape(product.price) + '</bdi></div>'}</li>`;
}

export async function renderSearchPage(request, loadCatalogue) {
  const pathname = new URL(request.url).pathname.replace(/\/$/, '');
  const productId = /^\/shop\/product\/([\w-]{1,100})$/.exec(pathname)?.[1];
  const category = /^\/shop\/([a-z]+)$/.exec(pathname)?.[1];
  const missing = () => page('الصفحة غير موجودة', '', pathname,
    '<h1>الصفحة غير موجودة</h1><a href="/shop/all">تصفحي كل المنتجات</a>', 404);
  if (!productId && !Object.hasOwn(categories, category) && pathname !== '/sitemap.xml') return missing();

  let products;
  try {
    products = (await loadCatalogue()).filter(product => validId.test(product.id)).map(product => applyNewYearSale({ ...product, category: resolveCategory(product) }));
  } catch {
    return page('المتجر غير متاح مؤقتاً', '', pathname,
      '<h1>تعذّر تحميل المنتجات. يرجى المحاولة لاحقاً.</h1>', 503);
  }

  if (pathname === '/sitemap.xml') {
    const paths = ['/', ...Object.keys(categories).map(categoryPath), ...products.map(p => productPath(p.id))];
    const urls = paths.map(path => '<url><loc>' + escape(origin + path) + '</loc></url>');
    return new Response('<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>', {
      headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': `public, max-age=${saleCacheSeconds(Date.now(), 60)}` }
    });
  }

  if (productId) {
    const product = products.find(item => item.id === productId);
    if (!product) return missing();
    const name = product.name || product.nameEn;
    const englishName = product.nameEn !== name ? product.nameEn : '';
    const title = [name, englishName, 'Palestine', store].filter(Boolean).join(' | ');
    const image = photo(product);
    const key = categoryKey(product.category);
    return page(title, [product.description, delivery].filter(Boolean).join(' '), pathname, `
<nav><a href="/shop/all">كل المنتجات</a>${key === 'other' ? '' : '<a href="' + categoryPath(key) + '">' + categories[key][0] + '</a>'}</nav>
<article class="detail"><h1>${escape(name)}</h1>
${englishName ? '<p lang="en" dir="ltr">' + escape(englishName) + '</p>' : ''}
${image ? '<img src="' + escape(image) + '" alt="' + escape(name) + '">' : ''}
${product.price == null ? '' : '<p><strong><bdi>₪' + escape(product.price) + '</bdi></strong></p>'}
${product.description ? '<p>' + escape(product.description) + '</p>' : ''}
<p>${delivery}</p><p lang="en" dir="ltr">${deliveryEn}</p>
<a class="buy" href="/#product=${key}:${encodeURIComponent(productId)}">عرض المنتج والخيارات</a></article>`);
  }

  const [arabic, english] = categories[category];
  const title = arabic + ' في فلسطين | ' + english + ' in Palestine | ' + store;
  const listing = products.filter(product => category === 'all' ||
    categoryKey(product.category) === category || (category === 'sale' && product.on_sale));
  const links = Object.entries(categories).map(([key, [label]]) =>
    '<a href="' + categoryPath(key) + '">' + label + '</a>').join('');
  return page(title, arabic + ' من متجر ليان. ' + delivery, pathname, `
<h1>${arabic} في فلسطين</h1>
<p lang="en" dir="ltr">${english} in Palestine. ${deliveryEn}</p>
<p>${delivery}</p><nav aria-label="أقسام المتجر">${links}</nav>
${listing.length ? '<ul class="grid">' + listing.map(card).join('') : '<p>لا توجد منتجات في هذا القسم حالياً.</p>'}`);
}

const products = require('../src/data/products.json');

const SITE_ORIGIN = 'https://catalogo-luna-viva.vercel.app';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildAbsoluteImgUrl(rawImg) {
  const path = String(rawImg || '').trim();
  if (!path) return `${SITE_ORIGIN}/img/Logo%20luna%20sin%20fondo.png`;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_ORIGIN}${encodeURI(clean)}`;
}

module.exports = function handler(req, res) {
  const rawId = Array.isArray(req.query?.id) ? req.query.id[0] : (req.query?.id || '');
  const id = String(rawId).trim();

  const product = products.find(p => p && (p.id === id || p.sku === id));

  if (!product) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.status(200).send(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Luna Viva Beauty · Catálogo</title>
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Luna Viva Beauty" />
  <meta property="og:title" content="Luna Viva Beauty · Maquillaje y Skincare" />
  <meta property="og:description" content="Descubre maquillaje, skincare, productos capilares y accesorios de belleza en Luna Viva Beauty." />
  <meta property="og:image" content="${SITE_ORIGIN}/img/Logo%20luna%20sin%20fondo.png" />
  <meta property="og:url" content="${SITE_ORIGIN}/" />
</head>
<body>Luna Viva Beauty</body>
</html>`);
  }

  const priceNum = Number(product.price) || 0;
  const priceText = priceNum > 0 ? `$${priceNum.toLocaleString('es-CO')}` : '';
  const brand = product.brand ? String(product.brand).trim() : 'Luna Viva';
  const titleParts = [product.name, brand];
  if (priceText) titleParts.push(priceText);
  const ogTitle = `${titleParts.join(' · ')} | Luna Viva`;

  const cleanDesc = String(product.description || '')
    .replace(/\s+/g, ' ')
    .trim();
  const baseDesc = cleanDesc
    ? (cleanDesc.length > 200 ? `${cleanDesc.slice(0, 197).trim()}...` : cleanDesc)
    : `${product.name} de ${brand}. Producto original disponible en Luna Viva Beauty.`;
  const ogDescription = `${baseDesc} (SKU: ${product.sku || product.id})`;

  const rawImg = product.toneImage
    || product.mainImage
    || (Array.isArray(product.images) ? product.images[0] : '')
    || '/img/Logo luna sin fondo.png';

  const needsJpegConversion = /\.(avif|webp)(\?.*)?$/i.test(rawImg);

  let ogImageUrl;
  let ogImageType = '';
  if (!needsJpegConversion) {
    ogImageUrl = buildAbsoluteImgUrl(rawImg);
  } else {
    ogImageUrl = `${SITE_ORIGIN}/api/og-image?id=${encodeURIComponent(product.id)}`;
    ogImageType = 'image/jpeg';
  }

  const productUrl = `${SITE_ORIGIN}/product/${encodeURIComponent(product.id)}`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');

  return res.status(200).send(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(ogTitle)}</title>
  <meta name="description" content="${escapeHtml(ogDescription)}" />
  <meta property="og:type" content="product" />
  <meta property="og:site_name" content="Luna Viva Beauty" />
  <meta property="og:title" content="${escapeHtml(ogTitle)}" />
  <meta property="og:description" content="${escapeHtml(ogDescription)}" />
  <meta property="og:image" content="${escapeHtml(ogImageUrl)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(ogImageUrl)}" />
  ${ogImageType ? `<meta property="og:image:type" content="${ogImageType}" />` : ''}
  <meta property="og:image:alt" content="${escapeHtml(product.name)}" />
  <meta property="og:url" content="${escapeHtml(productUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(ogTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(ogDescription)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />
</head>
<body>
  <h1>${escapeHtml(product.name)}</h1>
  <p>${escapeHtml(ogDescription)}</p>
  <img src="${escapeHtml(ogImageUrl)}" alt="${escapeHtml(product.name)}" />
</body>
</html>`);
};

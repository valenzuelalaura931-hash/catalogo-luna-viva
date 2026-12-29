const sharp = require('sharp');
const products = require('../src/data/products.json');

const SITE_ORIGIN = 'https://catalogo-luna-viva.vercel.app';

module.exports = async function handler(req, res) {
  try {
    const rawId = Array.isArray(req.query?.id) ? req.query.id[0] : (req.query?.id || '');
    const id = String(rawId).trim();
    const product = products.find(p => p && (p.id === id || p.sku === id));

    const rawImg = (product && (product.toneImage || product.mainImage || (Array.isArray(product.images) ? product.images[0] : '')))
      || '/img/Logo luna sin fondo.png';

    const assetUrl = rawImg.startsWith('http://') || rawImg.startsWith('https://')
      ? rawImg
      : `${SITE_ORIGIN}${encodeURI(rawImg.startsWith('/') ? rawImg : '/' + rawImg)}`;

    const imgRes = await fetch(assetUrl);
    if (!imgRes.ok) {
      return res.redirect(302, `${SITE_ORIGIN}/img/Logo%20luna%20sin%20fondo.png`);
    }

    const inputBuf = Buffer.from(await imgRes.arrayBuffer());
    const jpegBuf = await sharp(inputBuf)
      .resize({ width: 1000, height: 1000, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 86 })
      .toBuffer();

    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800');
    return res.status(200).send(jpegBuf);
  } catch (err) {
    return res.redirect(302, `${SITE_ORIGIN}/img/Logo%20luna%20sin%20fondo.png`);
  }
};

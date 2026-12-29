/**
 * LUNA VIVA BEAUTY - UTILIDAD DE AGRUPACIÓN DE PRODUCTOS POR TONOS / VARIANTES
 * Agrupa productos con la misma marca y nombre base en una sola tarjeta para el catálogo
 */

/**
 * Formatea limpiamente nombres de extractos / variantes
 */
export function formatExtractName(raw) {
  if (!raw) return '';
  let str = raw.trim().replace(/^(?:de|con)\s+/i, '').trim();
  const lower = str.toLowerCase();
  if (lower.includes('hialur') && lower.includes('rosa')) return 'Rosas y Ácido Hialurónico';
  if (lower.includes('hialur')) return 'Ácido Hialurónico';
  if (lower.includes('vitamina c')) return 'Vitamina C';
  if (lower.includes('arandano') || lower.includes('arándano')) return 'Arándanos';
  if (lower.includes('durazno') || lower.includes('peach')) return 'Durazno';
  if (lower.includes('aloe') || lower.includes('sabila')) return 'Aloe Vera';
  if (lower.includes('arroz') || lower.includes('rice')) return 'Arroz';
  if (lower.includes('pepino')) return 'Pepino';
  if (lower.includes('aguacate') || lower.includes('avocado')) return 'Aguacate';
  if (lower.includes('colageno') || lower.includes('colágeno')) return 'Colágeno';

  return str.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

/**
 * Parsea el nombre del producto para separar el nombre base de la variante/tono
 */
export function parseProductVariant(product) {
  if (!product || !product.name) return { baseName: '', toneName: null, isTone: true };
  const name = product.name.trim();
  const brand = (product.brand || '').trim().toLowerCase();

  // 1. Detección especial para Mascarillas en Velo (Bioaqua u otras marcas):
  // "Mascarilla en velo de acido hialuronico" -> base: "Mascarilla en velo", tone: "Ácido Hialurónico"
  // "Mascarilla en velo de vitamina C" -> base: "Mascarilla en velo", tone: "Vitamina C"
  const veloMatch = name.match(/^(mascarilla\s*(?:facial)?\s*en\s*velo)(?:\s*(?:de|con|-|:)\s*(.+))?$/i);
  if (veloMatch) {
    const rawVariant = veloMatch[2] ? veloMatch[2].trim() : '';
    return {
      baseName: "Mascarilla en velo",
      toneName: formatExtractName(rawVariant) || 'Original',
      isTone: false
    };
  }

  // Si es marca Bioaqua y comienza por "Mascarilla de..." o "Mascarilla con..." (excluyendo 3 pasos, labios, etc.)
  if (brand.includes('bioaqua') && /^mascarilla\s*(?:de|con)\s*(.+)$/i.test(name)) {
    const bMatch = name.match(/^mascarilla\s*(?:de|con)\s*(.+)$/i);
    const rawVariant = bMatch ? bMatch[1].trim() : '';
    const low = rawVariant.toLowerCase();
    if (!low.includes('3 pasos') && !low.includes('labios') && !low.includes('puntos negros')) {
      return {
        baseName: "Mascarilla en velo",
        toneName: formatExtractName(rawVariant) || 'Original',
        isTone: false
      };
    }
  }

  // 1b. Normalización para Corrector líquido Elaya (agrupa "Corrector tono 02", "Corrector elaya tono 03/2,5" y "Corrector liquido tono 04")
  if (brand === 'elaya' && /^corrector(?:\s+(?:elaya|l[ií]quido))?\s*[-–—/]?\s*\btono\b\s*[:#]?\s*(.+)$/i.test(name)) {
    const eMatch = name.match(/^corrector(?:\s+(?:elaya|l[ií]quido))?\s*[-–—/]?\s*\btono\b\s*[:#]?\s*(.+)$/i);
    return {
      baseName: 'Corrector liquido',
      toneName: eMatch[1].trim(),
      isTone: true
    };
  }

  // 1c. Agrupación para Perfumes Capilares Milagros (Perfume mini y Perfume grande por aroma/referencia)
  if (brand === 'milagros') {
    const perfMatch = name.match(/^perfume\s+(mini|grande)\s+(.+)$/i);
    if (perfMatch) {
      const size = perfMatch[1].toLowerCase();
      const rawAroma = perfMatch[2].trim();
      const aroma = rawAroma.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
      return {
        baseName: size === 'mini' ? 'Perfume mini' : 'Perfume grande',
        toneName: aroma,
        isTone: false,
        variantLabel: 'Aroma seleccionado:'
      };
    }
  }

  // 1d. Normalización para Iluminador Light Set Montoc (agrupa "Iluminador light set tono 02 champagne" e "Iluminador tono golden")
  if (brand === 'montoc' && /^iluminador(?:\s+light\s+set)?\s*[-–—/]?\s*\btono\b\s*[:#]?\s*(.+)$/i.test(name)) {
    const mMatch = name.match(/^iluminador(?:\s+light\s+set)?\s*[-–—/]?\s*\btono\b\s*[:#]?\s*(.+)$/i);
    const rawTone = mMatch[1].trim();
    const formattedTone = rawTone.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    return {
      baseName: 'Iluminador Light Set',
      toneName: formattedTone,
      isTone: true
    };
  }

  // 1e. Agrupación para Pestañinas Prosa en un solo card con sus referencias como variantes
  if (brand === 'prosa' && /^pesta[ñn]ina\s+(.+)$/i.test(name)) {
    const pMatch = name.match(/^pesta[ñn]ina\s+(.+)$/i);
    const rawRef = pMatch[1].trim();
    const formattedRef = rawRef
      .split(/\s+/)
      .map(w => {
        const low = w.toLowerCase();
        if (low === 'silicon' || low === 'silicón') return 'Silicón';
        if (low === 'cafe' || low === 'café') return 'Café';
        if (low === 'borgoña' || low === 'borgona') return 'Borgoña';
        return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
      })
      .join(' ');
    return {
      baseName: 'Pestañina Prosa',
      toneName: formattedRef,
      isTone: false,
      variantLabel: 'Referencia seleccionada:'
    };
  }

  // 2. Tonos de maquillaje estándar:
  // "Base my foundation tono 02" -> base: "Base my foundation", tone: "02"
  // "Polvo suelto mineral tono banana" -> base: "Polvo suelto mineral", tone: "banana"
  // "Corrector XL - tono 03" -> base: "Corrector XL", tone: "03"
  // "Rubor liquido tono 1 lily" -> base: "Rubor liquido", tone: "1 lily"
  // Usa \btono\b para NO coincidir con "Polvo 4 tonos"
  const match = name.match(/[-–—/]?\s*\btono\b\s*[:#]?\s*(.+)$/i);
  if (match) {
    const baseName = name.slice(0, match.index).replace(/[-–—/:]+$/, '').trim();
    const toneName = match[1].trim();
    return {
      baseName: baseName || name,
      toneName: toneName,
      isTone: true
    };
  }

  return {
    baseName: name,
    toneName: null,
    isTone: true
  };
}

export const NEW_ARRIVAL_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function parseAddedAtMs(addedAt) {
  if (!addedAt || typeof addedAt !== 'string') return 0;
  const trimmed = addedAt.trim();
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T12:00:00` : trimmed;
  const ts = new Date(normalized).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

export function isProductRecentlyAdded(product, nowMs = Date.now()) {
  if (!product) return false;
  const ts = parseAddedAtMs(product.addedAt);
  if (!ts) {
    if (Array.isArray(product.variants)) {
      return product.variants.some(v => isProductRecentlyAdded(v, nowMs));
    }
    return false;
  }
  const diff = nowMs - ts;
  return diff >= -86400000 && diff <= NEW_ARRIVAL_WINDOW_MS;
}

function isRealProductImg(url) {
  if (!url || typeof url !== 'string') return false;
  const low = url.toLowerCase();
  if (low.includes('logo luna sin fondo') || low.includes('logo%20luna') || low.includes('banner candy bum')) {
    return false;
  }
  return true;
}

/**
 * Agrupa una lista de productos en tarjetas únicas con variantes de tono / extracto
 */
export function groupProducts(productsList, includeHidden = false) {
  if (!Array.isArray(productsList)) return [];

  const filteredList = includeHidden ? productsList : productsList.filter(p => !p.hidden);

  const groupsMap = new Map();

  for (const product of filteredList) {
    const { baseName, toneName, isTone } = parseProductVariant(product);
    const brand = (product.brand || 'Luna Viva').trim();
    const groupKey = `${brand.toLowerCase()}___${baseName.toLowerCase()}`;

    if (!groupsMap.has(groupKey)) {
      groupsMap.set(groupKey, {
        id: product.id,
        groupKey,
        name: baseName,
        brand: product.brand,
        category: product.category,
        subcategory: product.subcategory,
        price: product.price,
        mainImage: product.mainImage,
        images: product.images || [product.mainImage],
        description: product.description,
        benefits: product.benefits,
        howToUse: product.howToUse,
        lunaRecommends: product.lunaRecommends,
        isNew: product.isNew,
        addedAt: product.addedAt || '',
        isBestseller: product.isBestseller,
        isKit: Boolean(product.isKit),
        isTone: isTone !== false,
        variants: []
      });
    }

    const group = groupsMap.get(groupKey);
    if (product.isKit) group.isKit = true;
    if (parseAddedAtMs(product.addedAt) > parseAddedAtMs(group.addedAt)) {
      group.addedAt = product.addedAt;
    }

    group.variants.push({
      ...product,
      toneName: toneName || (group.variants.length > 0 ? (isTone ? `Tono ${group.variants.length + 1}` : `Variante ${group.variants.length + 1}`) : 'Único'),
      hasExplicitTone: Boolean(toneName),
      isTone: isTone !== false
    });
  }

  const result = [];
  for (const group of groupsMap.values()) {
    const hasMultipleTones = group.variants.length > 1;

    // Ordenar tonos naturalmente (00, 01, 02, 03, 4,5, 10...)
    group.variants.sort((a, b) => {
      return (a.toneName || '').localeCompare(b.toneName || '', undefined, { numeric: true, sensitivity: 'base' });
    });

    // Variante predeterminada: la primera con stock > 0, o la primera
    const defaultVariant = group.variants.find(v => (Number(v.stock) || 0) > 0) || group.variants[0];
    const totalStock = group.variants.reduce((acc, v) => acc + (Number(v.stock) || 0), 0);

    // Colección de fotos limpia y sin duplicados para el card basada en la variante activa
    // Priorizar siempre fotos reales sobre el logo por defecto
    const authoritativeImages = (Array.isArray(defaultVariant?.images) && defaultVariant.images.some(isRealProductImg))
      ? defaultVariant.images.filter(isRealProductImg)
      : (Array.isArray(group.images) && group.images.some(isRealProductImg)
        ? group.images.filter(isRealProductImg)
        : [defaultVariant?.mainImage, group.mainImage].filter(isRealProductImg));

    const cleanGroupImages = [];
    if (isRealProductImg(defaultVariant?.mainImage)) {
      cleanGroupImages.push(defaultVariant.mainImage);
    }
    authoritativeImages.forEach(img => {
      if (isRealProductImg(img) && !cleanGroupImages.includes(img)) cleanGroupImages.push(img);
    });

    // Agregar fotos reales de otras variantes del mismo producto si la variante activa no tiene propia
    group.variants.forEach(v => {
      if (Array.isArray(v.images)) {
        v.images.forEach(img => {
          if (isRealProductImg(img) && !cleanGroupImages.includes(img)) {
            cleanGroupImages.push(img);
          }
        });
      }
      if (isRealProductImg(v.mainImage) && !cleanGroupImages.includes(v.mainImage)) {
        cleanGroupImages.push(v.mainImage);
      }
    });

    group.images = cleanGroupImages.length > 0 ? cleanGroupImages : [group.mainImage || '/img/Logo luna sin fondo.png'];
    group.mainImage = group.images[0];

    // Unificar descripción para todo el producto (única para todos los tonos/variantes)
    const isCustomDesc = (d) => Boolean(d && typeof d === 'string' && !d.includes('de la marca') && d.length > 20);
    let unifiedDesc = group.variants.find(v => isCustomDesc(v.description))?.description
      || defaultVariant?.description
      || group.description;

    let unifiedBenefits = group.variants.find(v => v.benefits && v.benefits.length > 15)?.benefits
      || defaultVariant?.benefits
      || group.benefits;

    let unifiedHowToUse = group.variants.find(v => v.howToUse && v.howToUse.length > 15)?.howToUse
      || defaultVariant?.howToUse
      || group.howToUse;

    if (group.name.toLowerCase().includes('mascarilla en velo') && (!unifiedDesc || unifiedDesc.includes('de la marca'))) {
      unifiedDesc = "Mascarilla facial en velo hidratante de la marca Bioaqua. Formulada con extractos naturales para nutrir, hidratar a profundidad y revitalizar la piel del rostro. Selecciona tu extracto favorito según las necesidades de tu piel: Ácido Hialurónico, Vitamina C, Arándanos, Durazno, Aloe Vera, Arroz o Rosas.";
      unifiedBenefits = "Hidratación profunda, luminosidad instantánea y frescura para tu piel. Producto 100% original.";
      unifiedHowToUse = "Limpia y seca tu rostro. Aplica el velo ajustándolo a las facciones de tu rostro. Deja actuar de 15 a 20 minutos. Retira la mascarilla y masajea suavemente el sérum restante hasta su total absorción.";
    }

    group.description = unifiedDesc;
    group.benefits = unifiedBenefits;
    group.howToUse = unifiedHowToUse;

    // Asignar descripción y fotos unificadas a cada variante para que no cambien al navegar entre tonos
    group.variants.forEach(v => {
      v.description = unifiedDesc;
      v.benefits = unifiedBenefits;
      v.howToUse = unifiedHowToUse;
      v.images = group.images;
      v.mainImage = group.images[0] || group.mainImage;
    });

    result.push({
      ...group,
      hasMultipleTones,
      totalStock,
      defaultVariant,
      available: totalStock > 0,
      isOut: totalStock <= 0
    });
  }

  // Ordenar para que los productos disponibles queden primero y los agotados de último
  result.sort((a, b) => {
    const aAvailable = (Number(a.totalStock) || 0) > 0;
    const bAvailable = (Number(b.totalStock) || 0) > 0;
    if (aAvailable && !bAvailable) return -1;
    if (!aAvailable && bAvailable) return 1;
    return 0;
  });

  return result;
}

/**
 * Encuentra todas las variantes de tono o extracto de un producto específico por su ID
 */
export function findProductVariants(productsList, targetProductId) {
  if (!Array.isArray(productsList) || !targetProductId) return null;
  const currentProduct = productsList.find(p => p.id === targetProductId);
  if (!currentProduct) return null;

  const { baseName, isTone, variantLabel } = parseProductVariant(currentProduct);
  const brand = (currentProduct.brand || 'Luna Viva').trim().toLowerCase();
  const baseLower = baseName.toLowerCase();

  const siblings = productsList.filter(p => {
    // Si una variante está oculta y no es el producto actual que se está inspeccionando, omitirla
    if (p.hidden && p.id !== targetProductId) return false;
    const pBrand = (p.brand || 'Luna Viva').trim().toLowerCase();
    const { baseName: pBase } = parseProductVariant(p);
    return pBrand === brand && pBase.toLowerCase() === baseLower;
  });

  if (siblings.length <= 1) return null;

  // Determinar descripción unificada para todas las variantes hermanas
  const isCustomDesc = (d) => Boolean(d && typeof d === 'string' && !d.includes('de la marca') && d.length > 20);
  let unifiedDesc = siblings.find(s => isCustomDesc(s.description))?.description || currentProduct.description;
  let unifiedBenefits = siblings.find(s => s.benefits && s.benefits.length > 15)?.benefits || currentProduct.benefits;
  let unifiedHowToUse = siblings.find(s => s.howToUse && s.howToUse.length > 15)?.howToUse || currentProduct.howToUse;

  if (baseName.toLowerCase().includes('mascarilla en velo') && (!unifiedDesc || unifiedDesc.includes('de la marca'))) {
    unifiedDesc = "Mascarilla facial en velo hidratante de la marca Bioaqua. Formulada con extractos naturales para nutrir, hidratar a profundidad y revitalizar la piel del rostro. Selecciona tu extracto favorito según las necesidades de tu piel: Ácido Hialurónico, Vitamina C, Arándanos, Durazno, Aloe Vera, Arroz o Rosas.";
    unifiedBenefits = "Hidratación profunda, luminosidad instantánea y frescura para tu piel. Producto 100% original.";
    unifiedHowToUse = "Limpia y seca tu rostro. Aplica el velo ajustándolo a las facciones de tu rostro. Deja actuar de 15 a 20 minutos. Retira la mascarilla y masajea suavemente el sérum restante hasta su total absorción.";
  }

  // Determinar galería de fotos priorizando fotos reales (evitando el logo placeholder si alguna variante hermana tiene foto)
  let bestGallery = [];
  const currentRealImages = Array.isArray(currentProduct.images) ? currentProduct.images.filter(isRealProductImg) : [];
  if (currentRealImages.length > 0) {
    bestGallery = currentRealImages;
  } else {
    const siblingWithRealImgs = [...siblings]
      .map(s => ({ ...s, _realImgs: (Array.isArray(s.images) ? s.images : [s.mainImage]).filter(isRealProductImg) }))
      .sort((a, b) => b._realImgs.length - a._realImgs.length);
    if (siblingWithRealImgs[0]?._realImgs?.length > 0) {
      bestGallery = siblingWithRealImgs[0]._realImgs;
    } else if (currentProduct.mainImage) {
      bestGallery = [currentProduct.mainImage];
    }
  }

  const cleanUnifiedImages = [];
  bestGallery.forEach(img => {
    if (img && !cleanUnifiedImages.includes(img)) cleanUnifiedImages.push(img);
  });
  siblings.forEach(s => {
    if (s.toneImage && !cleanUnifiedImages.includes(s.toneImage)) {
      cleanUnifiedImages.push(s.toneImage);
    }
  });

  const variants = siblings.map(p => {
    const { toneName, isTone: pIsTone } = parseProductVariant(p);
    return {
      ...p,
      description: unifiedDesc,
      benefits: unifiedBenefits,
      howToUse: unifiedHowToUse,
      images: cleanUnifiedImages,
      mainImage: cleanUnifiedImages[0] || p.mainImage,
      toneImage: p.toneImage || null,
      toneName: toneName || (pIsTone ? 'Tono' : 'Variante'),
      isTone: pIsTone !== false
    };
  });

  variants.sort((a, b) => {
    return (a.toneName || '').localeCompare(b.toneName || '', undefined, { numeric: true, sensitivity: 'base' });
  });

  return {
    baseName,
    brand: currentProduct.brand,
    description: unifiedDesc,
    benefits: unifiedBenefits,
    howToUse: unifiedHowToUse,
    images: cleanUnifiedImages,
    mainImage: cleanUnifiedImages[0] || currentProduct.mainImage,
    isTone: isTone !== false,
    variantLabel: variantLabel || null,
    variants
  };
}

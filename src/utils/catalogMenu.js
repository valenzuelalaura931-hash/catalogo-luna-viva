function normText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export const SUBCATEGORY_RULES = {
  // Maquillaje -> Rostro
  'polvos': {
    label: 'Polvos',
    categories: ['Maquillaje'],
    include: ['polvo'],
    exclude: ['polvo de hadas']
  },
  'rubores': {
    label: 'Rubores',
    categories: ['Maquillaje'],
    include: ['rubor', 'blush']
  },
  'iluminadores': {
    label: 'Iluminadores',
    categories: ['Maquillaje'],
    include: ['iluminador', 'polvo de hadas', 'glow filter']
  },
  'bases': {
    label: 'Bases',
    categories: ['Maquillaje'],
    include: ['base ', 'foundation', 'bb cream', 'polvo base']
  },
  'correctores': {
    label: 'Correctores',
    categories: ['Maquillaje'],
    include: ['corrector', 'concealer']
  },
  'contornos': {
    label: 'Contornos y Bronzers',
    categories: ['Maquillaje'],
    include: ['contorno', 'bronzer', 'bronceador', 'cupcake']
  },
  'primers-fijadores': {
    label: 'Primers y Fijadores',
    categories: ['Maquillaje'],
    include: ['primer', 'fijador']
  },
  'rostro': {
    label: 'Rostro',
    categories: ['Maquillaje'],
    childrenKeys: ['polvos', 'rubores', 'iluminadores', 'bases', 'correctores', 'contornos', 'primers-fijadores']
  },

  // Maquillaje -> Ojos
  'sombras': {
    label: 'Sombras y Paletas',
    categories: ['Maquillaje'],
    include: ['sombra', 'paleta'],
    exclude: ['tinta ice paleta', 'paleta bakery']
  },
  'pestaninas': {
    label: 'Pestañinas',
    categories: ['Maquillaje'],
    include: ['pestanina', 'mascara de pestanas', 'rimel']
  },
  'delineadores': {
    label: 'Delineadores de Ojos',
    categories: ['Maquillaje'],
    include: ['delineador', 'plumon'],
    exclude: ['labios', 'lip']
  },
  'cejas': {
    label: 'Cejas',
    categories: ['Maquillaje'],
    include: ['ceja', 'betun', 'got2b']
  },
  'pestanas': {
    label: 'Pestañas y Pegantes',
    categories: ['Maquillaje'],
    include: ['pestana', 'pegante'],
    exclude: ['pestanina']
  },
  'ojos': {
    label: 'Ojos',
    categories: ['Maquillaje'],
    childrenKeys: ['sombras', 'pestaninas', 'delineadores', 'cejas', 'pestanas']
  },

  // Maquillaje -> Labios
  'labiales': {
    label: 'Labiales',
    categories: ['Maquillaje'],
    include: ['labial', 'kiss mate', 'delicious lips'],
    exclude: ['balsamo', 'brillo']
  },
  'gloss': {
    label: 'Gloss y Brillos',
    categories: ['Maquillaje'],
    include: ['gloss', 'brillo']
  },
  'tintas': {
    label: 'Tintas',
    categories: ['Maquillaje'],
    include: ['tinta'],
    exclude: ['facial']
  },
  'balsamos': {
    label: 'Bálsamos y Voluminizadores',
    categories: ['Maquillaje'],
    include: ['balm', 'balsamo', 'voluminizador', 'lip oil', 'lip serum', 'hidratante']
  },
  'delineadores-labios': {
    label: 'Delineadores de Labios',
    categories: ['Maquillaje'],
    include: ['delineador de labios', 'delineador para labios', 'lip liner']
  },
  'labios': {
    label: 'Labios',
    categories: ['Maquillaje'],
    childrenKeys: ['labiales', 'gloss', 'tintas', 'balsamos', 'delineadores-labios']
  },

  // Accesorios de Maquillaje
  'brochas': {
    label: 'Brochas',
    categories: ['Accesorios de Maquillaje', 'Accesorios', 'Maquillaje'],
    include: ['brocha', 'brush', 'kabuki', 'pincel']
  },
  'esponjas': {
    label: 'Esponjas y Borlas',
    categories: ['Accesorios de Maquillaje', 'Accesorios', 'Maquillaje'],
    include: ['blender', 'esponja', 'borla']
  },
  'cosmetiqueras': {
    label: 'Cosmetiqueras',
    categories: ['Accesorios de Maquillaje', 'Accesorios', 'Maquillaje'],
    include: ['cosmetiquera', 'porta cosmetico']
  },
  'encrespadores': {
    label: 'Encrespadores y Pinzas',
    categories: ['Accesorios de Maquillaje', 'Accesorios', 'Maquillaje'],
    include: ['encrespador', 'rizador', 'perfilador', 'pinza', 'lima']
  },

  // Skincare
  'limpiadores': {
    label: 'Limpiadores y Desmaquillantes',
    categories: ['Skincare'],
    include: ['agua micelar', 'limpiador', 'espuma', 'jabon', 'cleanser', 'desmaquillante', 'desmaquillador', 'panitos']
  },
  'tonicos': {
    label: 'Tónicos y Agua de Rosas',
    categories: ['Skincare'],
    include: ['tonico', 'agua de rosas']
  },
  'serums': {
    label: 'Sérums',
    categories: ['Skincare'],
    include: ['serum', 'suero']
  },
  'cremas': {
    label: 'Cremas y Geles',
    categories: ['Skincare'],
    include: ['crema', 'gel', 'cream', 'hidratante']
  },
  'ojos-skincare': {
    label: 'Contorno de Ojos',
    categories: ['Skincare'],
    include: ['ojos', 'ojeras']
  },
  'mascarillas-skincare': {
    label: 'Mascarillas y Parches',
    categories: ['Skincare'],
    include: ['mascarilla', 'parche', 'velo']
  },

  // Capilar
  'shampoos': {
    label: 'Shampoos',
    categories: ['Capilar'],
    include: ['shampoo', 'champu']
  },
  'acondicionadores': {
    label: 'Acondicionadores',
    categories: ['Capilar'],
    include: ['acondicionador']
  },
  'tratamientos': {
    label: 'Mascarillas y Tratamientos',
    categories: ['Capilar'],
    include: ['mascarilla', 'tratamiento', 'repontenciador', 'biotin', 'keratina']
  },
  'termoprotectores': {
    label: 'Termoprotectores y Sérums',
    categories: ['Capilar'],
    include: ['termo', 'gotas', 'serum', 'aceite', 'oleo', 'elixir']
  },
  'perfumes-capilares': {
    label: 'Perfumes Capilares',
    categories: ['Capilar'],
    include: ['perfume', 'bruma', 'splash']
  },

  // Corporal
  'splash': {
    label: 'Body Splash',
    categories: ['Corporal'],
    include: ['splash']
  },
  'mantequillas': {
    label: 'Mantequillas y Cremas',
    categories: ['Corporal'],
    include: ['mantequilla', 'crema']
  },
  'aceites-brillos': {
    label: 'Aceites, Exfoliantes y Brillos',
    categories: ['Corporal'],
    include: ['aceite', 'brillo', 'shimmer', 'oil', 'exfoliante', 'bronceador']
  },
  'kits-corporales': {
    label: 'Kits Corporales',
    categories: ['Corporal'],
    include: ['kit']
  }
};

export function getSubcategoryLabel(subKey) {
  if (!subKey) return '';
  return SUBCATEGORY_RULES[subKey]?.label || subKey;
}

export function isAccessorySubKey(subKey) {
  return ['brochas', 'esponjas', 'cosmetiqueras', 'encrespadores'].includes(subKey);
}

export function matchesSubcategory(item, subKey) {
  if (!subKey) return true;
  const rule = SUBCATEGORY_RULES[subKey];
  if (!rule) return true;

  if (Array.isArray(rule.childrenKeys)) {
    return rule.childrenKeys.some(childKey => matchesSubcategory(item, childKey));
  }

  const cat = String(item?.category || '');
  if (Array.isArray(rule.categories) && !rule.categories.includes(cat)) {
    return false;
  }

  const text = normText(item?.name || '');
  if (Array.isArray(rule.exclude) && rule.exclude.some(ex => text.includes(normText(ex)))) {
    return false;
  }
  if (Array.isArray(rule.include) && rule.include.length > 0) {
    return rule.include.some(inc => text.includes(normText(inc)));
  }
  return true;
}

export const CATALOG_MENU_TREE = [
  {
    id: 'inicio',
    label: 'Inicio',
    desktopLabel: 'INICIO',
    to: '/'
  },
  {
    id: 'kits',
    label: 'Kits',
    desktopLabel: 'KITS',
    to: '/shop?category=Kits'
  },
  {
    id: 'maquillaje',
    label: 'Maquillaje',
    desktopLabel: 'MAQUILLAJE',
    to: '/shop?category=Maquillaje',
    isMega: true,
    children: [
      {
        id: 'rostro',
        label: 'Rostro',
        to: '/shop?category=Maquillaje&sub=rostro',
        children: [
          { id: 'polvos', label: 'Polvos', to: '/shop?category=Maquillaje&sub=polvos' },
          { id: 'rubores', label: 'Rubores', to: '/shop?category=Maquillaje&sub=rubores' },
          { id: 'iluminadores', label: 'Iluminadores', to: '/shop?category=Maquillaje&sub=iluminadores' },
          { id: 'bases', label: 'Bases', to: '/shop?category=Maquillaje&sub=bases' },
          { id: 'correctores', label: 'Correctores', to: '/shop?category=Maquillaje&sub=correctores' },
          { id: 'contornos', label: 'Contornos y Bronzers', to: '/shop?category=Maquillaje&sub=contornos' },
          { id: 'primers-fijadores', label: 'Primers y Fijadores', to: '/shop?category=Maquillaje&sub=primers-fijadores' },
          { id: 'rostro-all', label: 'Ver todo', to: '/shop?category=Maquillaje&sub=rostro', isViewAll: true }
        ]
      },
      {
        id: 'ojos',
        label: 'Ojos',
        to: '/shop?category=Maquillaje&sub=ojos',
        children: [
          { id: 'sombras', label: 'Sombras y Paletas', to: '/shop?category=Maquillaje&sub=sombras' },
          { id: 'pestaninas', label: 'Pestañinas', to: '/shop?category=Maquillaje&sub=pestaninas' },
          { id: 'delineadores', label: 'Delineadores', to: '/shop?category=Maquillaje&sub=delineadores' },
          { id: 'cejas', label: 'Cejas', to: '/shop?category=Maquillaje&sub=cejas' },
          { id: 'pestanas', label: 'Pestañas y Pegantes', to: '/shop?category=Maquillaje&sub=pestanas' },
          { id: 'ojos-all', label: 'Ver todo', to: '/shop?category=Maquillaje&sub=ojos', isViewAll: true }
        ]
      },
      {
        id: 'labios',
        label: 'Labios',
        to: '/shop?category=Maquillaje&sub=labios',
        children: [
          { id: 'labiales', label: 'Labiales', to: '/shop?category=Maquillaje&sub=labiales' },
          { id: 'gloss', label: 'Gloss y Brillos', to: '/shop?category=Maquillaje&sub=gloss' },
          { id: 'tintas', label: 'Tintas', to: '/shop?category=Maquillaje&sub=tintas' },
          { id: 'balsamos', label: 'Bálsamos y Voluminizadores', to: '/shop?category=Maquillaje&sub=balsamos' },
          { id: 'delineadores-labios', label: 'Delineadores de labios', to: '/shop?category=Maquillaje&sub=delineadores-labios' },
          { id: 'labios-all', label: 'Ver todo', to: '/shop?category=Maquillaje&sub=labios', isViewAll: true }
        ]
      },
      {
        id: 'accesorios-maquillaje',
        label: 'Accesorios de maquillaje',
        to: '/shop?category=Accesorios',
        children: [
          { id: 'brochas', label: 'Brochas', to: '/shop?category=Accesorios&sub=brochas' },
          { id: 'esponjas', label: 'Esponjas y Borlas', to: '/shop?category=Accesorios&sub=esponjas' },
          { id: 'cosmetiqueras', label: 'Cosmetiqueras', to: '/shop?category=Accesorios&sub=cosmetiqueras' },
          { id: 'encrespadores', label: 'Encrespadores y Pinzas', to: '/shop?category=Accesorios&sub=encrespadores' },
          { id: 'acc-all', label: 'Ver todo', to: '/shop?category=Accesorios', isViewAll: true }
        ]
      },
      { id: 'maq-all', label: 'Ver todo', to: '/shop?category=Maquillaje', isViewAll: true }
    ]
  },
  {
    id: 'skincare',
    label: 'Skincare',
    desktopLabel: 'SKINCARE',
    to: '/shop?category=Skincare',
    children: [
      { id: 'limpiadores', label: 'Limpiadores y Desmaquillantes', to: '/shop?category=Skincare&sub=limpiadores' },
      { id: 'tonicos', label: 'Tónicos y Agua de Rosas', to: '/shop?category=Skincare&sub=tonicos' },
      { id: 'serums', label: 'Sérums', to: '/shop?category=Skincare&sub=serums' },
      { id: 'cremas', label: 'Cremas y Geles', to: '/shop?category=Skincare&sub=cremas' },
      { id: 'ojos-skincare', label: 'Contorno de Ojos', to: '/shop?category=Skincare&sub=ojos-skincare' },
      { id: 'mascarillas-skincare', label: 'Mascarillas y Parches', to: '/shop?category=Skincare&sub=mascarillas-skincare' },
      { id: 'skincare-all', label: 'Ver todo', to: '/shop?category=Skincare', isViewAll: true }
    ]
  },
  {
    id: 'capilar',
    label: 'Cuidado Capilar',
    desktopLabel: 'CABELLO',
    to: '/shop?category=Capilar',
    children: [
      { id: 'shampoos', label: 'Shampoos', to: '/shop?category=Capilar&sub=shampoos' },
      { id: 'acondicionadores', label: 'Acondicionadores', to: '/shop?category=Capilar&sub=acondicionadores' },
      { id: 'tratamientos', label: 'Mascarillas y Tratamientos', to: '/shop?category=Capilar&sub=tratamientos' },
      { id: 'termoprotectores', label: 'Termoprotectores y Sérums', to: '/shop?category=Capilar&sub=termoprotectores' },
      { id: 'perfumes-capilares', label: 'Perfumes Capilares', to: '/shop?category=Capilar&sub=perfumes-capilares' },
      { id: 'capilar-all', label: 'Ver todo', to: '/shop?category=Capilar', isViewAll: true }
    ]
  },
  {
    id: 'corporal',
    label: 'Cuidado Corporal',
    desktopLabel: 'CORPORAL',
    to: '/shop?category=Corporal',
    children: [
      { id: 'splash', label: 'Body Splash', to: '/shop?category=Corporal&sub=splash' },
      { id: 'mantequillas', label: 'Mantequillas y Cremas', to: '/shop?category=Corporal&sub=mantequillas' },
      { id: 'aceites-brillos', label: 'Aceites, Exfoliantes y Brillos', to: '/shop?category=Corporal&sub=aceites-brillos' },
      { id: 'kits-corporales', label: 'Kits Corporales', to: '/shop?category=Corporal&sub=kits-corporales' },
      { id: 'corporal-all', label: 'Ver todo', to: '/shop?category=Corporal', isViewAll: true }
    ]
  }
];

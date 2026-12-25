import fs from 'node:fs';
import path from 'node:path';

export const FREE_TEMPLATE_EDIT_LIMIT = 5;

export interface UserRecord {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: 'customer' | 'admin';
  freeAiLogosUsed: number;
  aiPaidCredits: number;
  freeTemplateEditsUsed: number;
  templateEditCredits: number;
  purchasedProductIds: number[];
  createdAt: string;
}

export interface CategoryRecord {
  id: number;
  name: string;
  slug: string;
  description: string;
}

export interface ProductRecord {
  id: number;
  categoryId: number;
  name: string;
  description: string;
  price: number;
  isFree: boolean;
  imagePath: string;
  fileFormat: string;
  isFeatured: boolean;
  createdAt: string;
}

export interface OrderItemRecord {
  productId: number;
  productName: string;
  unitPrice: number;
  quantity: number;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  userId: number | null;
  orderType: 'products' | 'ai_credits' | 'template_edits';
  aiCreditsGranted?: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  billingNotes: string;
  totalAmount: number;
  paymentMethod: 'stripe' | 'jazzcash' | 'sandbox_verified' | 'jazzcash_sandbox' | 'manual_invoice';
  gateway: string;
  transactionRef: string;
  paymentMode: 'verified' | 'sandbox_demo';
  paymentStatus: 'paid' | 'pending' | 'failed';
  orderStatus: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  items: OrderItemRecord[];
  createdAt: string;
}

export interface PaymentRecord {
  id: number;
  orderId: number;
  userId: number | null;
  itemType: 'products' | 'ai_credits' | 'template_edits';
  amount: number;
  currency: string;
  gateway: 'stripe' | 'jazzcash' | 'sandbox_verified';
  transactionRef: string;
  verificationHash: string;
  status: 'verified' | 'pending' | 'failed';
  createdAt: string;
}

export interface AiDesignRecord {
  id: number;
  userId: number;
  designType: 'logo' | 'digital-art' | 'illustration' | 'brand-graphic' | 'social-media';
  prompt: string;
  editInstruction?: string;
  parentDesignId?: number | null;
  imagePath: string;
  mimeType: string;
  aspectRatio: string;
  usedFreeQuota: boolean;
  createdAt: string;
}

export interface SettingsRecord {
  aiLogoPrice: number;
  templateEditPrice: number;
  freeTemplateEditLimit: number;
}

export interface MessageRecord {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface CustomerLogoRecord {
  name: string;
  objectPath: string;
  signedUrl: string;
  mimeType: string;
  size: number;
  ownerId: number;
  createdAt: string;
}

export interface ArtifyDatabase {
  settings: SettingsRecord;
  users: UserRecord[];
  categories: CategoryRecord[];
  products: ProductRecord[];
  orders: OrderRecord[];
  payments: PaymentRecord[];
  aiDesigns: AiDesignRecord[];
  messages: MessageRecord[];
  customerLogos: CustomerLogoRecord[];
  counters: {
    user: number;
    category: number;
    product: number;
    order: number;
    payment: number;
    aiDesign: number;
    message: number;
  };
}

export interface LocalSeedInputs {
  rootDir: string;
  publicDir: string;
  curatedSvgSpecs: Array<{ filename: string; content: string }>;
  featuredProducts: Array<{
    categorySlug: string;
    name: string;
    description: string;
    price: number;
    isFree: boolean;
    localImageRelPath: string;
    fileFormat: string;
    isFeatured: boolean;
  }>;
  curatedProducts: Array<{
    categorySlug: string;
    name: string;
    description: string;
    price: number;
    isFree: boolean;
    svgFilename: string;
    fileFormat: string;
    isFeatured: boolean;
  }>;
}

export const DEFAULT_CATEGORIES: Array<Omit<CategoryRecord, 'id'>> = [
  { name: 'Logo Designs', slug: 'logo-designs', description: 'Custom brand marks, wordmarks, emblems, and vector logos.' },
  { name: 'Digital Art', slug: 'digital-art', description: 'Original digital paintings, architectural prints, and fine artwork.' },
  { name: 'Illustrations', slug: 'illustrations', description: 'Editorial, botanical, character, and vector illustrations.' },
  { name: 'Templates', slug: 'templates', description: 'Editable presentation, portfolio, and print-ready layout templates.' },
  { name: 'Social Media Designs', slug: 'social-media-designs', description: 'Cohesive post grids, carousel suites, and story templates.' },
  { name: 'Business Branding', slug: 'business-branding', description: 'Complete stationery suites, brand guidelines, and identity kits.' },
  { name: 'Posters and Graphics', slug: 'posters-and-graphics', description: 'Swiss-grid posters, event flyers, and exhibition print graphics.' },
];

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'artify_db.json');

export const UPLOADS_ROOT = path.resolve(process.cwd(), 'public', 'uploads');
export const PRODUCT_UPLOADS_DIR = path.join(UPLOADS_ROOT, 'products');
export const FEATURED_UPLOADS_DIR = path.join(UPLOADS_ROOT, 'featured');
export const CURATED_UPLOADS_DIR = path.join(UPLOADS_ROOT, 'curated');
export const CUSTOMER_LOGOS_DIR = path.join(UPLOADS_ROOT, 'customer-logos');
export const AI_DESIGNS_DIR = path.join(UPLOADS_ROOT, 'ai-designs');

function ensureDirs(): void {
  for (const dir of [
    DATA_DIR,
    UPLOADS_ROOT,
    PRODUCT_UPLOADS_DIR,
    FEATURED_UPLOADS_DIR,
    CURATED_UPLOADS_DIR,
    CUSTOMER_LOGOS_DIR,
    AI_DESIGNS_DIR,
  ]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

function syncSeededAssetsToUploads(seed: LocalSeedInputs): void {
  ensureDirs();
  for (const spec of seed.curatedSvgSpecs) {
    const dest = path.join(CURATED_UPLOADS_DIR, path.basename(spec.filename));
    if (!fs.existsSync(dest)) {
      fs.writeFileSync(dest, spec.content, 'utf8');
    }
  }
  for (const feat of seed.featuredProducts) {
    const basename = path.basename(feat.localImageRelPath);
    const src = path.resolve(seed.rootDir, feat.localImageRelPath.replace(/^\/+/, ''));
    const dest = path.join(FEATURED_UPLOADS_DIR, basename);
    if (fs.existsSync(src) && !fs.existsSync(dest)) {
      fs.copyFileSync(src, dest);
    }
  }
}

function normalizeProductImagePath(imagePath: string): string {
  if (imagePath.startsWith('/api/bundled-image/')) {
    return `/uploads/featured/${path.basename(imagePath.slice('/api/bundled-image/'.length))}`;
  }
  if (imagePath.startsWith('/src/assets/images/')) {
    return `/uploads/featured/${path.basename(imagePath.slice('/src/assets/images/'.length))}`;
  }
  if (imagePath.startsWith('/api/curated/')) {
    return `/uploads/curated/${path.basename(imagePath.slice('/api/curated/'.length))}`;
  }
  return imagePath;
}

let memoryDb: ArtifyDatabase | null = null;

function createSeededDb(seed: LocalSeedInputs): ArtifyDatabase {
  syncSeededAssetsToUploads(seed);

  const categories: CategoryRecord[] = DEFAULT_CATEGORIES.map((c, idx) => ({
    id: idx + 1,
    ...c,
  }));
  const catIdBySlug = new Map(categories.map((c) => [c.slug, c.id]));

  const baseTime = Date.UTC(2026, 0, 1);
  const products: ProductRecord[] = [];
  let nextProdId = 1;

  for (const feat of seed.featuredProducts) {
    const categoryId = catIdBySlug.get(feat.categorySlug) || 1;
    const basename = path.basename(feat.localImageRelPath);
    products.push({
      id: nextProdId,
      categoryId,
      name: feat.name,
      description: feat.description,
      price: feat.isFree ? 0 : feat.price,
      isFree: feat.isFree,
      imagePath: `/uploads/featured/${basename}`,
      fileFormat: feat.fileFormat,
      isFeatured: feat.isFeatured,
      createdAt: new Date(baseTime - nextProdId * 60000).toISOString(),
    });
    nextProdId++;
  }

  for (const cur of seed.curatedProducts) {
    const categoryId = catIdBySlug.get(cur.categorySlug) || 1;
    products.push({
      id: nextProdId,
      categoryId,
      name: cur.name,
      description: cur.description,
      price: cur.isFree ? 0 : cur.price,
      isFree: cur.isFree,
      imagePath: `/uploads/curated/${cur.svgFilename}`,
      fileFormat: cur.fileFormat,
      isFeatured: cur.isFeatured,
      createdAt: new Date(baseTime - nextProdId * 60000).toISOString(),
    });
    nextProdId++;
  }

  return {
    settings: {
      aiLogoPrice: 9.99,
      templateEditPrice: 4.99,
      freeTemplateEditLimit: FREE_TEMPLATE_EDIT_LIMIT,
    },
    users: [],
    categories,
    products,
    orders: [],
    payments: [],
    aiDesigns: [],
    messages: [],
    customerLogos: [],
    counters: {
      user: 1,
      category: categories.length + 1,
      product: nextProdId,
      order: 1,
      payment: 1,
      aiDesign: 1,
      message: 1,
    },
  };
}

export function loadDb(seed: LocalSeedInputs): ArtifyDatabase {
  ensureDirs();
  if (memoryDb) {
    return memoryDb;
  }

  if (fs.existsSync(DB_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Partial<ArtifyDatabase>;
      if (parsed && Array.isArray(parsed.categories) && Array.isArray(parsed.products)) {
        syncSeededAssetsToUploads(seed);
        let migrated = false;
        const normalizedProducts = parsed.products.map((p) => {
          const nextPath = normalizeProductImagePath(String(p.imagePath || ''));
          if (nextPath !== p.imagePath) {
            migrated = true;
            return { ...p, imagePath: nextPath };
          }
          return p;
        });
        memoryDb = {
          settings: {
            aiLogoPrice: Number(parsed.settings?.aiLogoPrice ?? 9.99),
            templateEditPrice: Number(parsed.settings?.templateEditPrice ?? 4.99),
            freeTemplateEditLimit: Number(parsed.settings?.freeTemplateEditLimit ?? FREE_TEMPLATE_EDIT_LIMIT),
          },
          users: Array.isArray(parsed.users) ? parsed.users : [],
          categories: parsed.categories,
          products: normalizedProducts,
          orders: Array.isArray(parsed.orders) ? parsed.orders : [],
          payments: Array.isArray(parsed.payments) ? parsed.payments : [],
          aiDesigns: Array.isArray(parsed.aiDesigns) ? parsed.aiDesigns : [],
          messages: Array.isArray(parsed.messages) ? parsed.messages : [],
          customerLogos: Array.isArray(parsed.customerLogos) ? parsed.customerLogos : [],
          counters: {
            user: Number(parsed.counters?.user ?? 1),
            category: Number(parsed.counters?.category ?? parsed.categories.length + 1),
            product: Number(parsed.counters?.product ?? parsed.products.length + 1),
            order: Number(parsed.counters?.order ?? 1),
            payment: Number(parsed.counters?.payment ?? 1),
            aiDesign: Number(parsed.counters?.aiDesign ?? 1),
            message: Number(parsed.counters?.message ?? 1),
          },
        };
        if (migrated) {
          saveDb(memoryDb);
        }
        return memoryDb;
      }
    } catch {
      // Fall through to clean re-seed if file is unreadable
    }
  }

  memoryDb = createSeededDb(seed);
  saveDb(memoryDb);
  return memoryDb;
}

export function saveDb(db: ArtifyDatabase): void {
  ensureDirs();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function getPurchasedProductIdsForUser(db: ArtifyDatabase, userId: number): number[] {
  if (userId <= 0) return [];
  const idSet = new Set<number>();
  const user = db.users.find((u) => u.id === userId);
  if (user) {
    for (const pid of user.purchasedProductIds || []) {
      if (pid > 0) idSet.add(Number(pid));
    }
  }
  for (const ord of db.orders) {
    if (ord.userId === userId && ord.paymentStatus === 'paid' && ord.orderStatus !== 'cancelled') {
      for (const item of ord.items) {
        if (item.productId > 0) idSet.add(Number(item.productId));
      }
    }
  }
  return Array.from(idSet);
}

export function saveUploadFile(dir: string, filename: string, buffer: Buffer): string {
  ensureDirs();
  const safeName = path.basename(filename);
  const fullPath = path.join(dir, safeName);
  fs.writeFileSync(fullPath, buffer);
  return fullPath;
}

export function removeUploadByUrl(urlPath: string): void {
  if (!urlPath.startsWith('/uploads/')) return;
  const rel = urlPath.slice('/uploads/'.length);
  const resolved = path.resolve(UPLOADS_ROOT, rel);
  if (resolved.startsWith(UPLOADS_ROOT + path.sep) && fs.existsSync(resolved)) {
    try {
      fs.unlinkSync(resolved);
    } catch {
      // Ignore cleanup errors
    }
  }
}

export function resolveUploadDiskPath(urlPath: string): string | null {
  if (urlPath.startsWith('/uploads/')) {
    const rel = urlPath.slice('/uploads/'.length);
    const resolved = path.resolve(UPLOADS_ROOT, rel);
    if (resolved.startsWith(UPLOADS_ROOT + path.sep) && fs.existsSync(resolved)) {
      return resolved;
    }
  }
  if (urlPath.startsWith('/src/assets/images/')) {
    const rel = urlPath.slice('/src/assets/images/'.length);
    const assetsDir = path.resolve(process.cwd(), 'src', 'assets', 'images');
    const resolved = path.resolve(assetsDir, rel);
    if (resolved.startsWith(assetsDir + path.sep) && fs.existsSync(resolved)) {
      return resolved;
    }
  }
  if (urlPath.startsWith('/api/bundled-image/')) {
    const safeName = path.basename(urlPath.slice('/api/bundled-image/'.length));
    const resolved = path.resolve(process.cwd(), 'src', 'assets', 'images', safeName);
    const assetsDir = path.resolve(process.cwd(), 'src', 'assets', 'images');
    if (resolved.startsWith(assetsDir + path.sep) && fs.existsSync(resolved)) {
      return resolved;
    }
  }
  if (urlPath.startsWith('/api/curated/')) {
    const safeName = path.basename(urlPath.slice('/api/curated/'.length));
    const resolved = path.resolve(CURATED_UPLOADS_DIR, safeName);
    if (resolved.startsWith(CURATED_UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
      return resolved;
    }
  }
  return null;
}

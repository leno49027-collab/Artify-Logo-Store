import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_CATEGORIES,
  FREE_TEMPLATE_EDIT_LIMIT,
  type AiDesignRecord,
  type CategoryRecord,
  type LocalSeedInputs,
  type MessageRecord,
  type OrderItemRecord,
  type OrderRecord,
  type PaymentRecord,
  type ProductRecord,
  type SettingsRecord,
  type UserRecord,
} from './store.ts';

export const PRODUCT_IMAGES_BUCKET = 'product-images';
export const CUSTOMER_LOGOS_BUCKET = 'customer-logos';
export const AI_DESIGNS_BUCKET = 'ai-designs';

let cachedClient: SupabaseClient | null = null;
let cachedEnvSig = '';
let seedCompleted = false;
let seedPromise: Promise<void> | null = null;

export function normalizeSupabaseUrl(rawValue?: string): {
  origin: string | null;
  urlOk: boolean;
  hasExtraPath: boolean;
  urlIssue: string | null;
} {
  const raw = (rawValue ?? process.env.SUPABASE_URL ?? '').trim().replace(/^['"]|['"]$/g, '');
  if (!raw || raw.includes('YOUR_PROJECT')) {
    return { origin: null, urlOk: false, hasExtraPath: false, urlIssue: 'missing' };
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { origin: null, urlOk: false, hasExtraPath: false, urlIssue: 'invalid_protocol' };
    }
    const host = parsed.hostname.toLowerCase();
    if (host === 'supabase.com' || host === 'www.supabase.com' || host === 'app.supabase.com') {
      return { origin: null, urlOk: false, hasExtraPath: true, urlIssue: 'dashboard_url_not_project_api' };
    }
    const hasExtraPath = Boolean(parsed.pathname && parsed.pathname !== '/');
    return {
      origin: parsed.origin,
      urlOk: true,
      hasExtraPath,
      urlIssue: hasExtraPath ? 'normalized_extra_path' : null,
    };
  } catch {
    return { origin: null, urlOk: false, hasExtraPath: false, urlIssue: 'malformed_url' };
  }
}

function detectKeyType(rawKey: string): 'service_role' | 'anon' | 'sb_secret' | 'sb_publishable' | 'unknown' | 'missing' {
  const key = rawKey.trim().replace(/^['"]|['"]$/g, '');
  if (!key || key.includes('YOUR_SERVICE') || key.includes('YOUR_ANON')) return 'missing';
  if (key.startsWith('sb_secret_')) return 'sb_secret';
  if (key.startsWith('sb_publishable_')) return 'sb_publishable';
  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as { role?: string };
      if (payload.role === 'service_role') return 'service_role';
      if (payload.role === 'anon') return 'anon';
    } catch {
      return 'unknown';
    }
  }
  return 'unknown';
}

export function getSupabaseStatus() {
  const urlInfo = normalizeSupabaseUrl();
  const anonKey = (process.env.SUPABASE_ANON_KEY || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonOk = Boolean(anonKey && !anonKey.includes('YOUR_ANON'));
  const serviceOk = Boolean(serviceKey && !serviceKey.includes('YOUR_SERVICE'));
  return {
    urlConfigured: urlInfo.urlOk,
    urlIssue: urlInfo.urlIssue,
    hasExtraPath: urlInfo.hasExtraPath,
    anonKeyConfigured: anonOk,
    serviceRoleConfigured: serviceOk,
    serviceRoleKeyType: detectKeyType(serviceKey),
    configured: urlInfo.urlOk && serviceOk,
  };
}

export function getSupabaseAdmin(): SupabaseClient | null {
  const urlInfo = normalizeSupabaseUrl();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim().replace(/^['"]|['"]$/g, '');
  if (!urlInfo.urlOk || !urlInfo.origin || !serviceKey || serviceKey.includes('YOUR_SERVICE')) return null;
  const sig = `${urlInfo.origin}|${serviceKey.slice(0, 10)}`;
  if (!cachedClient || cachedEnvSig !== sig) {
    cachedClient = createClient(urlInfo.origin, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
    cachedEnvSig = sig;
    seedCompleted = false;
  }
  return cachedClient;
}

export function mapSettingsRow(row: Record<string, unknown> | null | undefined): SettingsRecord {
  return {
    aiLogoPrice: row ? Number(row.ai_logo_price ?? 9.99) : 9.99,
    templateEditPrice: row ? Number(row.template_edit_price ?? 4.99) : 4.99,
    freeTemplateEditLimit: row ? Number(row.free_template_edit_limit ?? FREE_TEMPLATE_EDIT_LIMIT) : FREE_TEMPLATE_EDIT_LIMIT,
  };
}

export function mapCategoryRow(row: Record<string, unknown>): CategoryRecord {
  return {
    id: Number(row.id),
    name: String(row.name || ''),
    slug: String(row.slug || ''),
    description: String(row.description || ''),
  };
}

export function mapProductRow(row: Record<string, unknown>): ProductRecord & { storageObjectPath?: string | null } {
  return {
    id: Number(row.id),
    categoryId: Number(row.category_id),
    name: String(row.name || ''),
    description: String(row.description || ''),
    price: Number(row.price ?? 0),
    isFree: Boolean(row.is_free),
    imagePath: String(row.image_path || ''),
    storageObjectPath: row.storage_object_path ? String(row.storage_object_path) : null,
    fileFormat: String(row.file_format || 'SVG, AI, PNG'),
    isFeatured: Boolean(row.is_featured),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export function mapUserRow(row: Record<string, unknown>, purchasedProductIds: number[] = []): UserRecord {
  return {
    id: Number(row.id),
    fullName: String(row.full_name || ''),
    email: String(row.email || ''),
    phone: String(row.phone || ''),
    passwordHash: String(row.password_hash || ''),
    role: row.role === 'admin' ? 'admin' : 'customer',
    freeAiLogosUsed: Number(row.free_ai_logos_used ?? 0),
    aiPaidCredits: Number(row.ai_paid_credits ?? 0),
    freeTemplateEditsUsed: Number(row.free_template_edits_used ?? 0),
    templateEditCredits: Number(row.template_edit_credits ?? 0),
    purchasedProductIds,
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export function mapOrderRow(
  row: Record<string, unknown>,
  rawItems?: Array<Record<string, unknown>>
): OrderRecord {
  const itemRows = Array.isArray(rawItems)
    ? rawItems
    : Array.isArray(row.order_items)
    ? (row.order_items as Array<Record<string, unknown>>)
    : [];

  return {
    id: Number(row.id),
    orderNumber: String(row.order_number || ''),
    userId: row.user_id !== null && row.user_id !== undefined ? Number(row.user_id) : null,
    orderType:
      row.order_type === 'ai_credits' || row.order_type === 'template_edits'
        ? row.order_type
        : 'products',
    aiCreditsGranted:
      row.ai_credits_granted !== null && row.ai_credits_granted !== undefined
        ? Number(row.ai_credits_granted)
        : undefined,
    customerName: String(row.customer_name || ''),
    customerEmail: String(row.customer_email || ''),
    customerPhone: String(row.customer_phone || 'N/A'),
    billingNotes: String(row.billing_notes || ''),
    totalAmount: Number(row.total_amount ?? 0),
    paymentMethod: String(row.payment_method || 'sandbox_verified') as OrderRecord['paymentMethod'],
    gateway: String(row.gateway || ''),
    transactionRef: String(row.transaction_ref || ''),
    paymentMode: row.payment_mode === 'sandbox_demo' ? 'sandbox_demo' : 'verified',
    paymentStatus:
      row.payment_status === 'pending' || row.payment_status === 'failed'
        ? row.payment_status
        : 'paid',
    orderStatus: (['pending', 'confirmed', 'completed', 'cancelled'].includes(String(row.order_status))
      ? String(row.order_status)
      : 'confirmed') as OrderRecord['orderStatus'],
    items: itemRows.map(
      (it): OrderItemRecord => ({
        productId: it.product_id !== null && it.product_id !== undefined ? Number(it.product_id) : 0,
        productName: String(it.product_name || ''),
        unitPrice: Number(it.unit_price ?? 0),
        quantity: Number(it.quantity ?? 1),
      })
    ),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export function mapPaymentRow(row: Record<string, unknown>): PaymentRecord {
  return {
    id: Number(row.id),
    orderId: Number(row.order_id),
    userId: row.user_id !== null && row.user_id !== undefined ? Number(row.user_id) : null,
    itemType:
      row.item_type === 'ai_credits' || row.item_type === 'template_edits'
        ? row.item_type
        : 'products',
    amount: Number(row.amount ?? 0),
    currency: String(row.currency || 'USD'),
    gateway: (row.gateway === 'stripe' || row.gateway === 'jazzcash'
      ? row.gateway
      : 'sandbox_verified') as PaymentRecord['gateway'],
    transactionRef: String(row.transaction_ref || ''),
    verificationHash: String(row.verification_hash || ''),
    status: row.status === 'pending' || row.status === 'failed' ? row.status : 'verified',
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export function mapAiDesignRow(row: Record<string, unknown>): AiDesignRecord & { storageObjectPath?: string | null } {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    designType: (['logo', 'digital-art', 'illustration', 'brand-graphic', 'social-media'].includes(
      String(row.design_type)
    )
      ? String(row.design_type)
      : 'logo') as AiDesignRecord['designType'],
    prompt: String(row.prompt || ''),
    editInstruction: row.edit_instruction ? String(row.edit_instruction) : undefined,
    parentDesignId:
      row.parent_design_id !== null && row.parent_design_id !== undefined
        ? Number(row.parent_design_id)
        : null,
    imagePath: String(row.image_path || ''),
    storageObjectPath: row.storage_object_path ? String(row.storage_object_path) : null,
    mimeType: String(row.mime_type || 'image/svg+xml'),
    aspectRatio: String(row.aspect_ratio || '1:1'),
    usedFreeQuota: Boolean(row.used_free_quota),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export function mapMessageRow(row: Record<string, unknown>): MessageRecord {
  return {
    id: Number(row.id),
    name: String(row.name || ''),
    email: String(row.email || ''),
    subject: String(row.subject || ''),
    message: String(row.message || ''),
    isRead: Boolean(row.is_read),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export async function uploadToBucket(
  supabase: SupabaseClient,
  bucket: string,
  objectPath: string,
  data: Buffer,
  contentType: string,
  upsert = true
): Promise<{ objectPath: string; publicUrl: string }> {
  const { error } = await supabase.storage.from(bucket).upload(objectPath, data, {
    contentType,
    upsert,
    cacheControl: '3600',
  });
  if (error) {
    throw new Error(`Supabase Storage upload failed (${bucket}/${objectPath}): ${error.message}`);
  }
  const { data: pub } = supabase.storage.from(bucket).getPublicUrl(objectPath);
  return { objectPath, publicUrl: pub.publicUrl };
}

export async function getSignedUrl(
  supabase: SupabaseClient,
  bucket: string,
  objectPath: string,
  expiresInSeconds = 3600
): Promise<string | null> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(objectPath, expiresInSeconds);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function downloadFromBucket(
  supabase: SupabaseClient,
  bucket: string,
  objectPath: string
): Promise<Buffer | null> {
  const { data, error } = await supabase.storage.from(bucket).download(objectPath);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

export async function deleteFromBucket(
  supabase: SupabaseClient,
  bucket: string,
  objectPath: string
): Promise<void> {
  if (!objectPath) return;
  await supabase.storage.from(bucket).remove([objectPath]);
}

export async function fetchSupabasePurchasedIds(
  supabase: SupabaseClient,
  userId: number
): Promise<number[]> {
  if (userId <= 0) return [];
  const [{ data: unlockedRows }, { data: paidOrders }] = await Promise.all([
    supabase.from('user_purchased_products').select('product_id').eq('user_id', userId),
    supabase
      .from('orders')
      .select('id, order_items(product_id)')
      .eq('user_id', userId)
      .eq('payment_status', 'paid')
      .neq('order_status', 'cancelled'),
  ]);

  const set = new Set<number>();
  for (const r of unlockedRows || []) {
    if (r.product_id) set.add(Number(r.product_id));
  }
  for (const ord of paidOrders || []) {
    const items = Array.isArray((ord as Record<string, unknown>).order_items)
      ? ((ord as Record<string, unknown>).order_items as Array<Record<string, unknown>>)
      : [];
    for (const it of items) {
      if (it.product_id) set.add(Number(it.product_id));
    }
  }
  return Array.from(set);
}

export async function ensureSupabaseSeeded(
  supabase: SupabaseClient,
  seed: LocalSeedInputs
): Promise<void> {
  if (seedCompleted) return;
  if (seedPromise) {
    await seedPromise;
    return;
  }

  seedPromise = (async () => {
    // 1. Settings row
    const { data: settingsRow } = await supabase.from('settings').select('id').eq('id', 1).maybeSingle();
    if (!settingsRow) {
      await supabase.from('settings').upsert(
        {
          id: 1,
          ai_logo_price: 9.99,
          template_edit_price: 4.99,
          free_template_edit_limit: FREE_TEMPLATE_EDIT_LIMIT,
        },
        { onConflict: 'id' }
      );
    }

    // 2. Categories
    const { data: existingCats, error: catErr } = await supabase
      .from('categories')
      .select('*')
      .order('id', { ascending: true });
    if (catErr) throw new Error(`Supabase categories query failed: ${catErr.message}`);

    let categories = (existingCats || []).map((c) => mapCategoryRow(c));
    if (categories.length === 0) {
      const { data: insertedCats, error: insCatErr } = await supabase
        .from('categories')
        .upsert(DEFAULT_CATEGORIES, { onConflict: 'slug' })
        .select('*');
      if (insCatErr) throw new Error(`Supabase categories seed failed: ${insCatErr.message}`);
      categories = (insertedCats || []).map((c) => mapCategoryRow(c));
    }

    // 3. Products
    const { count: prodCount, error: countErr } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true });
    if (countErr) throw new Error(`Supabase products count failed: ${countErr.message}`);
    if ((prodCount ?? 0) > 0) {
      seedCompleted = true;
      return;
    }

    const catIdBySlug = new Map(categories.map((c) => [c.slug, c.id]));

    // Upload curated SVGs to product-images bucket
    const svgUrls = new Map<string, { objectPath: string; publicUrl: string }>();
    for (const spec of seed.curatedSvgSpecs) {
      try {
        const up = await uploadToBucket(
          supabase,
          PRODUCT_IMAGES_BUCKET,
          `curated/${spec.filename}`,
          Buffer.from(spec.content, 'utf8'),
          'image/svg+xml',
          true
        );
        svgUrls.set(spec.filename, up);
      } catch {
        // Fallback to local path if bucket upload fails temporarily
      }
    }

    const rowsToInsert: Array<Record<string, unknown>> = [];
    for (const feat of seed.featuredProducts) {
      const categoryId = catIdBySlug.get(feat.categorySlug);
      if (!categoryId) continue;
      const basename = path.basename(feat.localImageRelPath);
      const localFull = path.resolve(seed.rootDir, feat.localImageRelPath.replace(/^\/+/, ''));
      let imagePath = `/uploads/featured/${basename}`;
      let storageObjectPath: string | null = null;
      if (fs.existsSync(localFull)) {
        try {
          const up = await uploadToBucket(
            supabase,
            PRODUCT_IMAGES_BUCKET,
            `featured/${basename}`,
            fs.readFileSync(localFull),
            'image/jpeg',
            true
          );
          imagePath = up.publicUrl;
          storageObjectPath = up.objectPath;
        } catch {
          // Keep local static fallback path
        }
      }
      rowsToInsert.push({
        category_id: categoryId,
        name: feat.name,
        description: feat.description,
        price: feat.isFree ? 0 : feat.price,
        is_free: feat.isFree,
        image_path: imagePath,
        storage_object_path: storageObjectPath,
        file_format: feat.fileFormat,
        is_featured: feat.isFeatured,
      });
    }

    for (const cur of seed.curatedProducts) {
      const categoryId = catIdBySlug.get(cur.categorySlug);
      if (!categoryId) continue;
      const up = svgUrls.get(cur.svgFilename);
      rowsToInsert.push({
        category_id: categoryId,
        name: cur.name,
        description: cur.description,
        price: cur.isFree ? 0 : cur.price,
        is_free: cur.isFree,
        image_path: up ? up.publicUrl : `/uploads/curated/${cur.svgFilename}`,
        storage_object_path: up ? up.objectPath : null,
        file_format: cur.fileFormat,
        is_featured: cur.isFeatured,
      });
    }

    if (rowsToInsert.length > 0) {
      const { error: insProdErr } = await supabase.from('products').insert(rowsToInsert);
      if (insProdErr) throw new Error(`Supabase products seed failed: ${insProdErr.message}`);
    }

    seedCompleted = true;
  })();

  try {
    await seedPromise;
  } finally {
    seedPromise = null;
  }
}

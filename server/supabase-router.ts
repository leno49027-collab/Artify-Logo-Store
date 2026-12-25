import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import type multer from 'multer';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { GoogleGenAI } from '@google/genai';
import {
  FREE_TEMPLATE_EDIT_LIMIT,
  resolveUploadDiskPath,
  type LocalSeedInputs,
  type OrderItemRecord,
  type UserRecord,
} from './store.ts';
import {
  AI_DESIGNS_BUCKET,
  CUSTOMER_LOGOS_BUCKET,
  PRODUCT_IMAGES_BUCKET,
  deleteFromBucket,
  downloadFromBucket,
  ensureSupabaseSeeded,
  fetchSupabasePurchasedIds,
  getSignedUrl,
  getSupabaseAdmin,
  getSupabaseStatus,
  mapAiDesignRow,
  mapCategoryRow,
  mapMessageRow,
  mapOrderRow,
  mapPaymentRow,
  mapProductRow,
  mapSettingsRow,
  mapUserRow,
  normalizeSupabaseUrl,
  uploadToBucket,
} from './supabase.ts';

interface TokenPayload {
  userId: number;
  email: string;
  fullName: string;
  role: 'customer' | 'admin';
  exp: number;
}

interface PaymentIntentPayload {
  userId: number | null;
  itemType: 'products' | 'ai_credits' | 'template_edits';
  items: Array<{ productId: number; quantity: number }>;
  creditCount: number;
  amount: number;
  gateway: 'stripe' | 'jazzcash' | 'sandbox_verified';
  nonce: string;
  exp: number;
}

interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

export interface SupabaseRouterDeps {
  seedInputs: LocalSeedInputs;
  sessionSecret: string;
  configuredAdminEmail: string;
  textModel: string;
  upload: multer.Multer;
  allowedUploadMimes: Record<string, string>;
  hashPassword: (password: string) => string;
  verifyPassword: (password: string, stored: string) => boolean;
  signToken: (payload: Omit<TokenPayload, 'exp'>) => string;
  signPaymentIntent: (payload: Omit<PaymentIntentPayload, 'exp' | 'nonce'>) => string;
  verifyPaymentIntent: (token: string) => PaymentIntentPayload | null;
  getMimeFromExt: (filePath: string) => string;
  getGeminiClient: () => GoogleGenAI | null;
}

function buildSafeUser(user: UserRecord, freeEditLimit = FREE_TEMPLATE_EDIT_LIMIT) {
  return {
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    freeAiLogosUsed: user.freeAiLogosUsed || 0,
    freeAiRemaining: Math.max(0, 1 - (user.freeAiLogosUsed || 0)),
    aiPaidCredits: user.aiPaidCredits || 0,
    freeTemplateEditsUsed: user.freeTemplateEditsUsed || 0,
    freeTemplateEditsRemaining: Math.max(0, freeEditLimit - (user.freeTemplateEditsUsed || 0)),
    templateEditCredits: user.templateEditCredits || 0,
    purchasedProductIds: user.purchasedProductIds || [],
  };
}

function asyncHandler(fn: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<void>) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    void fn(req, res, next).catch(next);
  };
}

async function fetchSettings(supabase: SupabaseClient) {
  const { data } = await supabase.from('settings').select('*').eq('id', 1).maybeSingle();
  return mapSettingsRow(data);
}

async function fetchUserById(supabase: SupabaseClient, userId: number): Promise<UserRecord | null> {
  if (userId <= 0) return null;
  const { data, error } = await supabase.from('users').select('*').eq('id', userId).maybeSingle();
  if (error || !data) return null;
  const purchased = await fetchSupabasePurchasedIds(supabase, userId);
  return mapUserRow(data, purchased);
}

async function ensureAdminDbUser(supabase: SupabaseClient, auth: TokenPayload): Promise<UserRecord | null> {
  if (auth.userId > 0) return fetchUserById(supabase, auth.userId);
  const { data: existingAdmin } = await supabase
    .from('users')
    .select('*')
    .eq('role', 'admin')
    .limit(1)
    .maybeSingle();
  if (existingAdmin) {
    const purchased = await fetchSupabasePurchasedIds(supabase, Number(existingAdmin.id));
    return mapUserRow(existingAdmin, purchased);
  }
  const { data: inserted } = await supabase
    .from('users')
    .insert({
      full_name: auth.fullName || 'Artify Admin',
      email: (auth.email || 'admin@artify.local').trim().toLowerCase(),
      phone: '',
      password_hash: '',
      role: 'admin',
    })
    .select('*')
    .single();
  return inserted ? mapUserRow(inserted, []) : null;
}

async function getQuota(supabase: SupabaseClient, auth: TokenPayload) {
  const settings = await fetchSettings(supabase);
  const freeEditLimit = settings.freeTemplateEditLimit ?? FREE_TEMPLATE_EDIT_LIMIT;
  if (auth.userId === 0 && auth.role === 'admin') {
    return {
      freeAiLogosUsed: 0,
      freeRemaining: 1,
      aiPaidCredits: 999,
      aiLogoPrice: settings.aiLogoPrice,
      freeTemplateEditsUsed: 0,
      freeTemplateEditsRemaining: freeEditLimit,
      templateEditCredits: 999,
      templateEditPrice: settings.templateEditPrice,
    };
  }
  const user = await fetchUserById(supabase, auth.userId);
  return {
    freeAiLogosUsed: user?.freeAiLogosUsed ?? 0,
    freeRemaining: Math.max(0, 1 - (user?.freeAiLogosUsed ?? 0)),
    aiPaidCredits: user?.aiPaidCredits ?? 0,
    aiLogoPrice: settings.aiLogoPrice,
    freeTemplateEditsUsed: user?.freeTemplateEditsUsed ?? 0,
    freeTemplateEditsRemaining: Math.max(0, freeEditLimit - (user?.freeTemplateEditsUsed ?? 0)),
    templateEditCredits: user?.templateEditCredits ?? 0,
    templateEditPrice: settings.templateEditPrice,
  };
}

export function createSupabaseRouter(deps: SupabaseRouterDeps): express.Router {
  const router = express.Router();

  const useSb = async (next: NextFunction): Promise<SupabaseClient | null> => {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      next();
      return null;
    }
    await ensureSupabaseSeeded(supabase, deps.seedInputs);
    return supabase;
  };

  const requireAuthSb = (req: AuthedRequest, res: Response): boolean => {
    if (!req.auth) {
      res.status(401).json({ ok: false, message: 'Authentication required. Please sign in or create an account.' });
      return false;
    }
    return true;
  };

  const requireAdminSb = (req: AuthedRequest, res: Response): boolean => {
    if (!req.auth || req.auth.role !== 'admin') {
      res.status(403).json({ ok: false, message: 'Administrator access required.' });
      return false;
    }
    return true;
  };

  // Status
  router.get(
    '/api/status',
    asyncHandler(async (req, res, next) => {
      const sb = getSupabaseAdmin();
      if (!sb) {
        next();
        return;
      }
      try {
        await ensureSupabaseSeeded(sb, deps.seedInputs);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        res.status(200).json({
          ok: true,
          databaseMode: 'supabase_error',
          supabaseConfigured: true,
          supabaseConnected: false,
          supabaseError: msg,
          supabaseStatus: getSupabaseStatus(),
          hasAdmin: false,
          primaryAdminEmail: '',
          envAdminConfigured: Boolean((process.env.ADMIN_PASSCODE || '').trim()),
          aiConfigured: deps.getGeminiClient() !== null,
          logoCreatorMode: 'browser_svg_canvas',
          aiLogoPrice: 9.99,
          templateEditPrice: 4.99,
          stripeConfigured: Boolean((process.env.STRIPE_SECRET_KEY || '').trim()),
          jazzCashConfigured: Boolean(
            (process.env.JAZZCASH_MERCHANT_ID || '').trim() &&
              (process.env.JAZZCASH_PASSWORD || '').trim() &&
              (process.env.JAZZCASH_INTEGRITY_SALT || '').trim()
          ),
          user: null,
        });
        return;
      }

      const [settings, { count: adminCount }] = await Promise.all([
        fetchSettings(sb),
        sb.from('users').select('id', { count: 'exact', head: true }).eq('role', 'admin'),
      ]);

      let safeUser = null;
      if (req.auth) {
        if (req.auth.userId === 0 && req.auth.role === 'admin') {
          const { data: prodIds } = await sb.from('products').select('id');
          safeUser = {
            userId: 0,
            email: req.auth.email,
            fullName: req.auth.fullName,
            role: 'admin',
            freeAiLogosUsed: 0,
            freeAiRemaining: 1,
            aiPaidCredits: 999,
            freeTemplateEditsUsed: 0,
            freeTemplateEditsRemaining: settings.freeTemplateEditLimit,
            templateEditCredits: 999,
            purchasedProductIds: (prodIds || []).map((p) => Number(p.id)),
          };
        } else {
          const dbUser = await fetchUserById(sb, req.auth.userId);
          safeUser = dbUser ? buildSafeUser(dbUser, settings.freeTemplateEditLimit) : null;
        }
      }

      res.json({
        ok: true,
        databaseMode: 'supabase',
        supabaseConfigured: true,
        supabaseStatus: getSupabaseStatus(),
        hasAdmin: (adminCount ?? 0) > 0,
        primaryAdminEmail: '',
        envAdminConfigured: Boolean((process.env.ADMIN_PASSCODE || '').trim()),
        aiConfigured: deps.getGeminiClient() !== null,
        logoCreatorMode: 'browser_svg_canvas',
        aiLogoPrice: settings.aiLogoPrice,
        templateEditPrice: settings.templateEditPrice,
        stripeConfigured: Boolean((process.env.STRIPE_SECRET_KEY || '').trim()),
        jazzCashConfigured: Boolean(
          (process.env.JAZZCASH_MERCHANT_ID || '').trim() &&
            (process.env.JAZZCASH_PASSWORD || '').trim() &&
            (process.env.JAZZCASH_INTEGRITY_SALT || '').trim()
        ),
        user: safeUser,
      });
    })
  );

  // Categories
  router.get(
    '/api/categories',
    asyncHandler(async (_req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      const [{ data: catRows, error: catErr }, { data: prodRows, error: prodErr }] = await Promise.all([
        sb.from('categories').select('*').order('id', { ascending: true }),
        sb.from('products').select('id, category_id, is_free'),
      ]);
      if (catErr || prodErr) {
        res.status(500).json({ ok: false, message: catErr?.message || prodErr?.message || 'Failed to load categories.' });
        return;
      }
      const categories = (catRows || []).map((c) => {
        const mapped = mapCategoryRow(c);
        const catProds = (prodRows || []).filter((p) => Number(p.category_id) === mapped.id);
        return {
          ...mapped,
          productCount: catProds.length,
          freeCount: catProds.filter((p) => Boolean(p.is_free)).length,
          premiumCount: catProds.filter((p) => !Boolean(p.is_free)).length,
        };
      });
      res.json({ ok: true, categories });
    })
  );

  // Products
  router.get(
    '/api/products',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      const q = String(req.query.q || '').trim().toLowerCase();
      const categorySlug = String(req.query.category || '').trim().toLowerCase();
      const tier = String(req.query.tier || 'all').trim().toLowerCase();

      const [{ data: catRows, error: catErr }, { data: prodRows, error: prodErr }, unlockedIds] = await Promise.all([
        sb.from('categories').select('*'),
        sb.from('products').select('*'),
        req.auth && req.auth.userId > 0 ? fetchSupabasePurchasedIds(sb, req.auth.userId) : Promise.resolve<number[]>([]),
      ]);
      if (catErr || prodErr) {
        res.status(500).json({ ok: false, message: catErr?.message || prodErr?.message || 'Failed to load products.' });
        return;
      }
      const catMap = new Map((catRows || []).map((c) => [Number(c.id), mapCategoryRow(c)]));
      const unlockedSet = new Set(unlockedIds);

      let items = (prodRows || []).map((row) => {
        const p = mapProductRow(row);
        const cat = catMap.get(p.categoryId);
        return {
          ...p,
          categoryName: cat?.name || 'Uncategorized',
          categorySlug: cat?.slug || 'uncategorized',
          isUnlocked: p.isFree || req.auth?.role === 'admin' || unlockedSet.has(p.id),
        };
      });

      if (categorySlug && categorySlug !== 'all') items = items.filter((p) => p.categorySlug === categorySlug);
      if (tier === 'free') items = items.filter((p) => p.isFree);
      else if (tier === 'premium') items = items.filter((p) => !p.isFree);
      if (q) {
        items = items.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.categoryName.toLowerCase().includes(q)
        );
      }

      items.sort((a, b) => {
        if (a.isFree !== b.isFree) return a.isFree ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || a.id - b.id;
      });
      res.json({ ok: true, products: items });
    })
  );

  // Single Product
  router.get(
    '/api/products/:id',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ ok: false, message: 'Invalid product ID.' });
        return;
      }
      const { data: prodRow } = await sb.from('products').select('*').eq('id', id).maybeSingle();
      if (!prodRow) {
        res.status(404).json({ ok: false, message: 'Product not found.' });
        return;
      }
      const product = mapProductRow(prodRow);
      const [{ data: catRow }, { data: relRows }, unlockedIds] = await Promise.all([
        sb.from('categories').select('*').eq('id', product.categoryId).maybeSingle(),
        sb.from('products').select('*').eq('category_id', product.categoryId).neq('id', product.id),
        req.auth && req.auth.userId > 0 ? fetchSupabasePurchasedIds(sb, req.auth.userId) : Promise.resolve<number[]>([]),
      ]);
      const cat = catRow ? mapCategoryRow(catRow) : null;
      const unlockedSet = new Set(unlockedIds);
      const isOwned = (pid: number, isFree: boolean) => isFree || req.auth?.role === 'admin' || unlockedSet.has(pid);

      const related = (relRows || [])
        .map((r) => mapProductRow(r))
        .sort((a, b) => (a.isFree !== b.isFree ? (a.isFree ? -1 : 1) : a.id - b.id))
        .slice(0, 3)
        .map((p) => ({
          ...p,
          categoryName: cat?.name || 'Uncategorized',
          categorySlug: cat?.slug || 'uncategorized',
          isUnlocked: isOwned(p.id, p.isFree),
        }));

      res.json({
        ok: true,
        product: {
          ...product,
          categoryName: cat?.name || 'Uncategorized',
          categorySlug: cat?.slug || 'uncategorized',
          isUnlocked: isOwned(product.id, product.isFree),
        },
        related,
      });
    })
  );

  // Download Product
  router.get(
    '/api/products/:id/download',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      const id = Number(req.params.id);
      const { data: prodRow } = await sb.from('products').select('*').eq('id', id).maybeSingle();
      if (!prodRow) {
        res.status(404).json({ ok: false, message: 'Product not found.' });
        return;
      }
      const product = mapProductRow(prodRow);
      if (!product.isFree) {
        if (!req.auth) {
          res.status(403).json({
            ok: false,
            requiresPayment: true,
            message: 'Payment verification required before downloading this Premium product.',
          });
          return;
        }
        if (req.auth.role !== 'admin') {
          const unlocked = await fetchSupabasePurchasedIds(sb, req.auth.userId);
          if (!unlocked.includes(product.id)) {
            res.status(403).json({
              ok: false,
              requiresPayment: true,
              message: 'Payment verification required before downloading this Premium product.',
            });
            return;
          }
        }
      }

      let buf: Buffer | null = null;
      let ext = '.jpg';
      let mime = 'image/jpeg';

      if (product.storageObjectPath) {
        buf = await downloadFromBucket(sb, PRODUCT_IMAGES_BUCKET, product.storageObjectPath);
        ext = path.extname(product.storageObjectPath) || '.jpg';
        mime = deps.getMimeFromExt(product.storageObjectPath);
      }
      if (!buf) {
        const diskPath = resolveUploadDiskPath(product.imagePath);
        if (diskPath) {
          buf = fs.readFileSync(diskPath);
          ext = path.extname(diskPath) || '.jpg';
          mime = deps.getMimeFromExt(diskPath);
        } else if (/^https?:\/\//i.test(product.imagePath)) {
          try {
            const targetUrl = new URL(product.imagePath);
            const urlInfo = normalizeSupabaseUrl();
            const allowedHost = urlInfo.origin ? new URL(urlInfo.origin).host : '';
            if (allowedHost && targetUrl.protocol === 'https:' && targetUrl.host === allowedHost) {
              const rr = await fetch(targetUrl.toString());
              if (rr.ok) {
                buf = Buffer.from(await rr.arrayBuffer());
                const cleanUrl = targetUrl.pathname;
                ext = path.extname(cleanUrl) || '.jpg';
                mime = rr.headers.get('content-type') || deps.getMimeFromExt(cleanUrl);
              }
            }
          } catch {
            // Invalid URL; leave buf null
          }
        }
      }
      if (!buf) {
        res.status(404).json({ ok: false, message: 'Artwork file not found in Supabase Storage.' });
        return;
      }

      const safeBase = product.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `design-${product.id}`;
      res.setHeader('Content-Type', mime);
      res.setHeader('Content-Disposition', `attachment; filename="${safeBase}${ext}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).send(buf);
    })
  );

  // Auth Register / Login / Me
  router.post(
    '/api/auth/register',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      const fullName = String(req.body.fullName || '').trim();
      const email = String(req.body.email || '').trim().toLowerCase();
      const phone = String(req.body.phone || '').trim();
      const password = String(req.body.password || '');

      if (!fullName || !email.includes('@') || password.length < 6) {
        res.status(400).json({ ok: false, message: 'Enter your name, a valid email, and a password of at least 6 characters.' });
        return;
      }
      if (deps.configuredAdminEmail && email === deps.configuredAdminEmail) {
        res.status(403).json({ ok: false, message: 'This email is reserved for the Primary Admin account.' });
        return;
      }
      const { data: existing } = await sb.from('users').select('id').ilike('email', email).maybeSingle();
      if (existing) {
        res.status(409).json({ ok: false, message: 'An account with this email already exists.' });
        return;
      }
      const { data: inserted, error } = await sb
        .from('users')
        .insert({
          full_name: fullName,
          email,
          phone,
          password_hash: deps.hashPassword(password),
          role: 'customer',
        })
        .select('*')
        .single();
      if (error || !inserted) {
        res.status(500).json({ ok: false, message: error?.message || 'Registration failed.' });
        return;
      }
      const user = mapUserRow(inserted, []);
      res.status(201).json({
        ok: true,
        token: deps.signToken({ userId: user.id, email: user.email, fullName: user.fullName, role: 'customer' }),
        user: buildSafeUser(user),
      });
    })
  );

  router.post(
    '/api/auth/login',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      const email = String(req.body.email || '').trim().toLowerCase();
      const password = String(req.body.password || '');
      const { data: userRow } = await sb.from('users').select('*').ilike('email', email).maybeSingle();
      if (!userRow || !userRow.password_hash || !deps.verifyPassword(password, String(userRow.password_hash))) {
        res.status(401).json({ ok: false, message: 'Invalid email or password.' });
        return;
      }
      const purchased = await fetchSupabasePurchasedIds(sb, Number(userRow.id));
      const user = mapUserRow(userRow, purchased);
      res.json({
        ok: true,
        token: deps.signToken({ userId: user.id, email: user.email, fullName: user.fullName, role: user.role }),
        user: buildSafeUser(user),
      });
    })
  );

  router.get(
    '/api/auth/me',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAuthSb(req, res)) return;
      const settings = await fetchSettings(sb);
      if (req.auth!.userId === 0 && req.auth!.role === 'admin') {
        const { data: prodIds } = await sb.from('products').select('id');
        res.json({
          ok: true,
          user: {
            userId: 0,
            email: req.auth!.email,
            fullName: req.auth!.fullName,
            role: 'admin',
            freeAiLogosUsed: 0,
            freeAiRemaining: 1,
            aiPaidCredits: 999,
            freeTemplateEditsUsed: 0,
            freeTemplateEditsRemaining: settings.freeTemplateEditLimit,
            templateEditCredits: 999,
            purchasedProductIds: (prodIds || []).map((p) => Number(p.id)),
          },
        });
        return;
      }
      const user = await fetchUserById(sb, req.auth!.userId);
      if (!user) {
        res.status(404).json({ ok: false, message: 'User account not found.' });
        return;
      }
      res.json({ ok: true, user: buildSafeUser(user, settings.freeTemplateEditLimit) });
    })
  );

  // Admin Setup & Login
  router.post(
    '/api/admin/setup',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if ((process.env.ADMIN_PASSCODE || '').trim()) {
        res.status(403).json({ ok: false, message: 'Admin passcode is managed by environment secrets.' });
        return;
      }
      const { count } = await sb.from('users').select('id', { count: 'exact', head: true }).eq('role', 'admin');
      if ((count ?? 0) > 0) {
        res.status(403).json({ ok: false, message: 'Primary Admin account has already been claimed.' });
        return;
      }
      const fullName = String(req.body.fullName || 'Artify Owner').trim();
      const email = String(req.body.email || deps.configuredAdminEmail).trim().toLowerCase();
      const password = String(req.body.password || '');
      const repeatPassword = String(req.body.repeatPassword || '');
      if (!email.includes('@') || !fullName || password.length < 8 || password !== repeatPassword) {
        res.status(400).json({ ok: false, message: 'Provide valid admin name, email, and matching 8+ character passwords.' });
        return;
      }
      const { data: inserted, error } = await sb
        .from('users')
        .insert({ full_name: fullName, email, phone: '', password_hash: deps.hashPassword(password), role: 'admin' })
        .select('*')
        .single();
      if (error || !inserted) {
        res.status(400).json({ ok: false, message: error?.message || 'Unable to create admin.' });
        return;
      }
      const admin = mapUserRow(inserted, []);
      res.status(201).json({
        ok: true,
        token: deps.signToken({ userId: admin.id, email: admin.email, fullName: admin.fullName, role: 'admin' }),
        user: buildSafeUser(admin),
      });
    })
  );

  router.post(
    '/api/admin/login',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      const email = String(req.body.email || '').trim().toLowerCase();
      const password = String(req.body.password || '');
      const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
      if (deps.configuredAdminEmail && email && email !== deps.configuredAdminEmail) {
        res.status(403).json({
          ok: false,
          message: 'Unauthorized admin email. Only the primary owner can sign in as admin.',
        });
        return;
      }
      if (envPasscode) {
        const effectiveEmail = email || deps.configuredAdminEmail;
        if (effectiveEmail && password) {
          const a = Buffer.from(password);
          const b = Buffer.from(envPasscode);
          if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
            const { data: prodIds } = await sb.from('products').select('id');
            const settings = await fetchSettings(sb);
            res.json({
              ok: true,
              token: deps.signToken({ userId: 0, email: effectiveEmail, fullName: 'Artify Admin', role: 'admin' }),
              user: {
                userId: 0,
                email: effectiveEmail,
                fullName: 'Artify Admin',
                role: 'admin',
                freeAiLogosUsed: 0,
                freeAiRemaining: 1,
                aiPaidCredits: 999,
                freeTemplateEditsUsed: 0,
                freeTemplateEditsRemaining: settings.freeTemplateEditLimit,
                templateEditCredits: 999,
                purchasedProductIds: (prodIds || []).map((p) => Number(p.id)),
              },
            });
            return;
          }
        }
        res.status(401).json({ ok: false, message: 'Invalid admin email or password.' });
        return;
      }
      const { data: adminRow } = await sb.from('users').select('*').eq('role', 'admin').limit(1).maybeSingle();
      if (
        !adminRow ||
        !email ||
        email !== String(adminRow.email).toLowerCase() ||
        (deps.configuredAdminEmail && email !== deps.configuredAdminEmail) ||
        !adminRow.password_hash ||
        !deps.verifyPassword(password, String(adminRow.password_hash))
      ) {
        res.status(401).json({ ok: false, message: 'Invalid admin email or password.' });
        return;
      }
      const purchased = await fetchSupabasePurchasedIds(sb, Number(adminRow.id));
      const admin = mapUserRow(adminRow, purchased);
      res.json({
        ok: true,
        token: deps.signToken({ userId: admin.id, email: admin.email, fullName: admin.fullName, role: 'admin' }),
        user: buildSafeUser(admin),
      });
    })
  );

  // Payments & Orders
  router.post(
    '/api/payments/create-intent',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      const itemType: 'products' | 'ai_credits' | 'template_edits' =
        req.body.itemType === 'ai_credits'
          ? 'ai_credits'
          : req.body.itemType === 'template_edits'
          ? 'template_edits'
          : 'products';
      const gatewayRaw = String(req.body.paymentMethod || 'sandbox_verified');
      const gateway: 'stripe' | 'jazzcash' | 'sandbox_verified' =
        gatewayRaw === 'stripe' ? 'stripe' : gatewayRaw === 'jazzcash' ? 'jazzcash' : 'sandbox_verified';
      const settings = await fetchSettings(sb);

      if (itemType === 'ai_credits' || itemType === 'template_edits') {
        if (!requireAuthSb(req, res)) return;
        const creditCount = Math.max(1, Math.min(20, Math.floor(Number(req.body.creditCount) || 1)));
        const unitPrice = itemType === 'template_edits' ? settings.templateEditPrice : settings.aiLogoPrice;
        const amount = Number((unitPrice * creditCount).toFixed(2));
        res.json({
          ok: true,
          intentToken: deps.signPaymentIntent({ userId: req.auth!.userId, itemType, items: [], creditCount, amount, gateway }),
          amount,
          creditCount,
          unitPrice,
          gateway,
          stripeConfigured: Boolean((process.env.STRIPE_SECRET_KEY || '').trim()),
          jazzCashConfigured: Boolean((process.env.JAZZCASH_MERCHANT_ID || '').trim()),
        });
        return;
      }

      const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
      const ids = rawItems.map((r: { productId?: unknown }) => Number(r.productId)).filter((n: number) => Number.isFinite(n) && n > 0);
      if (!ids.length) {
        res.status(400).json({ ok: false, message: 'No valid products found in checkout.' });
        return;
      }
      const { data: prodRows } = await sb.from('products').select('*').in('id', ids);
      const prodMap = new Map((prodRows || []).map((r) => [Number(r.id), mapProductRow(r)]));
      const normalized: Array<{ productId: number; quantity: number }> = [];
      let amount = 0;
      for (const raw of rawItems) {
        const prod = prodMap.get(Number(raw.productId));
        const qty = Math.max(1, Math.min(20, Number(raw.quantity) || 1));
        if (prod) {
          normalized.push({ productId: prod.id, quantity: qty });
          amount += (prod.isFree ? 0 : prod.price) * qty;
        }
      }
      if (!normalized.length) {
        res.status(400).json({ ok: false, message: 'No valid products found in checkout.' });
        return;
      }
      amount = Number(amount.toFixed(2));
      res.json({
        ok: true,
        intentToken: deps.signPaymentIntent({
          userId: req.auth?.userId ?? null,
          itemType: 'products',
          items: normalized,
          creditCount: 0,
          amount,
          gateway,
        }),
        amount,
        gateway,
        stripeConfigured: Boolean((process.env.STRIPE_SECRET_KEY || '').trim()),
        jazzCashConfigured: Boolean((process.env.JAZZCASH_MERCHANT_ID || '').trim()),
      });
    })
  );

  router.post(
    '/api/payments/verify',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      const intent = deps.verifyPaymentIntent(String(req.body.intentToken || ''));
      if (!intent) {
        res.status(400).json({ ok: false, message: 'Invalid or expired payment verification token.' });
        return;
      }
      if (intent.userId !== null && (!req.auth || req.auth.userId !== intent.userId)) {
        res.status(403).json({ ok: false, message: 'Payment intent does not belong to the signed-in account.' });
        return;
      }
      const customerName = String(req.body.customerName || req.auth?.fullName || '').trim();
      const customerEmail = String(req.body.customerEmail || req.auth?.email || '').trim();
      const customerPhone = String(req.body.customerPhone || '').trim();
      const billingNotes = String(req.body.billingNotes || '').trim();
      if (!customerName || !customerEmail.includes('@')) {
        res.status(400).json({ ok: false, message: 'Valid customer name and email are required.' });
        return;
      }

      const settings = await fetchSettings(sb);
      const orderItems: OrderItemRecord[] = [];
      let verifiedAmount = 0;

      if (intent.itemType === 'ai_credits') {
        verifiedAmount = Number((settings.aiLogoPrice * intent.creditCount).toFixed(2));
        orderItems.push({ productId: 0, productName: `Custom Logo Credit Pack (${intent.creditCount}x)`, unitPrice: settings.aiLogoPrice, quantity: intent.creditCount });
      } else if (intent.itemType === 'template_edits') {
        verifiedAmount = Number((settings.templateEditPrice * intent.creditCount).toFixed(2));
        orderItems.push({ productId: 0, productName: `Premium Template Brand Edit Pack (${intent.creditCount}x)`, unitPrice: settings.templateEditPrice, quantity: intent.creditCount });
      } else {
        const ids = intent.items.map((it) => it.productId).filter((pid) => pid > 0);
        const { data: prodRows } = await sb.from('products').select('*').in('id', ids);
        const prodMap = new Map((prodRows || []).map((r) => [Number(r.id), mapProductRow(r)]));
        for (const it of intent.items) {
          const prod = prodMap.get(it.productId);
          if (prod) {
            const unitPrice = prod.isFree ? 0 : prod.price;
            orderItems.push({ productId: prod.id, productName: prod.name, unitPrice, quantity: it.quantity });
            verifiedAmount += unitPrice * it.quantity;
          }
        }
        verifiedAmount = Number(verifiedAmount.toFixed(2));
      }

      const stripeSessionId = String(req.body.stripeSessionId || '').trim();
      const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
      if (intent.gateway === 'stripe' && stripeKey && stripeSessionId) {
        try {
          const stripeRes = await fetch(
            `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(stripeSessionId)}`,
            { headers: { Authorization: `Bearer ${stripeKey}` } }
          );
          const stripeJson = (await stripeRes.json()) as { payment_status?: string };
          if (!stripeRes.ok || stripeJson.payment_status !== 'paid') {
            res.status(402).json({ ok: false, message: 'Stripe payment could not be verified as paid.' });
            return;
          }
        } catch {
          res.status(502).json({ ok: false, message: 'Unable to reach Stripe verification API.' });
          return;
        }
      }

      if (Math.abs(verifiedAmount - intent.amount) > 0.01) {
        res.status(409).json({
          ok: false,
          message: 'Catalog pricing changed during checkout. Please refresh and try again.',
        });
        return;
      }

      const orderNumber = `ART-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const prefix =
        intent.gateway === 'stripe' ? 'STR-VER-' : intent.gateway === 'jazzcash' ? 'JC-VER-' : 'PAY-VER-';
      const txRef = `${prefix}${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const verificationHash = crypto.createHmac('sha256', deps.sessionSecret).update(`${orderNumber}:${txRef}:${verifiedAmount}`).digest('hex').slice(0, 24);
      const dbUserId = req.auth && req.auth.userId > 0 ? req.auth.userId : null;

      const { data: orderRow, error: orderErr } = await sb
        .from('orders')
        .insert({
          order_number: orderNumber,
          user_id: dbUserId,
          order_type: intent.itemType,
          ai_credits_granted: intent.itemType === 'ai_credits' ? intent.creditCount : null,
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone || 'N/A',
          billing_notes: billingNotes,
          total_amount: verifiedAmount,
          payment_method: intent.gateway,
          gateway: 'Artify Verified Checkout',
          transaction_ref: txRef,
          payment_mode: 'verified',
          payment_status: 'paid',
          order_status: 'confirmed',
        })
        .select('*')
        .single();

      if (orderErr || !orderRow) {
        res.status(500).json({ ok: false, message: orderErr?.message || 'Failed to record order.' });
        return;
      }

      const orderId = Number(orderRow.id);
      const [{ data: insertedItems }, { data: paymentRow }] = await Promise.all([
        sb
          .from('order_items')
          .insert(
            orderItems.map((it) => ({
              order_id: orderId,
              product_id: it.productId > 0 ? it.productId : null,
              product_name: it.productName,
              unit_price: it.unitPrice,
              quantity: it.quantity,
            }))
          )
          .select('*'),
        sb
          .from('payments')
          .insert({
            order_id: orderId,
            user_id: dbUserId,
            item_type: intent.itemType,
            amount: verifiedAmount,
            currency: 'USD',
            gateway: intent.gateway,
            transaction_ref: txRef,
            verification_hash: verificationHash,
            status: 'verified',
          })
          .select('*')
          .single(),
      ]);

      let updatedSafeUser = null;
      if (dbUserId) {
        const dbUser = await fetchUserById(sb, dbUserId);
        if (dbUser) {
          if (intent.itemType === 'ai_credits') {
            await sb.from('users').update({ ai_paid_credits: (dbUser.aiPaidCredits || 0) + intent.creditCount }).eq('id', dbUserId);
          } else if (intent.itemType === 'template_edits') {
            await sb.from('users').update({ template_edit_credits: (dbUser.templateEditCredits || 0) + intent.creditCount }).eq('id', dbUserId);
          } else {
            const unlocks = orderItems.filter((i) => i.productId > 0).map((i) => ({ user_id: dbUserId, product_id: i.productId, order_id: orderId }));
            if (unlocks.length) await sb.from('user_purchased_products').upsert(unlocks, { onConflict: 'user_id,product_id' });
          }
          const refreshed = await fetchUserById(sb, dbUserId);
          updatedSafeUser = refreshed ? buildSafeUser(refreshed, settings.freeTemplateEditLimit) : null;
        }
      }

      res.status(201).json({
        ok: true,
        order: mapOrderRow(orderRow, insertedItems || []),
        payment: paymentRow ? mapPaymentRow(paymentRow) : null,
        user: updatedSafeUser,
      });
    })
  );

  router.post(
    '/api/orders',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      const customerName = String(req.body.customerName || '').trim();
      const customerEmail = String(req.body.customerEmail || '').trim();
      const customerPhone = String(req.body.customerPhone || '').trim();
      const billingNotes = String(req.body.billingNotes || '').trim();
      const paymentMethod = req.body.paymentMethod === 'manual_invoice' ? 'manual_invoice' : 'jazzcash_sandbox';
      const rawItems = Array.isArray(req.body.items) ? req.body.items : [];

      if (!customerName || !customerEmail.includes('@') || !customerPhone || rawItems.length === 0) {
        res.status(400).json({ ok: false, message: 'Complete customer details and at least one cart item are required.' });
        return;
      }

      const ids = rawItems.map((r: { productId?: unknown }) => Number(r.productId)).filter((n: number) => Number.isFinite(n) && n > 0);
      if (!ids.length) {
        res.status(400).json({ ok: false, message: 'No valid products found in cart.' });
        return;
      }

      const { data: prodRows } = await sb.from('products').select('*').in('id', ids);
      const prodMap = new Map((prodRows || []).map((r) => [Number(r.id), mapProductRow(r)]));
      const orderItems: OrderItemRecord[] = [];
      let totalAmount = 0;

      for (const item of rawItems) {
        const product = prodMap.get(Number(item.productId));
        const qty = Math.max(1, Math.min(20, Number(item.quantity) || 1));
        if (product) {
          const unitPrice = product.isFree ? 0 : product.price;
          orderItems.push({ productId: product.id, productName: product.name, unitPrice, quantity: qty });
          totalAmount += unitPrice * qty;
        }
      }

      if (!orderItems.length) {
        res.status(400).json({ ok: false, message: 'No valid products found in cart.' });
        return;
      }

      const orderNumber = `ART-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const txRef = `${paymentMethod === 'jazzcash_sandbox' ? 'JC-DEMO-' : 'INV-DEMO-'}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const dbUserId = req.auth && req.auth.userId > 0 ? req.auth.userId : null;

      const { data: orderRow, error: orderErr } = await sb
        .from('orders')
        .insert({
          order_number: orderNumber,
          user_id: dbUserId,
          order_type: 'products',
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone,
          billing_notes: billingNotes,
          total_amount: Number(totalAmount.toFixed(2)),
          payment_method: paymentMethod,
          gateway: paymentMethod === 'jazzcash_sandbox' ? 'JazzCash Sandbox Verified' : 'Studio Verified Invoice',
          transaction_ref: txRef,
          payment_mode: 'verified',
          payment_status: 'paid',
          order_status: 'confirmed',
        })
        .select('*')
        .single();
      if (orderErr || !orderRow) {
        res.status(500).json({ ok: false, message: orderErr?.message || 'Failed to create order.' });
        return;
      }

      const orderId = Number(orderRow.id);
      const { data: insertedItems } = await sb
        .from('order_items')
        .insert(
          orderItems.map((it) => ({
            order_id: orderId,
            product_id: it.productId > 0 ? it.productId : null,
            product_name: it.productName,
            unit_price: it.unitPrice,
            quantity: it.quantity,
          }))
        )
        .select('*');

      let updatedSafeUser = null;
      if (dbUserId) {
        const unlocks = orderItems.filter((i) => i.productId > 0).map((i) => ({ user_id: dbUserId, product_id: i.productId, order_id: orderId }));
        if (unlocks.length) await sb.from('user_purchased_products').upsert(unlocks, { onConflict: 'user_id,product_id' });
        const settings = await fetchSettings(sb);
        const refreshed = await fetchUserById(sb, dbUserId);
        updatedSafeUser = refreshed ? buildSafeUser(refreshed, settings.freeTemplateEditLimit) : null;
      }

      res.status(201).json({ ok: true, order: mapOrderRow(orderRow, insertedItems || []), user: updatedSafeUser });
    })
  );

  router.get(
    '/api/orders/mine',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAuthSb(req, res)) return;
      if (req.auth!.userId <= 0) {
        res.json({ ok: true, orders: [] });
        return;
      }
      const { data, error } = await sb.from('orders').select('*, order_items(*)').eq('user_id', req.auth!.userId).order('created_at', { ascending: false });
      if (error) {
        res.status(500).json({ ok: false, message: error.message });
        return;
      }
      res.json({ ok: true, orders: (data || []).map((row) => mapOrderRow(row)) });
    })
  );

  // Messages
  router.post(
    '/api/messages',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      const name = String(req.body.name || '').trim();
      const email = String(req.body.email || '').trim();
      const subject = String(req.body.subject || '').trim();
      const message = String(req.body.message || '').trim();
      if (!name || !email.includes('@') || !subject || !message) {
        res.status(400).json({ ok: false, message: 'All contact form fields are required.' });
        return;
      }
      const { error } = await sb.from('messages').insert({ name, email, subject, message, is_read: false });
      if (error) {
        res.status(500).json({ ok: false, message: error.message });
        return;
      }
      res.status(201).json({ ok: true, message: 'Message saved for Admin review.' });
    })
  );

  // Admin Overview & CRUD
  router.get(
    '/api/admin/overview',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAdminSb(req, res)) return;
      const [
        settings,
        { data: catRows },
        { data: prodRows },
        { data: orderRows },
        { data: paymentRows },
        { data: userRows },
        { data: purchaseRows },
        { data: messageRows },
        { count: aiDesignsCount },
      ] = await Promise.all([
        fetchSettings(sb),
        sb.from('categories').select('*').order('id', { ascending: true }),
        sb.from('products').select('*'),
        sb.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }),
        sb.from('payments').select('*').order('created_at', { ascending: false }),
        sb.from('users').select('id, full_name, email, phone, role, free_ai_logos_used, ai_paid_credits, free_template_edits_used, template_edit_credits, created_at').order('created_at', { ascending: false }),
        sb.from('user_purchased_products').select('user_id, product_id'),
        sb.from('messages').select('*').order('created_at', { ascending: false }),
        sb.from('ai_designs').select('id', { count: 'exact', head: true }),
      ]);

      const purchasesByUser = new Map<number, number[]>();
      for (const p of purchaseRows || []) {
        const uid = Number(p.user_id);
        const list = purchasesByUser.get(uid) || [];
        list.push(Number(p.product_id));
        purchasesByUser.set(uid, list);
      }
      const products = (prodRows || []).map((r) => mapProductRow(r)).sort((a, b) => (a.isFree !== b.isFree ? (a.isFree ? -1 : 1) : b.id - a.id));
      const orders = (orderRows || []).map((o) => mapOrderRow(o));
      const messages = (messageRows || []).map((m) => mapMessageRow(m));
      const users = (userRows || []).map((u) => ({
        id: Number(u.id),
        fullName: String(u.full_name || ''),
        email: String(u.email || ''),
        phone: String(u.phone || ''),
        role: String(u.role || 'customer'),
        freeAiLogosUsed: Number(u.free_ai_logos_used ?? 0),
        aiPaidCredits: Number(u.ai_paid_credits ?? 0),
        freeTemplateEditsUsed: Number(u.free_template_edits_used ?? 0),
        templateEditCredits: Number(u.template_edit_credits ?? 0),
        purchasedProductIds: purchasesByUser.get(Number(u.id)) || [],
        createdAt: String(u.created_at || ''),
      }));

      res.json({
        ok: true,
        stats: {
          products: products.length,
          freeProducts: products.filter((p) => p.isFree).length,
          premiumProducts: products.filter((p) => !p.isFree).length,
          customers: users.filter((u) => u.role === 'customer').length,
          orders: orders.length,
          messages: messages.length,
          aiDesigns: aiDesignsCount ?? 0,
        },
        settings,
        products,
        categories: (catRows || []).map((c) => mapCategoryRow(c)),
        orders,
        payments: (paymentRows || []).map((p) => mapPaymentRow(p)),
        users,
        messages,
      });
    })
  );

  router.patch(
    '/api/admin/settings',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAdminSb(req, res)) return;
      const aiLogoPrice = Number(req.body.aiLogoPrice);
      if (Number.isNaN(aiLogoPrice) || aiLogoPrice <= 0 || aiLogoPrice > 1000) {
        res.status(400).json({ ok: false, message: 'Enter a valid AI Logo price.' });
        return;
      }
      const patch: Record<string, unknown> = { ai_logo_price: Number(aiLogoPrice.toFixed(2)), updated_at: new Date().toISOString() };
      if (req.body.templateEditPrice !== undefined) {
        const tp = Number(req.body.templateEditPrice);
        if (!Number.isNaN(tp) && tp > 0 && tp <= 1000) patch.template_edit_price = Number(tp.toFixed(2));
      }
      const { data, error } = await sb.from('settings').update(patch).eq('id', 1).select('*').single();
      if (error) {
        res.status(500).json({ ok: false, message: error.message });
        return;
      }
      res.json({ ok: true, settings: mapSettingsRow(data) });
    })
  );

  router.post(
    '/api/admin/products',
    deps.upload.single('image'),
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAdminSb(req, res)) return;
      const name = String(req.body.name || '').trim();
      const description = String(req.body.description || '').trim();
      const categoryId = Number(req.body.categoryId);
      const isFree = req.body.isFree === 'true' || req.body.isFree === true;
      const price = isFree ? 0 : Number(req.body.price);
      const fileFormat = String(req.body.fileFormat || 'SVG, AI, PNG').trim();
      const isFeatured = req.body.isFeatured === 'true' || req.body.isFeatured === true;
      const replaceFreeId = req.body.replaceFreeId ? Number(req.body.replaceFreeId) : null;
      const replacePrice = Math.max(1, Number(req.body.replacePrice) || 19);
      if (!name || !description || !categoryId || !req.file) {
        res.status(400).json({ ok: false, message: 'Name, description, category, and image are required.' });
        return;
      }
      if (!isFree && (Number.isNaN(price) || price <= 0)) {
        res.status(400).json({ ok: false, message: 'Premium products must have a valid price greater than $0.00.' });
        return;
      }
      if (isFree) {
        const { data: freeInCat } = await sb
          .from('products')
          .select('id')
          .eq('category_id', categoryId)
          .eq('is_free', true);
        if ((freeInCat || []).length >= 3) {
          if (replaceFreeId && (freeInCat || []).some((p) => Number(p.id) === replaceFreeId)) {
            await sb.from('products').update({ is_free: false, price: Number(replacePrice.toFixed(2)) }).eq('id', replaceFreeId);
          } else {
            res.status(400).json({
              ok: false,
              message: replaceFreeId
                ? 'Selected replacement Free product was not found in this category.'
                : 'This category already has 3 Free products. Mark one as Premium first or select one to swap.',
            });
            return;
          }
        }
      }
      const ext = deps.allowedUploadMimes[req.file.mimetype] || 'jpg';
      const storagePath = `products/artify_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
      const up = await uploadToBucket(sb, PRODUCT_IMAGES_BUCKET, storagePath, req.file.buffer, req.file.mimetype, false);
      const { data, error } = await sb
        .from('products')
        .insert({
          category_id: categoryId,
          name,
          description,
          price: Number(price.toFixed(2)),
          is_free: isFree,
          image_path: up.publicUrl,
          storage_object_path: up.objectPath,
          file_format: fileFormat,
          is_featured: isFeatured,
        })
        .select('*')
        .single();
      if (error || !data) {
        await deleteFromBucket(sb, PRODUCT_IMAGES_BUCKET, up.objectPath);
        res.status(400).json({ ok: false, message: error?.message || 'Failed to create product.' });
        return;
      }
      res.status(201).json({ ok: true, product: mapProductRow(data) });
    })
  );

  router.put(
    '/api/admin/products/:id',
    deps.upload.single('image'),
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAdminSb(req, res)) return;
      const id = Number(req.params.id);
      const { data: existingRow } = await sb.from('products').select('*').eq('id', id).maybeSingle();
      if (!existingRow) {
        res.status(404).json({ ok: false, message: 'Product not found.' });
        return;
      }
      const existing = mapProductRow(existingRow);
      const name = String(req.body.name ?? existing.name).trim();
      const description = String(req.body.description ?? existing.description).trim();
      const categoryId = Number(req.body.categoryId ?? existing.categoryId);
      const isFree =
        req.body.isFree !== undefined
          ? req.body.isFree === 'true' || req.body.isFree === true
          : existing.isFree;
      const rawPrice = Number(req.body.price ?? existing.price);
      const price = isFree ? 0 : rawPrice;
      const fileFormat = String(req.body.fileFormat ?? existing.fileFormat).trim();
      const isFeatured =
        req.body.isFeatured !== undefined
          ? req.body.isFeatured === 'true' || req.body.isFeatured === true
          : existing.isFeatured;
      const replaceFreeId = req.body.replaceFreeId ? Number(req.body.replaceFreeId) : null;
      const replacePrice = Math.max(1, Number(req.body.replacePrice) || 19);

      if (!isFree && (Number.isNaN(price) || price <= 0)) {
        res.status(400).json({ ok: false, message: 'Premium products require a price greater than $0.00.' });
        return;
      }

      if (isFree) {
        const { data: otherFree } = await sb
          .from('products')
          .select('id')
          .eq('category_id', categoryId)
          .eq('is_free', true)
          .neq('id', existing.id);
        if ((otherFree || []).length >= 3) {
          if (replaceFreeId && (otherFree || []).some((p) => Number(p.id) === replaceFreeId)) {
            await sb.from('products').update({ is_free: false, price: Number(replacePrice.toFixed(2)) }).eq('id', replaceFreeId);
          } else {
            res.status(400).json({
              ok: false,
              message: replaceFreeId
                ? 'Invalid replacement product selected for this category.'
                : 'Category already has 3 Free designs. Mark one as Premium first or select one to swap.',
            });
            return;
          }
        }
      }

      const patch: Record<string, unknown> = {
        name,
        description,
        category_id: categoryId,
        is_free: isFree,
        price: Number(price.toFixed(2)),
        file_format: fileFormat,
        is_featured: isFeatured,
      };
      if (req.file) {
        const ext = deps.allowedUploadMimes[req.file.mimetype] || 'jpg';
        const storagePath = `products/artify_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
        const up = await uploadToBucket(sb, PRODUCT_IMAGES_BUCKET, storagePath, req.file.buffer, req.file.mimetype, false);
        if (existing.storageObjectPath && existing.storageObjectPath.startsWith('products/')) {
          await deleteFromBucket(sb, PRODUCT_IMAGES_BUCKET, existing.storageObjectPath);
        }
        patch.image_path = up.publicUrl;
        patch.storage_object_path = up.objectPath;
      }

      const { data: updated, error } = await sb.from('products').update(patch).eq('id', id).select('*').single();
      if (error || !updated) {
        res.status(400).json({ ok: false, message: error?.message || 'Failed to update product.' });
        return;
      }
      res.json({ ok: true, product: mapProductRow(updated) });
    })
  );

  router.patch(
    '/api/admin/products/:id/tier',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAdminSb(req, res)) return;
      const id = Number(req.params.id);
      const isFree = Boolean(req.body.isFree);
      const priceInput = Number(req.body.price);
      const replaceFreeId = req.body.replaceFreeId ? Number(req.body.replaceFreeId) : null;
      const replacePrice = Math.max(1, Number(req.body.replacePrice) || 19);

      const { data: existingRow } = await sb.from('products').select('*').eq('id', id).maybeSingle();
      if (!existingRow) {
        res.status(404).json({ ok: false, message: 'Product not found.' });
        return;
      }
      const product = mapProductRow(existingRow);

      let patch: Record<string, unknown>;
      if (isFree) {
        const { data: otherFree } = await sb
          .from('products')
          .select('id')
          .eq('category_id', product.categoryId)
          .eq('is_free', true)
          .neq('id', product.id);
        if ((otherFree || []).length >= 3) {
          if (replaceFreeId && (otherFree || []).some((p) => Number(p.id) === replaceFreeId)) {
            await sb.from('products').update({ is_free: false, price: Number(replacePrice.toFixed(2)) }).eq('id', replaceFreeId);
          } else {
            res.status(400).json({
              ok: false,
              message: replaceFreeId
                ? 'Replacement Free product not found in this category.'
                : 'Only 3 designs per category can be Free. Mark one of the 3 existing Free designs as Premium first.',
            });
            return;
          }
        }
        patch = { is_free: true, price: 0 };
      } else {
        const finalPrice =
          !Number.isNaN(priceInput) && priceInput > 0 ? priceInput : product.price > 0 ? product.price : 19;
        patch = { is_free: false, price: Number(finalPrice.toFixed(2)) };
      }

      const { data: updated, error } = await sb.from('products').update(patch).eq('id', id).select('*').single();
      if (error || !updated) {
        res.status(400).json({ ok: false, message: error?.message || 'Failed to update product tier.' });
        return;
      }
      res.json({ ok: true, product: mapProductRow(updated) });
    })
  );

  router.delete(
    '/api/admin/products/:id',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAdminSb(req, res)) return;
      const id = Number(req.params.id);
      const { data: existing } = await sb.from('products').select('id, storage_object_path').eq('id', id).maybeSingle();
      if (!existing) {
        res.status(404).json({ ok: false, message: 'Product not found.' });
        return;
      }
      await sb.from('products').delete().eq('id', id);
      if (existing.storage_object_path) {
        await deleteFromBucket(sb, PRODUCT_IMAGES_BUCKET, String(existing.storage_object_path));
      }
      res.json({ ok: true });
    })
  );

  router.post(
    '/api/admin/categories',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAdminSb(req, res)) return;
      const name = String(req.body.name || '').trim();
      const description = String(req.body.description || '').trim();
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (!name || !slug) {
        res.status(400).json({ ok: false, message: 'Category name is required.' });
        return;
      }
      const { data: existing } = await sb.from('categories').select('id').eq('slug', slug).maybeSingle();
      if (existing) {
        res.status(409).json({ ok: false, message: 'Category already exists.' });
        return;
      }
      const { data, error } = await sb.from('categories').insert({ name, slug, description }).select('*').single();
      if (error || !data) {
        res.status(400).json({ ok: false, message: error?.message || 'Failed to create category.' });
        return;
      }
      res.status(201).json({ ok: true, category: mapCategoryRow(data) });
    })
  );

  router.delete(
    '/api/admin/categories/:id',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAdminSb(req, res)) return;
      const id = Number(req.params.id);
      const { count } = await sb.from('products').select('id', { count: 'exact', head: true }).eq('category_id', id);
      if ((count ?? 0) > 0) {
        res.status(400).json({ ok: false, message: 'Cannot delete a category that still has products assigned.' });
        return;
      }
      await sb.from('categories').delete().eq('id', id);
      res.json({ ok: true });
    })
  );

  router.patch(
    '/api/admin/orders/:id',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAdminSb(req, res)) return;
      const id = Number(req.params.id);
      const status = String(req.body.orderStatus || '');
      if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(status)) {
        res.status(400).json({ ok: false, message: 'Invalid order status.' });
        return;
      }
      const { data, error } = await sb
        .from('orders')
        .update({ order_status: status })
        .eq('id', id)
        .select('*, order_items(*)')
        .maybeSingle();
      if (error) {
        res.status(500).json({ ok: false, message: error.message });
        return;
      }
      if (!data) {
        res.status(404).json({ ok: false, message: 'Order not found.' });
        return;
      }
      res.json({ ok: true, order: mapOrderRow(data) });
    })
  );

  router.patch(
    '/api/admin/messages/:id/read',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAdminSb(req, res)) return;
      const id = Number(req.params.id);
      const { data, error } = await sb
        .from('messages')
        .update({ is_read: true })
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) {
        res.status(500).json({ ok: false, message: error.message });
        return;
      }
      if (!data) {
        res.status(404).json({ ok: false, message: 'Message not found.' });
        return;
      }
      res.json({ ok: true, message: mapMessageRow(data) });
    })
  );

  // AI Quota & Custom Logo Persistence (Supabase Storage)
  router.get(
    '/api/ai/quota',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAuthSb(req, res)) return;
      const quota = await getQuota(sb, req.auth!);
      let q = sb.from('ai_designs').select('*').order('created_at', { ascending: false }).limit(24);
      if (req.auth!.role !== 'admin') q = q.eq('user_id', req.auth!.userId);
      const { data } = await q;
      const designs = await Promise.all(
        (data || []).map(async (r) => {
          const d = mapAiDesignRow(r);
          if (d.storageObjectPath) {
            const signed = await getSignedUrl(sb, AI_DESIGNS_BUCKET, d.storageObjectPath, 3600);
            if (signed) return { ...d, imagePath: signed };
          }
          return d;
        })
      );
      res.json({ ok: true, quota, designs });
    })
  );

  router.post(
    '/api/logos/upload',
    deps.upload.single('logo'),
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAuthSb(req, res)) return;
      if (!req.file) {
        res.status(400).json({ ok: false, message: 'Please attach a logo image file.' });
        return;
      }
      const dbUser = req.auth!.userId > 0 ? await fetchUserById(sb, req.auth!.userId) : await ensureAdminDbUser(sb, req.auth!);
      if (!dbUser) {
        res.status(404).json({ ok: false, message: 'User account not found.' });
        return;
      }
      const ext = deps.allowedUploadMimes[req.file.mimetype] || 'png';
      const objectPath = `user-${dbUser.id}/customer_logo_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
      await uploadToBucket(sb, CUSTOMER_LOGOS_BUCKET, objectPath, req.file.buffer, req.file.mimetype, false);
      const signedUrl = await getSignedUrl(sb, CUSTOMER_LOGOS_BUCKET, objectPath, 3600);
      res.status(201).json({
        ok: true,
        file: { bucket: CUSTOMER_LOGOS_BUCKET, objectPath, signedUrl, mimeType: req.file.mimetype, size: req.file.size },
      });
    })
  );

  router.get(
    '/api/logos/uploads',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAuthSb(req, res)) return;
      const prefix = req.auth!.role === 'admin' ? '' : `user-${req.auth!.userId}`;
      const files: Array<{ name: string; objectPath: string; signedUrl: string | null; createdAt: string }> = [];

      if (prefix) {
        const { data: listed } = await sb.storage
          .from(CUSTOMER_LOGOS_BUCKET)
          .list(prefix, { limit: 50, sortBy: { column: 'created_at', order: 'desc' } });
        for (const item of listed || []) {
          if (!item.name || item.name.startsWith('.')) continue;
          const objectPath = `${prefix}/${item.name}`;
          const signedUrl = await getSignedUrl(sb, CUSTOMER_LOGOS_BUCKET, objectPath, 3600);
          files.push({
            name: item.name,
            objectPath,
            signedUrl,
            createdAt: String(item.created_at || new Date().toISOString()),
          });
        }
      } else {
        const { data: folders } = await sb.storage.from(CUSTOMER_LOGOS_BUCKET).list('', { limit: 50 });
        for (const folder of folders || []) {
          if (!folder.name || folder.name.startsWith('.')) continue;
          const { data: nested } = await sb.storage
            .from(CUSTOMER_LOGOS_BUCKET)
            .list(folder.name, { limit: 20, sortBy: { column: 'created_at', order: 'desc' } });
          for (const item of nested || []) {
            if (!item.name || item.name.startsWith('.')) continue;
            const objectPath = `${folder.name}/${item.name}`;
            const signedUrl = await getSignedUrl(sb, CUSTOMER_LOGOS_BUCKET, objectPath, 3600);
            files.push({
              name: item.name,
              objectPath,
              signedUrl,
              createdAt: String(item.created_at || new Date().toISOString()),
            });
          }
        }
      }

      files.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      res.json({ ok: true, files: files.slice(0, 50) });
    })
  );

  router.post(
    '/api/logos/create',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAuthSb(req, res)) return;
      const businessName = String(req.body.businessName || '').trim();
      const categoryName = String(req.body.categoryName || 'Logo Designs').trim();
      const svgContent = String(req.body.svgContent || '').trim();
      const aspectRatioRaw = String(req.body.aspectRatio || '1:1');
      const aspectRatio = ['1:1', '3:4', '4:3', '9:16', '16:9'].includes(aspectRatioRaw) ? aspectRatioRaw : '1:1';
      if (!businessName) {
        res.status(400).json({ ok: false, message: 'Please enter a business name for your logo.' });
        return;
      }
      const lower = svgContent.toLowerCase();
      if (
        !svgContent ||
        svgContent.length > 250000 ||
        !lower.startsWith('<svg') ||
        !lower.endsWith('</svg>') ||
        /<script|<iframe|<object|<embed|<foreignobject|javascript:|on[a-z]+\s*=/i.test(svgContent)
      ) {
        res.status(400).json({ ok: false, message: 'Invalid or unsafe SVG content rejected.' });
        return;
      }

      const settings = await fetchSettings(sb);
      const quota = await getQuota(sb, req.auth!);
      if (quota.freeRemaining <= 0 && quota.aiPaidCredits <= 0) {
        res.status(402).json({
          ok: false,
          requiresPayment: true,
          quota,
          message: `You have used your 1 free logo creation. Complete payment ($${settings.aiLogoPrice.toFixed(2)} per credit) to unlock and download another custom logo.`,
        });
        return;
      }

      const dbUser = req.auth!.userId > 0 ? await fetchUserById(sb, req.auth!.userId) : await ensureAdminDbUser(sb, req.auth!);
      if (!dbUser) {
        res.status(404).json({ ok: false, message: 'User account not found.' });
        return;
      }

      let usedFree = false;
      if (req.auth!.userId > 0) {
        if ((dbUser.freeAiLogosUsed || 0) < 1) {
          await sb.from('users').update({ free_ai_logos_used: (dbUser.freeAiLogosUsed || 0) + 1 }).eq('id', dbUser.id);
          usedFree = true;
        } else if ((dbUser.aiPaidCredits || 0) > 0) {
          await sb.from('users').update({ ai_paid_credits: Math.max(0, (dbUser.aiPaidCredits || 0) - 1) }).eq('id', dbUser.id);
        } else {
          res.status(402).json({ ok: false, requiresPayment: true, message: 'No remaining logo credits.' });
          return;
        }
      }

      const objectPath = `user-${dbUser.id}/logo_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.svg`;
      await uploadToBucket(sb, AI_DESIGNS_BUCKET, objectPath, Buffer.from(svgContent, 'utf8'), 'image/svg+xml', false);
      const { data: inserted, error } = await sb
        .from('ai_designs')
        .insert({
          user_id: dbUser.id,
          design_type: 'logo',
          prompt: String(req.body.prompt || `${businessName} (${categoryName})`).slice(0, 180),
          image_path: objectPath,
          storage_object_path: objectPath,
          mime_type: 'image/svg+xml',
          aspect_ratio: aspectRatio,
          used_free_quota: usedFree,
        })
        .select('*')
        .single();
      if (error || !inserted) {
        await deleteFromBucket(sb, AI_DESIGNS_BUCKET, objectPath);
        res.status(500).json({ ok: false, message: error?.message || 'Failed to save design.' });
        return;
      }
      const design = mapAiDesignRow(inserted);
      const signed = await getSignedUrl(sb, AI_DESIGNS_BUCKET, objectPath, 3600);
      res.status(201).json({
        ok: true,
        design: signed ? { ...design, imagePath: signed } : design,
        quota: await getQuota(sb, req.auth!),
      });
    })
  );

  router.post(
    '/api/templates/edit-unlock',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAuthSb(req, res)) return;
      const productId = Number(req.body.productId);
      const brandName = String(req.body.brandName || '').trim();
      if (!Number.isFinite(productId) || productId <= 0) {
        res.status(400).json({ ok: false, message: 'Valid catalog template ID is required.' });
        return;
      }
      if (!brandName) {
        res.status(400).json({ ok: false, message: 'Enter your Brand Name before exporting this customized template.' });
        return;
      }

      const { data: prodRow } = await sb.from('products').select('*').eq('id', productId).maybeSingle();
      if (!prodRow) {
        res.status(404).json({ ok: false, message: 'Template not found in catalog.' });
        return;
      }
      const product = mapProductRow(prodRow);
      const unlockedIds = req.auth!.userId > 0 ? await fetchSupabasePurchasedIds(sb, req.auth!.userId) : [];
      const isOwned = product.isFree || req.auth!.role === 'admin' || unlockedIds.includes(product.id);
      if (!isOwned) {
        res.status(402).json({
          ok: false,
          requiresProductPurchase: true,
          message: `This is a Premium catalog design ($${product.price.toFixed(2)}). Purchase this template once to export it with your brand name.`,
        });
        return;
      }

      if (req.auth!.userId === 0 && req.auth!.role === 'admin') {
        res.json({ ok: true, usedFreeQuota: true, quota: await getQuota(sb, req.auth!) });
        return;
      }

      const dbUser = await fetchUserById(sb, req.auth!.userId);
      if (!dbUser) {
        res.status(404).json({ ok: false, message: 'User account not found.' });
        return;
      }

      const settings = await fetchSettings(sb);
      const freeLimit = settings.freeTemplateEditLimit ?? FREE_TEMPLATE_EDIT_LIMIT;
      const tplPrice = settings.templateEditPrice ?? 4.99;
      let usedFreeQuota = false;

      if ((dbUser.freeTemplateEditsUsed || 0) < freeLimit) {
        await sb
          .from('users')
          .update({ free_template_edits_used: (dbUser.freeTemplateEditsUsed || 0) + 1 })
          .eq('id', dbUser.id);
        usedFreeQuota = true;
      } else if ((dbUser.templateEditCredits || 0) > 0) {
        await sb
          .from('users')
          .update({ template_edit_credits: Math.max(0, (dbUser.templateEditCredits || 0) - 1) })
          .eq('id', dbUser.id);
      } else {
        res.status(402).json({
          ok: false,
          requiresPayment: true,
          quota: await getQuota(sb, req.auth!),
          message: `You have used all ${freeLimit} Free template edits. Purchase a Premium Template Edit Credit ($${tplPrice.toFixed(2)}) to customize & export more templates.`,
        });
        return;
      }

      const refreshed = await fetchUserById(sb, dbUser.id);
      res.json({
        ok: true,
        usedFreeQuota,
        quota: await getQuota(sb, req.auth!),
        user: refreshed ? buildSafeUser(refreshed, freeLimit) : null,
      });
    })
  );

  router.get(
    '/api/ai/designs/:id/download',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      if (!requireAuthSb(req, res)) return;
      const id = Number(req.params.id);
      const { data: row } = await sb.from('ai_designs').select('*').eq('id', id).maybeSingle();
      if (!row) {
        res.status(404).json({ ok: false, message: 'AI design not found.' });
        return;
      }
      const design = mapAiDesignRow(row);
      if (design.userId !== req.auth!.userId && req.auth!.role !== 'admin') {
        res.status(403).json({ ok: false, message: 'You do not have access to download this AI design.' });
        return;
      }

      let buf: Buffer | null = null;
      let ext = '.svg';
      if (design.storageObjectPath) {
        buf = await downloadFromBucket(sb, AI_DESIGNS_BUCKET, design.storageObjectPath);
        ext = path.extname(design.storageObjectPath) || '.svg';
      }
      if (!buf) {
        const diskPath = resolveUploadDiskPath(design.imagePath);
        if (diskPath) {
          buf = fs.readFileSync(diskPath);
          ext = path.extname(diskPath) || '.svg';
        }
      }
      if (!buf) {
        res.status(404).json({ ok: false, message: 'AI design file missing.' });
        return;
      }

      res.setHeader('Content-Type', design.mimeType || deps.getMimeFromExt(ext));
      res.setHeader('Content-Disposition', `attachment; filename="artify-ai-${design.id}${ext}"`);
      res.status(200).send(buf);
    })
  );

  router.post(
    '/api/ai/recommendations',
    asyncHandler(async (req, res, next) => {
      const sb = await useSb(next);
      if (!sb) return;
      const categorySlug = String(req.body.categorySlug || 'all').trim().toLowerCase();
      const interest = String(req.body.interest || '').trim().toLowerCase();

      const [{ data: catRows }, { data: prodRows }, unlockedIds] = await Promise.all([
        sb.from('categories').select('*'),
        sb.from('products').select('*'),
        req.auth && req.auth.userId > 0 ? fetchSupabasePurchasedIds(sb, req.auth.userId) : Promise.resolve<number[]>([]),
      ]);
      const catMap = new Map((catRows || []).map((c) => [Number(c.id), mapCategoryRow(c)]));
      const unlockedSet = new Set(unlockedIds);

      let matches = (prodRows || []).map((row) => {
        const p = mapProductRow(row);
        const cat = catMap.get(p.categoryId);
        return {
          ...p,
          categoryName: cat?.name || 'Uncategorized',
          categorySlug: cat?.slug || 'uncategorized',
          isUnlocked: p.isFree || req.auth?.role === 'admin' || unlockedSet.has(p.id),
        };
      });

      if (categorySlug && categorySlug !== 'all') {
        matches = matches.filter((p) => p.categorySlug === categorySlug);
      }
      if (interest) {
        const filtered = matches.filter(
          (p) =>
            p.name.toLowerCase().includes(interest) ||
            p.description.toLowerCase().includes(interest) ||
            p.categoryName.toLowerCase().includes(interest)
        );
        if (filtered.length > 0) matches = filtered;
      }
      matches = matches.slice(0, 3);

      const ai = deps.getGeminiClient();
      let rationale =
        'Matched directly from the verified Artify catalog based on your category and keyword preferences.';
      if (ai && matches.length > 0) {
        try {
          const names = matches.map((m) => m.name).join(', ');
          const response = await ai.models.generateContent({
            model: deps.textModel,
            contents: `In 1 concise sentence, explain why these real Artify catalog items fit a customer interested in "${interest || 'creative branding'}" within "${categorySlug}": ${names}`,
          });
          if (response.text) rationale = response.text.trim();
        } catch {
          // Keep deterministic catalog rationale if AI call fails
        }
      }

      res.json({ ok: true, rationale, products: matches });
    })
  );

  return router;
}

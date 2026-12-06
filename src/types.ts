export type PageRoute =
  | 'home'
  | 'explore'
  | 'categories'
  | 'product'
  | 'ai-studio'
  | 'design-editor'
  | 'cart'
  | 'checkout'
  | 'orders'
  | 'login'
  | 'register'
  | 'about'
  | 'contact'
  | 'terms'
  | 'privacy'
  | 'admin-login'
  | 'admin-dashboard';

export interface AuthUser {
  userId: number;
  email: string;
  fullName: string;
  role: 'customer' | 'admin';
  freeAiLogosUsed?: number;
  freeAiRemaining?: number;
  aiPaidCredits?: number;
  freeTemplateEditsUsed?: number;
  freeTemplateEditsRemaining?: number;
  templateEditCredits?: number;
  purchasedProductIds?: number[];
}

export interface EditorSeedTemplate {
  url: string;
  title: string;
  productId?: number;
  isFree?: boolean;
  isUnlocked?: boolean;
  price?: number;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  productCount?: number;
  freeCount?: number;
  premiumCount?: number;
}

export interface Product {
  id: number;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  name: string;
  description: string;
  price: number;
  isFree: boolean;
  isUnlocked?: boolean;
  imagePath: string;
  fileFormat: string;
  isFeatured: boolean;
  createdAt: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderItem {
  productId: number;
  productName: string;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number | null;
  orderType?: 'products' | 'ai_credits' | 'template_edits';
  aiCreditsGranted?: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  billingNotes: string;
  totalAmount: number;
  paymentMethod: string;
  gateway: string;
  transactionRef: string;
  paymentMode: 'verified' | 'sandbox_demo';
  paymentStatus?: 'paid' | 'pending' | 'failed';
  orderStatus: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  items: OrderItem[];
  createdAt: string;
}

export interface PaymentRecord {
  id: number;
  orderId: number;
  userId: number | null;
  itemType: 'products' | 'ai_credits' | 'template_edits';
  amount: number;
  currency: string;
  gateway: string;
  transactionRef: string;
  verificationHash: string;
  status: 'verified' | 'pending' | 'failed';
  createdAt: string;
}

export interface AiDesign {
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

export interface AiQuota {
  freeAiLogosUsed: number;
  freeRemaining: number;
  aiPaidCredits: number;
  aiLogoPrice: number;
  freeTemplateEditsUsed: number;
  freeTemplateEditsRemaining: number;
  templateEditCredits: number;
  templateEditPrice: number;
}

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export type ProductCategory = 'open-back' | 'wireless-anc' | 'studio-monitor' | 'in-ear';

export type OrderStatus = 'confirmed' | 'preparing' | 'shipped' | 'delivered' | 'cancelled';

export type PaymentMethod = 'card_tokenized' | 'express_pay';

export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  SKU_PATTERN: /^[A-Z0-9-]+$/,
  ORDER_NUMBER_PATTERN: /^KW-[0-9]{6}$/,
  LAST4_PATTERN: /^[0-9]{4}$/,
  MAX_REVIEW_TITLE: 120,
  MAX_REVIEW_BODY: 1500,
  MAX_AUTHOR_NAME: 80,
  MAX_FINISH: 60,
  MAX_CUSTOMER_NAME: 100,
  MAX_EMAIL: 150,
  MAX_ADDRESS: 240,
  MAX_CITY: 100,
  MAX_POSTAL: 24,
  MAX_COUNTRY: 80,
  MAX_ORDER_QTY_PER_ITEM: 10,
} as const;

export interface HeadphoneProduct {
  id: string;
  name: string;
  sku: string;
  category: ProductCategory;
  tagline: string;
  description: string;
  priceCents: number;
  stockCount: number;
  lowStockThreshold: number;
  ratingSum: number;
  ratingCount: number;
  driverType: string;
  impedanceOhms: number;
  frequencyRange: string;
  weightGrams: number;
  imageUrl: string;
  finishes: string[];
  isPublished: boolean;
  updatedAt?: Date;
}

export interface ProductReview {
  id: string;
  productId: string;
  authorId: string;
  authorName: string;
  rating: number;
  title: string;
  body: string;
  verifiedPurchase: boolean;
  finishPurchased: string;
  helpfulCount: number;
  status: 'published' | 'hidden';
  createdAt: Date;
  updatedAt: Date;
  isSeedEditorial?: boolean;
}

export interface CartItem {
  productId: string;
  finish: string;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPostalCode: string;
  shippingCountry: string;
  paymentMethod: PaymentMethod;
  paymentLast4: string;
  paymentBrand: string;
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  status: OrderStatus;
  itemCount: number;
  itemSummary: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderLineItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  sku: string;
  finish: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface ShippingDetails {
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPostalCode: string;
  shippingCountry: string;
}

export interface PaymentTokenDetails {
  paymentMethod: PaymentMethod;
  paymentLast4: string;
  paymentBrand: string;
}

export interface UserPrivateProfile {
  userId: string;
  fullName: string;
  email: string;
  defaultAddress: string;
  defaultCity: string;
  defaultPostalCode: string;
  defaultCountry: string;
}

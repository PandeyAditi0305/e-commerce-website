import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { CANONICAL_PRODUCTS } from '../data/catalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  SCHEMA_LIMITS,
  type CartItem,
  type HeadphoneProduct,
  type OrderLineItem,
  type OrderRecord,
  type OrderStatus,
  type PaymentTokenDetails,
  type ProductReview,
  type ShippingDetails,
  type UserPrivateProfile,
} from '../types/store';

function toDate(val: unknown): Date {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  return new Date();
}

function sanitizeText(value: string, maxLen: number): string {
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

export function subscribeToProducts(
  onUpdate: (products: HeadphoneProduct[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'products';
  const q = query(collection(db, path), where('isPublished', '==', true), limit(20));

  return onSnapshot(
    q,
    (snapshot) => {
      const liveMap = new Map<string, HeadphoneProduct>();
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        liveMap.set(docSnap.id, {
          id: docSnap.id,
          name: String(d.name ?? ''),
          sku: String(d.sku ?? ''),
          category: d.category,
          tagline: String(d.tagline ?? ''),
          description: String(d.description ?? ''),
          priceCents: Number(d.priceCents ?? 0),
          stockCount: Number(d.stockCount ?? 0),
          lowStockThreshold: Number(d.lowStockThreshold ?? 5),
          ratingSum: Number(d.ratingSum ?? 0),
          ratingCount: Number(d.ratingCount ?? 0),
          driverType: String(d.driverType ?? ''),
          impedanceOhms: Number(d.impedanceOhms ?? 32),
          frequencyRange: String(d.frequencyRange ?? ''),
          weightGrams: Number(d.weightGrams ?? 300),
          imageUrl: String(d.imageUrl ?? ''),
          finishes: Array.isArray(d.finishes) ? d.finishes.map(String) : ['Standard'],
          isPublished: Boolean(d.isPublished),
          updatedAt: toDate(d.updatedAt),
        });
      });

      const merged = CANONICAL_PRODUCTS.map((canonical) => {
        const live = liveMap.get(canonical.id);
        return live ? { ...canonical, ...live, imageUrl: canonical.imageUrl } : canonical;
      });

      liveMap.forEach((live, id) => {
        if (!CANONICAL_PRODUCTS.some((c) => c.id === id)) {
          merged.push(live);
        }
      });

      onUpdate(merged);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  );
}

export function subscribeToReviews(
  onUpdate: (reviews: ProductReview[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'reviews';
  const q = query(collection(db, path), where('status', '==', 'published'), limit(60));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: ProductReview[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          id: docSnap.id,
          productId: String(d.productId ?? ''),
          authorId: String(d.authorId ?? ''),
          authorName: String(d.authorName ?? 'Verified Listener'),
          rating: Number(d.rating ?? 5),
          title: String(d.title ?? ''),
          body: String(d.body ?? ''),
          verifiedPurchase: Boolean(d.verifiedPurchase),
          finishPurchased: String(d.finishPurchased ?? 'Standard'),
          helpfulCount: Number(d.helpfulCount ?? 0),
          status: d.status === 'hidden' ? 'hidden' : 'published',
          createdAt: toDate(d.createdAt),
          updatedAt: toDate(d.updatedAt),
        });
      });

      list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      onUpdate(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  );
}

export function subscribeToUserOrders(
  uid: string,
  onUpdate: (orders: OrderRecord[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), where('userId', '==', uid), limit(25));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: OrderRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          id: docSnap.id,
          orderNumber: String(d.orderNumber ?? ''),
          userId: String(d.userId ?? ''),
          customerName: String(d.customerName ?? ''),
          customerEmail: String(d.customerEmail ?? ''),
          shippingAddress: String(d.shippingAddress ?? ''),
          shippingCity: String(d.shippingCity ?? ''),
          shippingPostalCode: String(d.shippingPostalCode ?? ''),
          shippingCountry: String(d.shippingCountry ?? ''),
          paymentMethod: d.paymentMethod === 'express_pay' ? 'express_pay' : 'card_tokenized',
          paymentLast4: String(d.paymentLast4 ?? '0000'),
          paymentBrand: String(d.paymentBrand ?? 'Card'),
          subtotalCents: Number(d.subtotalCents ?? 0),
          shippingCents: Number(d.shippingCents ?? 0),
          taxCents: Number(d.taxCents ?? 0),
          totalCents: Number(d.totalCents ?? 0),
          status: (d.status as OrderStatus) ?? 'confirmed',
          itemCount: Number(d.itemCount ?? 1),
          itemSummary: String(d.itemSummary ?? ''),
          createdAt: toDate(d.createdAt),
          updatedAt: toDate(d.updatedAt),
        });
      });

      list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      onUpdate(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  );
}

export function subscribeToAllOrdersAdmin(
  onUpdate: (orders: OrderRecord[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: OrderRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          id: docSnap.id,
          orderNumber: String(d.orderNumber ?? ''),
          userId: String(d.userId ?? ''),
          customerName: String(d.customerName ?? ''),
          customerEmail: String(d.customerEmail ?? ''),
          shippingAddress: String(d.shippingAddress ?? ''),
          shippingCity: String(d.shippingCity ?? ''),
          shippingPostalCode: String(d.shippingPostalCode ?? ''),
          shippingCountry: String(d.shippingCountry ?? ''),
          paymentMethod: d.paymentMethod === 'express_pay' ? 'express_pay' : 'card_tokenized',
          paymentLast4: String(d.paymentLast4 ?? '0000'),
          paymentBrand: String(d.paymentBrand ?? 'Card'),
          subtotalCents: Number(d.subtotalCents ?? 0),
          shippingCents: Number(d.shippingCents ?? 0),
          taxCents: Number(d.taxCents ?? 0),
          totalCents: Number(d.totalCents ?? 0),
          status: (d.status as OrderStatus) ?? 'confirmed',
          itemCount: Number(d.itemCount ?? 1),
          itemSummary: String(d.itemSummary ?? ''),
          createdAt: toDate(d.createdAt),
          updatedAt: toDate(d.updatedAt),
        });
      });
      onUpdate(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  );
}

export async function fetchOrderItems(orderId: string): Promise<OrderLineItem[]> {
  const path = `orders/${orderId}/items`;
  try {
    const q = query(collection(db, path), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        orderId: String(d.orderId ?? orderId),
        productId: String(d.productId ?? ''),
        productName: String(d.productName ?? ''),
        sku: String(d.sku ?? ''),
        finish: String(d.finish ?? ''),
        quantity: Number(d.quantity ?? 1),
        unitPriceCents: Number(d.unitPriceCents ?? 0),
        lineTotalCents: Number(d.lineTotalCents ?? 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadUserPrivateProfile(uid: string): Promise<UserPrivateProfile | null> {
  const path = `users/${uid}/private/profile`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'profile'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      userId: uid,
      fullName: String(d.fullName ?? ''),
      email: String(d.email ?? ''),
      defaultAddress: String(d.defaultAddress ?? ''),
      defaultCity: String(d.defaultCity ?? ''),
      defaultPostalCode: String(d.defaultPostalCode ?? ''),
      defaultCountry: String(d.defaultCountry ?? ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitReview(params: {
  product: HeadphoneProduct;
  user: User;
  rating: number;
  title: string;
  body: string;
  finishPurchased: string;
  verifiedPurchase: boolean;
}): Promise<void> {
  const { product, user, rating, title, body, finishPurchased, verifiedPurchase } = params;
  const cleanTitle = sanitizeText(title, SCHEMA_LIMITS.MAX_REVIEW_TITLE);
  const cleanBody = body.trim().slice(0, SCHEMA_LIMITS.MAX_REVIEW_BODY);
  const cleanAuthor = sanitizeText(
    user.displayName || user.email?.split('@')[0] || 'Verified Listener',
    SCHEMA_LIMITS.MAX_AUTHOR_NAME,
  );
  const cleanFinish = sanitizeText(
    finishPurchased || product.finishes[0] || 'Standard',
    SCHEMA_LIMITS.MAX_FINISH,
  );
  const clampedRating = Math.min(5, Math.max(1, Math.round(rating)));

  if (!cleanTitle || !cleanBody) {
    throw new Error('Please provide both a review headline and detailed feedback.');
  }

  const reviewId = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const reviewRef = doc(db, 'reviews', reviewId);
  const productRef = doc(db, 'products', product.id);

  try {
    await runTransaction(db, async (transaction) => {
      const prodSnap = await transaction.get(productRef);

      if (!prodSnap.exists()) {
        const canonical = CANONICAL_PRODUCTS.find((p) => p.id === product.id);
        if (!canonical) {
          throw new Error('Product catalog entry was not found.');
        }
        transaction.set(productRef, {
          id: canonical.id,
          name: canonical.name,
          sku: canonical.sku,
          category: canonical.category,
          tagline: canonical.tagline,
          description: canonical.description,
          priceCents: canonical.priceCents,
          stockCount: canonical.stockCount,
          lowStockThreshold: canonical.lowStockThreshold,
          ratingSum: canonical.ratingSum + clampedRating,
          ratingCount: canonical.ratingCount + 1,
          driverType: canonical.driverType,
          impedanceOhms: canonical.impedanceOhms,
          frequencyRange: canonical.frequencyRange,
          weightGrams: canonical.weightGrams,
          imageUrl: canonical.imageUrl,
          finishes: canonical.finishes,
          isPublished: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        const existingData = prodSnap.data();
        const prevSum = Number(existingData.ratingSum ?? 0);
        const prevCount = Number(existingData.ratingCount ?? 0);
        transaction.update(productRef, {
          ratingSum: prevSum + clampedRating,
          ratingCount: prevCount + 1,
          updatedAt: serverTimestamp(),
        });
      }

      transaction.set(reviewRef, {
        productId: product.id,
        authorId: user.uid,
        authorName: cleanAuthor,
        rating: clampedRating,
        title: cleanTitle,
        body: cleanBody,
        verifiedPurchase,
        finishPurchased: cleanFinish,
        helpfulCount: 0,
        status: 'published',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reviews/${reviewId}`);
  }
}

export async function markReviewHelpful(reviewId: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, 'reviews', reviewId), {
      helpfulCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function placeOrderTransaction(params: {
  user: User;
  items: CartItem[];
  shipping: ShippingDetails;
  payment: PaymentTokenDetails;
  saveProfile: boolean;
}): Promise<OrderRecord> {
  const { user, items, shipping, payment, saveProfile } = params;
  if (items.length === 0) {
    throw new Error('Your shopping bag is empty.');
  }

  const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const orderNumber = `KW-${String(Math.floor(100000 + Math.random() * 900000))}`;
  const orderRef = doc(db, 'orders', orderId);

  const cleanName = sanitizeText(shipping.customerName, SCHEMA_LIMITS.MAX_CUSTOMER_NAME);
  const cleanEmail = sanitizeText(shipping.customerEmail, SCHEMA_LIMITS.MAX_EMAIL);
  const cleanAddress = sanitizeText(shipping.shippingAddress, SCHEMA_LIMITS.MAX_ADDRESS);
  const cleanCity = sanitizeText(shipping.shippingCity, SCHEMA_LIMITS.MAX_CITY);
  const cleanPostal = sanitizeText(shipping.shippingPostalCode, SCHEMA_LIMITS.MAX_POSTAL);
  const cleanCountry = sanitizeText(shipping.shippingCountry, SCHEMA_LIMITS.MAX_COUNTRY);

  if (!cleanName || !cleanEmail || !cleanAddress || !cleanCity || !cleanPostal || !cleanCountry) {
    throw new Error('Please complete all required shipping fields.');
  }

  try {
    const createdOrder = await runTransaction(db, async (transaction) => {
      // Phase 1: Perform ALL reads before any writes
      const productRefs = items.map((item) => doc(db, 'products', item.productId));
      const productSnaps = await Promise.all(productRefs.map((ref) => transaction.get(ref)));

      let subtotalCents = 0;
      let totalItemCount = 0;
      const resolvedLines: Array<{
        item: CartItem;
        ref: ReturnType<typeof doc>;
        existsInDb: boolean;
        productData: HeadphoneProduct;
        nextStock: number;
      }> = [];

      for (let i = 0; i < items.length; i++) {
        const cartItem = items[i];
        const snap = productSnaps[i];
        const canonical = CANONICAL_PRODUCTS.find((p) => p.id === cartItem.productId);

        if (!snap.exists() && !canonical) {
          throw new Error(`Product ${cartItem.productId} is no longer available.`);
        }

        const currentProduct: HeadphoneProduct = snap.exists()
          ? {
              ...(canonical ?? ({} as HeadphoneProduct)),
              id: snap.id,
              name: String(snap.data().name),
              sku: String(snap.data().sku),
              priceCents: Number(snap.data().priceCents),
              stockCount: Number(snap.data().stockCount),
              lowStockThreshold: Number(snap.data().lowStockThreshold ?? 5),
              ratingSum: Number(snap.data().ratingSum ?? 0),
              ratingCount: Number(snap.data().ratingCount ?? 0),
              driverType: String(snap.data().driverType ?? ''),
              impedanceOhms: Number(snap.data().impedanceOhms ?? 32),
              frequencyRange: String(snap.data().frequencyRange ?? ''),
              weightGrams: Number(snap.data().weightGrams ?? 300),
              imageUrl: String(snap.data().imageUrl ?? canonical?.imageUrl ?? ''),
              finishes: Array.isArray(snap.data().finishes)
                ? snap.data().finishes.map(String)
                : canonical?.finishes ?? ['Standard'],
              category: snap.data().category ?? canonical?.category ?? 'open-back',
              tagline: String(snap.data().tagline ?? canonical?.tagline ?? ''),
              description: String(snap.data().description ?? canonical?.description ?? ''),
              isPublished: Boolean(snap.data().isPublished ?? true),
            }
          : canonical!;

        const qty = Math.min(SCHEMA_LIMITS.MAX_ORDER_QTY_PER_ITEM, Math.max(1, Math.floor(cartItem.quantity)));
        if (currentProduct.stockCount < qty) {
          throw new Error(
            currentProduct.stockCount === 0
              ? `${currentProduct.name} just sold out.`
              : `Only ${currentProduct.stockCount} unit(s) of ${currentProduct.name} remain in stock.`,
          );
        }

        const nextStock = currentProduct.stockCount - qty;
        subtotalCents += currentProduct.priceCents * qty;
        totalItemCount += qty;

        resolvedLines.push({
          item: { ...cartItem, quantity: qty },
          ref: productRefs[i],
          existsInDb: snap.exists(),
          productData: currentProduct,
          nextStock,
        });
      }

      const shippingCents = subtotalCents >= 25000 ? 0 : 1800;
      const taxCents = Math.round(subtotalCents * 0.08);
      const totalCents = subtotalCents + shippingCents + taxCents;

      const summaryParts = resolvedLines.map((l) => `${l.item.quantity}x ${l.productData.name}`);
      const itemSummary = sanitizeText(summaryParts.join(', '), 300);

      // Phase 2: Atomic writes (inventory decrement + order + line items)
      for (const line of resolvedLines) {
        if (!line.existsInDb) {
          transaction.set(line.ref, {
            id: line.productData.id,
            name: line.productData.name,
            sku: line.productData.sku,
            category: line.productData.category,
            tagline: line.productData.tagline,
            description: line.productData.description,
            priceCents: line.productData.priceCents,
            stockCount: line.nextStock,
            lowStockThreshold: line.productData.lowStockThreshold,
            ratingSum: line.productData.ratingSum,
            ratingCount: line.productData.ratingCount,
            driverType: line.productData.driverType,
            impedanceOhms: line.productData.impedanceOhms,
            frequencyRange: line.productData.frequencyRange,
            weightGrams: line.productData.weightGrams,
            imageUrl: line.productData.imageUrl,
            finishes: line.productData.finishes,
            isPublished: true,
            updatedAt: serverTimestamp(),
          });
        } else {
          transaction.update(line.ref, {
            stockCount: line.nextStock,
            updatedAt: serverTimestamp(),
          });
        }
      }

      const orderPayload = {
        orderNumber,
        userId: user.uid,
        customerName: cleanName,
        customerEmail: cleanEmail,
        shippingAddress: cleanAddress,
        shippingCity: cleanCity,
        shippingPostalCode: cleanPostal,
        shippingCountry: cleanCountry,
        paymentMethod: payment.paymentMethod,
        paymentLast4: payment.paymentLast4,
        paymentBrand: sanitizeText(payment.paymentBrand, 24),
        subtotalCents,
        shippingCents,
        taxCents,
        totalCents,
        status: 'confirmed' as const,
        itemCount: totalItemCount,
        itemSummary,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      transaction.set(orderRef, orderPayload);

      resolvedLines.forEach((line, idx) => {
        const lineRef = doc(db, 'orders', orderId, 'items', `item_${idx + 1}`);
        transaction.set(lineRef, {
          orderId,
          productId: line.productData.id,
          productName: sanitizeText(line.productData.name, 100),
          sku: line.productData.sku,
          finish: sanitizeText(line.item.finish, SCHEMA_LIMITS.MAX_FINISH),
          quantity: line.item.quantity,
          unitPriceCents: line.productData.priceCents,
          lineTotalCents: line.productData.priceCents * line.item.quantity,
        });
      });

      if (saveProfile) {
        const profileRef = doc(db, 'users', user.uid, 'private', 'profile');
        transaction.set(profileRef, {
          userId: user.uid,
          fullName: cleanName,
          email: cleanEmail,
          defaultAddress: cleanAddress,
          defaultCity: cleanCity,
          defaultPostalCode: cleanPostal,
          defaultCountry: cleanCountry,
          updatedAt: serverTimestamp(),
        });
      }

      return {
        id: orderId,
        ...orderPayload,
        createdAt: new Date(),
        updatedAt: new Date(),
      } satisfies OrderRecord;
    });

    return createdOrder;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('remain in stock') || error.message.includes('sold out'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }
}

export async function cancelCustomerOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSyncCatalog(): Promise<void> {
  const path = 'products';
  try {
    const batch = writeBatch(db);
    for (const product of CANONICAL_PRODUCTS) {
      const ref = doc(db, 'products', product.id);
      batch.set(
        ref,
        {
          id: product.id,
          name: product.name,
          sku: product.sku,
          category: product.category,
          tagline: product.tagline,
          description: product.description,
          priceCents: product.priceCents,
          stockCount: product.stockCount,
          lowStockThreshold: product.lowStockThreshold,
          ratingSum: product.ratingSum,
          ratingCount: product.ratingCount,
          driverType: product.driverType,
          impedanceOhms: product.impedanceOhms,
          frequencyRange: product.frequencyRange,
          weightGrams: product.weightGrams,
          imageUrl: product.imageUrl,
          finishes: product.finishes,
          isPublished: true,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminUpdateStock(product: HeadphoneProduct, newStock: number): Promise<void> {
  const path = `products/${product.id}`;
  const clamped = Math.max(0, Math.min(500, Math.floor(newStock)));
  try {
    const ref = doc(db, 'products', product.id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: product.id,
        name: product.name,
        sku: product.sku,
        category: product.category,
        tagline: product.tagline,
        description: product.description,
        priceCents: product.priceCents,
        stockCount: clamped,
        lowStockThreshold: product.lowStockThreshold,
        ratingSum: product.ratingSum,
        ratingCount: product.ratingCount,
        driverType: product.driverType,
        impedanceOhms: product.impedanceOhms,
        frequencyRange: product.frequencyRange,
        weightGrams: product.weightGrams,
        imageUrl: product.imageUrl,
        finishes: product.finishes,
        isPublished: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        stockCount: clamped,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

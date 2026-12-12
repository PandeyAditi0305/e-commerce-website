// Security verification harness for the Dirty Dozen payloads against firestore.rules.
// Intended for execution with @firebase/rules-unit-testing in a Firebase Emulator environment.

export interface DirtyDozenCase {
  id: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  description: string;
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    collectionPath: 'products/reference-r1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Non-admin shadow update attempting to lower priceCents to 1 cent',
    payload: { stockCount: 11, priceCents: 1 },
  },
  {
    id: 'DD-02',
    collectionPath: 'products/reference-r1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Non-admin inventory inflation attempting to increase stockCount',
    payload: { stockCount: 999 },
  },
  {
    id: 'DD-03',
    collectionPath: 'reviews/rev_spoof',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Review authorId spoofing another user UID',
    payload: { productId: 'reference-r1', authorId: 'other-uid', rating: 5 },
  },
  {
    id: 'DD-04',
    collectionPath: 'reviews/rev_orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Review referencing a nonexistent productId',
    payload: { productId: 'nonexistent-model', authorId: 'caller-uid', rating: 5 },
  },
  {
    id: 'DD-05',
    collectionPath: 'orders/ord_unverified',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Checkout order write with unverified email token',
    payload: { userId: 'caller-uid', status: 'confirmed' },
  },
  {
    id: 'DD-06',
    collectionPath: 'reviews/rev_timestamp',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Client-forged createdAt timestamp not matching request.time',
    payload: { productId: 'reference-r1', createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 'DD-07',
    collectionPath: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'Unscoped order list query attempting to scrape other users PII',
  },
  {
    id: 'DD-08',
    collectionPath: 'orders/ord_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Buyer attempting to mark own order as delivered',
    payload: { status: 'delivered' },
  },
  {
    id: 'DD-09',
    collectionPath: 'orders/ord_cancelled',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Attempting to mutate a terminal cancelled order',
    payload: { status: 'confirmed' },
  },
  {
    id: 'DD-10',
    collectionPath: 'reviews/invalid$id_poison',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Document ID poisoning with disallowed characters',
  },
  {
    id: 'DD-11',
    collectionPath: 'users/victim-uid/private/profile',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'Cross-user read on private PII profile document',
  },
  {
    id: 'DD-12',
    collectionPath: 'admins/attacker-uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Self-assigned admin privilege escalation',
    payload: { uid: 'attacker-uid' },
  },
];

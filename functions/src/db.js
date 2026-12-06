// Single choke point for Firestore access. ALWAYS the named database `shop2` (D12).
// Requesting the default database throws. No other module may import firebase-admin/firestore.
export const DATABASE_ID = 'shop2';

export function assertShop2(databaseId) {
  if (databaseId !== DATABASE_ID) {
    throw new Error(`Refusing database "${databaseId}": only "${DATABASE_ID}" is allowed (never the default database)`);
  }
  return databaseId;
}

// Adapt an Admin SDK Firestore instance to the small store interface used by the pure logic.
export function makeStore(fs) {
  const ref = (c, id) => fs.collection(c).doc(id);
  const read = async (get, c, id) => { const s = await get(ref(c, id)); return s.exists ? s.data() : null; };
  return {
    newId: (c) => fs.collection(c).doc().id,
    async getDocs(c, ids) {
      const out = {};
      await Promise.all([...new Set(ids)].map(async (id) => { out[id] = await read((r) => r.get(), c, id); }));
      return out;
    },
    async set(c, id, data) { await ref(c, id).set(data); },
    async findCheckoutIdByOrderId(orderId) {
      const q = await fs.collection('checkouts').where('razorpayOrderId', '==', orderId).limit(1).get();
      return q.empty ? null : q.docs[0].id;
    },
    transaction: (fn) => fs.runTransaction((t) => fn({
      get: (c, id) => read((r) => t.get(r), c, id),
      set: (c, id, d) => { t.set(ref(c, id), d); },
      update: (c, id, d) => { t.update(ref(c, id), d); },
    })),
  };
}

let cached;
export async function getStore(adminApp, databaseId = DATABASE_ID) {
  assertShop2(databaseId);
  if (!cached) {
    const { getFirestore } = await import('firebase-admin/firestore');
    cached = makeStore(getFirestore(adminApp, assertShop2(DATABASE_ID)));
  }
  return cached;
}

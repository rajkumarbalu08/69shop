// 69Shop auth module (Priya). STATUS: DISABLED SCAFFOLD. Loads no Firebase.
// Plan: docs/AUTH-PLAN.md. Header contract: docs/auth/HEADER-CONTRACT.md.

// Flip only after Derek's gate (AUTH-PLAN section 9) and after shop2 exists.
const AUTH_LIVE = false;

// Only this Firestore database may ever be used (D12). The shared project
// shop69-1 holds old-platform data in "(default)".
const ALLOWED_DB = 'shop2';

/** Hard guard: throws for any database other than shop2. Call before any db use. */
export function assertShop2(dbId) {
  if (dbId !== ALLOWED_DB) {
    throw new Error('69Shop auth: refusing database "' + dbId + '"; only "' + ALLOWED_DB + '" is allowed');
  }
  return dbId;
}

const SIGNED_OUT = Object.freeze({ state: 'out' });

function publish(auth, live) {
  window.SHOP_AUTH = auth;
  window.SHOP_AUTH_LIVE = live;
  window.dispatchEvent(new CustomEvent('shop-auth', { detail: auth }));
}

/**
 * Map a user plus decoded ID-token claims to the header contract.
 * Role comes ONLY from custom claims (never the users doc, never the client).
 * Unknown or missing claim => 'shopper'.
 */
export function mapUserToContract(user, claims) {
  if (!user) return { state: 'out' };
  const c = claims || {};
  const role = (c.role === 'brand' && c.brandId) ? 'brand' : (c.role === 'admin' ? 'admin' : 'shopper');
  const name = user.displayName || (user.email ? String(user.email).split('@')[0] : '') || 'Account';
  return { state: 'in', role, name };
}

/** Entry point. While AUTH_LIVE is false it only publishes the signed-out state. */
export function initAuth() {
  if (!AUTH_LIVE) {
    publish({ state: 'out' }, false);
    return;
  }
  // DISABLED (enable later, in this order):
  // 1. Dynamic-import pinned Firebase modular SDK from the CDN (exact version).
  // 2. initializeApp(config) with public web config; activate App Check.
  // 3. assertShop2('shop2'); db = getFirestore(app, 'shop2').
  // 4. onAuthStateChanged(auth, async (user) => {
  //      if (!user) return publish({ state: 'out' }, true);
  //      const t = await user.getIdTokenResult();
  //      publish(mapUserToContract(user, t.claims), true);
  //      // first sign-in only: create users/{uid} in shop2 (role 'shopper')
  //    });
  throw new Error('AUTH_LIVE is true but the live implementation is not written yet');
}

/** DISABLED. Future: signInWithPopup(auth, new GoogleAuthProvider()). Never creates accounts server-side. */
export async function signInWithGoogle() {
  if (!AUTH_LIVE) throw new Error('Sign-in is not enabled yet');
  throw new Error('Not implemented');
}

/** DISABLED. Future: signOut(auth) then publish({state:'out'}). */
export async function signOut() {
  if (!AUTH_LIVE) { publish({ state: 'out' }, false); return; }
  throw new Error('Not implemented');
}

// Phone one-time codes (held for SMS cost) and email link (later): intentionally no stubs.

// Catalog access. Reads Firestore `products`; falls back to a built-in demo catalog
// so the storefront always renders (empty collection, offline, or restrictive rules).
import { db, collection, getDocs } from './firebase.js';

export const CATEGORIES = ['Electronics', 'Fashion', 'Home', 'Beauty', 'Sports', 'Books'];

const demo = (id, name, category, price, mrp, rating, reviews, desc, stock = 25) =>
  ({ id, name, category, price, mrp, rating, reviews, description: desc, stock, demo: true });

export const DEMO_PRODUCTS = [
  demo('d1', 'Wireless Noise-Cancelling Headphones', 'Electronics', 4999, 7999, 4.5, 1284, 'Over-ear Bluetooth 5.3 headphones with active noise cancellation and 40 hours of battery life.'),
  demo('d2', 'Smart Fitness Band', 'Electronics', 1999, 3499, 4.2, 892, 'AMOLED display, heart-rate and SpO2 tracking, 14-day battery, IP68 water resistance.'),
  demo('d3', 'Portable Bluetooth Speaker', 'Electronics', 2499, 3999, 4.4, 640, '20W stereo sound, deep bass and 12 hours of playtime. Splash-proof for the outdoors.'),
  demo('d4', 'Classic Cotton Crew T-Shirt', 'Fashion', 499, 899, 4.1, 2210, 'Breathable 100% combed cotton in a regular fit. Pre-shrunk and built for daily wear.', 80),
  demo('d5', 'Slim-Fit Stretch Denim Jeans', 'Fashion', 1299, 2199, 4.3, 1530, 'Mid-rise slim fit denim with comfort stretch and reinforced stitching.', 60),
  demo('d6', 'Everyday Canvas Backpack', 'Fashion', 999, 1799, 4.6, 980, '25L backpack with padded laptop sleeve, water-resistant canvas and YKK zips.'),
  demo('d7', 'Ceramic Dinner Set (18 pcs)', 'Home', 2299, 3999, 4.4, 410, 'Microwave and dishwasher safe stoneware set for six with a matte glaze finish.'),
  demo('d8', 'Memory Foam Pillow (Pack of 2)', 'Home', 1199, 1999, 4.2, 760, 'Contoured cervical support pillows with removable, washable bamboo covers.'),
  demo('d9', 'LED Desk Lamp with Wireless Charger', 'Home', 1599, 2499, 4.5, 530, 'Touch dimming, 5 colour modes, and a 10W Qi pad built into the base.'),
  demo('d10', 'Vitamin C Face Serum 30ml', 'Beauty', 649, 999, 4.3, 1870, 'Brightening serum with 15% vitamin C and hyaluronic acid. Dermatologically tested.'),
  demo('d11', 'Yoga Mat 6mm Anti-Slip', 'Sports', 799, 1499, 4.4, 1120, 'High-density TPE mat with alignment lines and a free carry strap.'),
  demo('d12', 'Adjustable Dumbbell Set 20kg', 'Sports', 3499, 5499, 4.6, 345, 'Quick-adjust plates with a non-slip grip and a compact storage tray.', 12),
  demo('d13', 'Atomic Habits (Paperback)', 'Books', 399, 699, 4.8, 5240, 'An easy and proven way to build good habits and break bad ones by James Clear.', 120),
  demo('d14', 'The Psychology of Money', 'Books', 349, 599, 4.7, 4310, 'Timeless lessons on wealth, greed and happiness by Morgan Housel.', 120),
];

let cache = null;

export async function loadProducts(force = false) {
  if (cache && !force) return cache;
  try {
    const snap = await getDocs(collection(db, 'products'));
    const live = snap.docs.map((d) => normalize(d.id, d.data())).filter((p) => p.name && p.price >= 0);
    cache = live.length ? live : DEMO_PRODUCTS;
  } catch (err) {
    console.warn('Firestore products unavailable, using demo catalog:', err.code || err.message);
    cache = DEMO_PRODUCTS;
  }
  return cache;
}

export async function getProduct(id) {
  return (await loadProducts()).find((p) => p.id === id) || null;
}

function normalize(id, d) {
  const price = Number(d.price ?? 0);
  return {
    id,
    name: d.name || d.title || '',
    category: d.category || 'Other',
    price,
    mrp: Number(d.mrp ?? d.originalPrice ?? price),
    rating: Number(d.rating ?? 0),
    reviews: Number(d.reviews ?? 0),
    description: d.description || '',
    image: d.image || d.imageUrl || '',
    stock: Number(d.stock ?? 99),
  };
}

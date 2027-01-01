/**
 * Seeds starter demo data (categories + products) so the admin dashboard has
 * something to list while the CRUD modules are being built.
 * Destructive: clears categories/products/product_images before inserting.
 * Usage: npm run seed
 */
import bcrypt from 'bcryptjs';
import { getPool, closePool } from '../src/db/pool.js';

const categories = [
  { name: 'Home Appliances', slug: 'home-appliances', description: 'Refrigerators, washing machines, air conditioners and daily home essentials.', sortOrder: 1 },
  { name: 'Kitchen & Dining', slug: 'kitchen-dining', description: 'Cookers, microwaves, kettles, blenders, cookware and tableware.', sortOrder: 2 },
  { name: 'TV, Audio & Sound', slug: 'tv-audio', description: 'Televisions, home theatres, speakers and audio accessories.', sortOrder: 3 },
  { name: 'Electronics & Computers', slug: 'electronics-computers', description: 'Laptops, phones, printers and computer accessories.', sortOrder: 4 },
  { name: 'Furniture & Living', slug: 'furniture-living', description: 'Sofas, storage, TV stands and home organisation.', sortOrder: 5 },
];

// [name, categorySlug, sku, price, comparePrice, stock, status, featured, shortDescription]
const products = [
  ['Hisense 205L Double Door Refrigerator', 'home-appliances', 'IKI-HS205', 985000, 1090000, 14, 'published', 1, 'Low-noise top-mount refrigerator with a separate freezer and adjustable shelves.'],
  ['Westpoint 120L Single Door Fridge', 'home-appliances', 'IKI-WP120', 545000, null, 9, 'published', 0, 'Compact single-door refrigerator ideal for small households and offices.'],
  ['Hisense 7kg Front Load Washing Machine', 'home-appliances', 'IKI-HS7FL', 1150000, 1290000, 6, 'published', 1, 'Fully automatic front-loading washer with quick-wash and energy-saving modes.'],
  ['Nikai 6kg Twin Tub Washing Machine', 'home-appliances', 'IKI-NK6TT', 520000, null, 11, 'published', 0, 'Durable twin-tub washer with separate wash and spin compartments.'],
  ['Hisense 1.5HP Split Air Conditioner', 'home-appliances', 'IKI-HSAC15', 700000, 790000, 5, 'published', 0, 'Fast-cooling split air conditioner with remote control and quiet operation.'],
  ['Nikai 3-Tap Water Dispenser', 'home-appliances', 'IKI-NKWD3', 285000, null, 0, 'draft', 0, 'Hot, normal and cold water dispenser for homes and offices.'],
  ['Bruhm 60x60 Standing Cooker (3 Gas + 1 Electric)', 'kitchen-dining', 'IKI-BR60', 680000, null, 8, 'published', 1, 'Free-standing cooker with three gas burners, one electric plate and an electric oven.'],
  ['Homebase 50x50 Standing Cooker', 'kitchen-dining', 'IKI-HB50', 575000, 620000, 12, 'published', 0, 'Compact standing cooker with auto-ignition and tempered glass top.'],
  ['Ariston 60cm Built-in Electric Oven', 'kitchen-dining', 'IKI-AR60', 1100000, 1300000, 4, 'published', 1, 'Multifunction built-in oven with forced-air cooking and stainless steel finish.'],
  ['Digiwave 90L Electric Oven', 'kitchen-dining', 'IKI-DG90', 350000, null, 7, 'draft', 0, 'Large-capacity electric oven with grill and rotisserie functions.'],
  ['Homebase 2-Burner Gas Cooktop', 'kitchen-dining', 'IKI-HB2GT', 185000, 210000, 15, 'published', 0, 'Built-in two-burner gas cooktop with tempered glass surface.'],
  ['Kenwood 20L Microwave Oven', 'kitchen-dining', 'IKI-KW20MW', 230000, 240000, 10, 'published', 0, 'Countertop microwave with five power levels and timer control.'],
  ['Nikai 1.8L Electric Kettle', 'kitchen-dining', 'IKI-NK18K', 65000, 79000, 30, 'published', 0, 'Cordless stainless steel kettle with auto shut-off and boil-dry protection.'],
  ['Homebase 1.5L Heavy Duty Blender', 'kitchen-dining', 'IKI-HB15BL', 145000, null, 21, 'published', 0, 'Powerful blender with grinder attachment and stainless steel blades.'],
  ['Kenwood 2.8L Rice Cooker', 'kitchen-dining', 'IKI-KW28RC', 135000, null, 18, 'published', 0, 'Family-size rice cooker with keep-warm function and steamer tray.'],
  ['Aardee 60L Oven Toaster with Rotisserie', 'kitchen-dining', 'IKI-AR60OT', 320000, null, 6, 'draft', 0, 'Large oven toaster with convection, grill and rotisserie.'],
  ['Dessini 7-Piece Non-Stick Cookware Set', 'kitchen-dining', 'IKI-DS7CW', 185000, null, 13, 'published', 0, 'Complete cookware set with non-stick coating and glass lids.'],
  ['Hisense 43" Smart LED TV', 'tv-audio', 'IKI-HS43TV', 640000, 699000, 9, 'published', 1, 'Full HD smart television with built-in apps and USB playback.'],
  ['Samsung 55" Crystal UHD 4K TV', 'tv-audio', 'IKI-SM55TV', 1380000, null, 4, 'published', 1, '4K crystal UHD television with HDR and slim bezel design.'],
  ['LG 1000W 5.1 Home Theater System', 'tv-audio', 'IKI-LG1000HT', 780000, null, 3, 'published', 0, 'Cinema-style home theater with subwoofer, Bluetooth and USB input.'],
  ['Skywood 120W Party Speaker', 'tv-audio', 'IKI-SW120SP', 270000, 300000, 16, 'published', 0, 'Rechargeable party speaker with wireless microphone and FM radio.'],
  ['Sony Wireless Noise-Cancelling Headphones', 'tv-audio', 'IKI-SN-NC', 420000, null, 8, 'draft', 0, 'Over-ear Bluetooth headphones with active noise cancellation.'],
  ['HP EliteBook 840 G5 Core i5 Laptop', 'electronics-computers', 'IKI-HP840G5', 950000, null, 7, 'published', 1, 'Refurbished business laptop with 8GB RAM and 256GB SSD.'],
  ['Samsung Galaxy A55 8GB/256GB', 'electronics-computers', 'IKI-SGA55', 780000, 820000, 12, 'published', 0, 'Dual-SIM smartphone with AMOLED display and 50MP camera.'],
  ['HP LaserJet M111w Wireless Printer', 'electronics-computers', 'IKI-HPM111', 310000, null, 5, 'draft', 0, 'Compact monochrome laser printer with Wi-Fi and mobile printing.'],
  ['Luxury L-Shape Fabric Sofa Set', 'furniture-living', 'IKI-SOFA-LS', 1650000, null, 2, 'published', 1, 'Six-seater L-shaped sofa in soft grey fabric with a sturdy frame.'],
  ['5-Tier Kitchen Storage Rack', 'furniture-living', 'IKI-RACK5', 145000, null, 20, 'published', 0, 'Space-saving multi-tier rack for kitchens, pantries and stores.'],
];

const pool = getPool();

try {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM product_images');
    await conn.query('DELETE FROM products');
    await conn.query('DELETE FROM categories');
    await conn.query('ALTER TABLE products AUTO_INCREMENT = 1');
    await conn.query('ALTER TABLE product_images AUTO_INCREMENT = 1');
    await conn.query('ALTER TABLE categories AUTO_INCREMENT = 1');

    const categoryIds = new Map();
    for (const category of categories) {
      const [result] = await conn.query(
        'INSERT INTO categories (name, slug, description, sort_order, is_active) VALUES (?, ?, ?, ?, 1)',
        [category.name, category.slug, category.description, category.sortOrder],
      );
      categoryIds.set(category.slug, result.insertId);
    }

    const now = Date.now();
    let index = 0;
    for (const [name, categorySlug, sku, price, comparePrice, stock, status, featured, shortDescription] of products) {
      const createdAt = new Date(now - index * 24 * 60 * 60 * 1000);
      const slug = name
        .toLowerCase()
        .replace(/["']/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      await conn.query(
        `INSERT INTO products
          (category_id, name, slug, sku, short_description, price, compare_price, stock, status, is_featured, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [categoryIds.get(categorySlug), name, slug, sku, shortDescription, price, comparePrice, stock, status, featured, createdAt, createdAt],
      );
      index += 1;
    }

    await conn.commit();
    console.log(`Seeded ${categories.length} categories and ${products.length} products.`);

    // Default admin for local development (admins are never deleted by a re-seed).
    const [[adminCount]] = await conn.query('SELECT COUNT(*) AS total FROM admin_users');
    if (Number(adminCount.total) === 0) {
      const adminEmail = String(process.env.ADMIN_EMAIL || 'admin@example.com').trim().toLowerCase();
      const adminPassword = String(process.env.ADMIN_PASSWORD || 'Admin@12345');
      const passwordHash = await bcrypt.hash(adminPassword, 10);
      await conn.query(
        'INSERT INTO admin_users (name, email, password_hash) VALUES (?, ?, ?)',
        ['Store Administrator', adminEmail, passwordHash],
      );
      console.log(`Seeded admin login: ${adminEmail} / ${adminPassword} (change it with npm run admin:create -- --reset)`);
    }
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
} finally {
  await closePool();
}

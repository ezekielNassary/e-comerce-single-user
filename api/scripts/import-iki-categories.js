/**
 * Import the IKI Group category tree (departments + subcategories) into ecom_single_user.
 *
 * Source defaults to the sibling IKI storefront project:
 *   ../iki-group-ecommerce/server/data/categories.json
 * Usage:
 *   npm --prefix api run categories:import-iki
 *   npm --prefix api run categories:import-iki -- --file /path/to/categories.json
 *
 * Safe to re-run: matches existing categories by slug, then by name (so the seeded
 * "Electronics & Computers" / electronics-computers row is reused, not duplicated).
 * Existing slugs are never rewritten. New categories are appended (sort order kept).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as categoryModel from '../src/models/category.model.js';
import { slugify } from '../src/services/category.service.js';
import { closePool } from '../src/db/pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_FILE = path.resolve(__dirname, '../../../iki-group-ecommerce/server/data/categories.json');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith('--')) {
      args[argv[i].slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const sourceFile = path.resolve(args.file || DEFAULT_FILE);

if (!fs.existsSync(sourceFile)) {
  console.error(`Category source file not found: ${sourceFile}`);
  process.exit(1);
}

const source = JSON.parse(fs.readFileSync(sourceFile, 'utf8'));
if (!Array.isArray(source)) {
  console.error('Expected a JSON array of departments with optional children.');
  process.exit(1);
}

const stats = { departmentsCreated: 0, departmentsMatched: 0, childrenCreated: 0, childrenMatched: 0 };

async function uniqueSlug(base, ignoreId = null) {
  let candidate = base || 'category';
  let suffix = 2;
  while (await categoryModel.slugTaken(candidate, ignoreId)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

async function findExisting({ slug, name, parentId = null }) {
  const bySlug = slug ? await categoryModel.findBySlug(slug) : null;
  if (bySlug) return bySlug;
  const rows = await categoryModel.findAll();
  return rows.find((row) => row.name.toLowerCase() === String(name).toLowerCase() && (row.parent_id ?? null) === parentId) || null;
}

try {
  let deptOrder = 1;

  for (const dept of source) {
    const deptName = String(dept.name || '').trim();
    if (!deptName) continue;
    const deptSlug = slugify(dept.slug || deptName);
    let row = await findExisting({ slug: deptSlug, name: deptName });

    if (row) {
      // Keep the existing slug (products may point at it) but refresh the name/order.
      await categoryModel.update(row.id, { name: deptName, parent_id: null, is_active: 1, sort_order: dept.sortOrder ?? deptOrder });
      stats.departmentsMatched += 1;
    } else {
      const id = await categoryModel.create({
        name: deptName,
        slug: await uniqueSlug(deptSlug),
        description: null,
        image: null,
        parentId: null,
        isActive: true,
        sortOrder: deptOrder,
      });
      row = await categoryModel.findById(id);
      stats.departmentsCreated += 1;
    }
    deptOrder += 1;

    // The API serves local uploads; don't copy IKI's /uploads paths blindly.
    const children = Array.isArray(dept.children) ? dept.children : [];
    let childOrder = 1;
    for (const child of children) {
      const childName = String(child.name || '').trim();
      if (!childName) continue;
      const childSlug = slugify(child.slug || childName);
      const existingChild = await findExisting({ slug: childSlug, name: childName, parentId: row.id });

      if (existingChild) {
        await categoryModel.update(existingChild.id, { name: childName, parent_id: row.id, is_active: 1, sort_order: childOrder });
        stats.childrenMatched += 1;
      } else {
        await categoryModel.create({
          name: childName,
          slug: await uniqueSlug(childSlug),
          description: null,
          image: null,
          parentId: row.id,
          isActive: true,
          sortOrder: childOrder,
        });
        stats.childrenCreated += 1;
      }
      childOrder += 1;
    }
  }

  console.log(`Imported IKI categories from ${sourceFile}`);
  console.log(
    `Departments: ${stats.departmentsCreated} created, ${stats.departmentsMatched} matched · ` +
    `Subcategories: ${stats.childrenCreated} created, ${stats.childrenMatched} matched`,
  );
} finally {
  await closePool();
}

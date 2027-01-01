/**
 * Create or reset the single admin user.
 *
 * Usage:
 *   npm run admin:create -- --name "Store Admin" --email admin@example.com --password "Secret@123" [--reset]
 *   (or set ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD in api/.env)
 */
import * as adminModel from '../src/models/adminUser.model.js';
import { hashPassword } from '../src/services/auth.service.js';
import { closePool } from '../src/db/pool.js';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--reset') {
      args.reset = true;
    } else if (token.startsWith('--')) {
      args[token.slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const args = parseArgs(process.argv.slice(2));
const name = String(args.name || process.env.ADMIN_NAME || 'Store Administrator').trim();
const email = String(args.email || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = String(args.password || process.env.ADMIN_PASSWORD || '');

if (!EMAIL_RE.test(email)) {
  console.error('A valid admin email is required (--email or ADMIN_EMAIL).');
  process.exit(1);
}
if (password.length < 8) {
  console.error('Admin password must be at least 8 characters (--password or ADMIN_PASSWORD).');
  process.exit(1);
}

try {
  const existing = await adminModel.findByEmail(email);
  if (existing) {
    if (!args.reset) {
      console.error(`Admin ${email} already exists. Re-run with --reset to change the password.`);
      process.exitCode = 1;
    } else {
      await adminModel.updatePassword(existing.id, await hashPassword(password));
      console.log(`Password reset for admin ${email}.`);
    }
  } else {
    const passwordHash = await hashPassword(password);
    const id = await adminModel.create({ name, email, passwordHash });
    console.log(`Created admin #${id}: ${email}`);
  }
} finally {
  await closePool();
}

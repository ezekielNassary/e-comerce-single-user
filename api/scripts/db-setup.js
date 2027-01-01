/**
 * Applies api/database/schema.sql to the configured database.
 * The database and app user must exist first (see README → Database setup).
 * Usage: npm run db:setup
 */
import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { config, API_ROOT } from '../src/config/index.js';

const schemaPath = path.join(API_ROOT, 'database', 'schema.sql');
const sql = fs.readFileSync(schemaPath, 'utf8');

const connection = await mysql.createConnection({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  multipleStatements: true,
  allowPublicKeyRetrieval: true,
});

try {
  await connection.query(sql);
  const [tables] = await connection.query('SHOW TABLES');
  const names = tables.map((row) => Object.values(row)[0]);
  console.log(`Applied schema to ${config.db.database}: ${names.join(', ')}`);
} finally {
  await connection.end();
}

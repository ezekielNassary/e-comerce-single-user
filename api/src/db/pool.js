import mysql from 'mysql2/promise';
import { config } from '../config/index.js';

let pool = null;

/**
 * Lazy pool: the process must be able to boot (and answer /health) even when
 * MySQL is down; readiness checks report the outage instead.
 */
export function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: config.db.host,
      port: config.db.port,
      user: config.db.user,
      password: config.db.password,
      database: config.db.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: 'utf8mb4',
      timezone: 'Z',
      dateStrings: false,
      // MySQL 8.4 caching_sha2_password over plain TCP (localhost dev).
      allowPublicKeyRetrieval: true,
    });

    // Keep every session in UTC so CURRENT_TIMESTAMP and DEFAULT values agree
    // with the `timezone: 'Z'` conversion the driver applies on read.
    pool.on('connection', (connection) => {
      connection.query("SET time_zone = '+00:00'");
    });
  }
  return pool;
}

/** Run a query and return only the rows. */
export async function query(sql, params = []) {
  const [rows] = await getPool().execute(sql, params);
  return rows;
}

/** Run a write statement and return the mysql2 OkPacket (insertId, affectedRows…). */
export async function execute(sql, params = []) {
  const [result] = await getPool().execute(sql, params);
  return result;
}

/** Ping MySQL and return the round-trip latency in ms. */
export async function ping() {
  const started = process.hrtime.bigint();
  await getPool().query('SELECT 1');
  const elapsedNs = process.hrtime.bigint() - started;
  return Number(elapsedNs) / 1e6;
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

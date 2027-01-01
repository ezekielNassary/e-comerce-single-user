import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { config } from '../config/index.js';
import { ApiError } from '../utils/ApiError.js';

/** Product image uploads → api/uploads/products (served at /uploads/products/...). */
export const productUploadDir = path.join(config.uploadDir, 'products');
fs.mkdirSync(productUploadDir, { recursive: true });

const ALLOWED_TYPES = new Map([
  ['image/jpeg', '.jpg'],
  ['image/pjpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
]);

export const MAX_IMAGES_PER_REQUEST = 8;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, productUploadDir),
  filename: (req, file, cb) => {
    const ext = ALLOWED_TYPES.get(file.mimetype) || path.extname(file.originalname || '').toLowerCase() || '.jpg';
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

export const uploadProductImages = multer({
  storage,
  limits: { files: MAX_IMAGES_PER_REQUEST, fileSize: MAX_IMAGE_BYTES },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_TYPES.has(file.mimetype)) {
      cb(new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Only JPG, PNG, WEBP or GIF images are allowed'));
      return;
    }
    cb(null, true);
  },
}).array('images', MAX_IMAGES_PER_REQUEST);

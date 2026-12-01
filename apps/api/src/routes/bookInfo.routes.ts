import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, requireAdmin, AuthenticatedRequest } from '../middleware/auth';
import { BOOK_INFO_DIR } from '../config/paths';

const prisma = new PrismaClient();
const router = Router();

const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mime) || !ALLOWED_EXTENSIONS.has(ext)) {
      return cb(new Error('Invalid image format. Only JPG, JPEG, PNG, WEBP, and GIF files are allowed.'));
    }
    cb(null, true);
  },
});

const handleImageUpload = (req: Request, res: Response, next: NextFunction) => {
  upload.single('image')(req, res, (err: any) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'Image file size must be 10 MB or less.' });
      }
      return res.status(400).json({ error: err.message || 'Image upload failed.' });
    }
    next();
  });
};

/**
 * Verifies magic header bytes so disguised non-image files are rejected.
 */
const hasValidImageMagicBytes = (buffer: Buffer, ext: string): boolean => {
  if (!buffer || buffer.length < 12) return false;

  if (ext === '.jpg' || ext === '.jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === '.png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (ext === '.gif') {
    const header = buffer.subarray(0, 6).toString('ascii');
    return header === 'GIF87a' || header === 'GIF89a';
  }
  if (ext === '.webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
};

const persistUploadedImage = (file: Express.Multer.File): string => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext) || !hasValidImageMagicBytes(file.buffer, ext)) {
    throw new Error('Uploaded file is not a valid JPG, PNG, WEBP, or GIF image.');
  }

  if (!fs.existsSync(BOOK_INFO_DIR)) {
    fs.mkdirSync(BOOK_INFO_DIR, { recursive: true });
  }

  const filename = `book-info-${Date.now()}-${uuidv4()}${ext}`;
  const targetPath = path.resolve(BOOK_INFO_DIR, filename);

  if (!targetPath.startsWith(BOOK_INFO_DIR + path.sep)) {
    throw new Error('Invalid storage path.');
  }

  fs.writeFileSync(targetPath, file.buffer);
  return `/uploads/book-info/${filename}`;
};

const removeStoredImageIfLocal = (imageUrl?: string | null) => {
  if (!imageUrl || !imageUrl.startsWith('/uploads/book-info/')) return;
  try {
    const filename = path.basename(imageUrl.split('?')[0]);
    const targetPath = path.resolve(BOOK_INFO_DIR, filename);
    if (
      targetPath.startsWith(BOOK_INFO_DIR + path.sep) &&
      fs.existsSync(targetPath) &&
      fs.statSync(targetPath).isFile()
    ) {
      fs.unlinkSync(targetPath);
    }
  } catch (err) {
    console.warn('[BookInfo] Failed to clean up old image file:', err);
  }
};

// GET all Book Information entries (Public)
router.get('/', async (_req: Request, res: Response) => {
  try {
    const items = await prisma.bookInfo.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return res.json(items);
  } catch (err: any) {
    console.error('[BookInfo] Failed to fetch book information list:', err);
    return res.status(500).json({ error: 'Failed to load book information.' });
  }
});

// GET single Book Information entry by ID (Public)
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const item = await prisma.bookInfo.findUnique({
      where: { id: req.params.id },
    });
    if (!item) {
      return res.status(404).json({ error: 'Book information not found.' });
    }
    return res.json(item);
  } catch (err: any) {
    console.error('[BookInfo] Failed to fetch book information item:', err);
    return res.status(500).json({ error: 'Failed to load book information.' });
  }
});

// POST create a new Book Information entry (Admin only)
router.post(
  '/',
  authenticateToken,
  requireAdmin,
  handleImageUpload,
  async (req: AuthenticatedRequest, res: Response) => {
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawDescription = typeof req.body?.description === 'string' ? req.body.description.trim() : '';

    if (!rawName) {
      return res.status(400).json({ error: 'Book name is required.' });
    }
    if (rawName.length > 300) {
      return res.status(400).json({ error: 'Book name must be 300 characters or fewer.' });
    }
    if (!rawDescription) {
      return res.status(400).json({ error: 'About the book description is required.' });
    }
    if (rawDescription.length > 15000) {
      return res.status(400).json({ error: 'Description must be 15,000 characters or fewer.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Book cover image is required.' });
    }

    let savedImageUrl = '';
    try {
      savedImageUrl = persistUploadedImage(req.file);
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Invalid image file.' });
    }

    try {
      const created = await prisma.bookInfo.create({
        data: {
          name: rawName,
          description: rawDescription,
          imageUrl: savedImageUrl,
        },
      });
      return res.status(201).json(created);
    } catch (err: any) {
      // Roll back uploaded file if database insert fails
      removeStoredImageIfLocal(savedImageUrl);
      console.error('[BookInfo] Failed to create book information:', err);
      return res.status(500).json({ error: 'Failed to save book information.' });
    }
  }
);

// PUT update an existing Book Information entry (Admin only)
router.put(
  '/:id',
  authenticateToken,
  requireAdmin,
  handleImageUpload,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const existing = await prisma.bookInfo.findUnique({
        where: { id: req.params.id },
      });
      if (!existing) {
        return res.status(404).json({ error: 'Book information not found.' });
      }

      const nextName =
        req.body?.name !== undefined
          ? (typeof req.body.name === 'string' ? req.body.name.trim() : '')
          : existing.name;
      const nextDescription =
        req.body?.description !== undefined
          ? (typeof req.body.description === 'string' ? req.body.description.trim() : '')
          : existing.description;

      if (!nextName) {
        return res.status(400).json({ error: 'Book name cannot be empty.' });
      }
      if (nextName.length > 300) {
        return res.status(400).json({ error: 'Book name must be 300 characters or fewer.' });
      }
      if (!nextDescription) {
        return res.status(400).json({ error: 'About the book description cannot be empty.' });
      }
      if (nextDescription.length > 15000) {
        return res.status(400).json({ error: 'Description must be 15,000 characters or fewer.' });
      }

      let nextImageUrl = existing.imageUrl;
      let newImageSavedUrl = '';

      if (req.file) {
        try {
          newImageSavedUrl = persistUploadedImage(req.file);
          nextImageUrl = newImageSavedUrl;
        } catch (err: any) {
          return res.status(400).json({ error: err.message || 'Invalid image file.' });
        }
      }

      try {
        const updated = await prisma.bookInfo.update({
          where: { id: existing.id },
          data: {
            name: nextName,
            description: nextDescription,
            imageUrl: nextImageUrl,
          },
        });

        if (newImageSavedUrl && existing.imageUrl && existing.imageUrl !== newImageSavedUrl) {
          removeStoredImageIfLocal(existing.imageUrl);
        }

        return res.json(updated);
      } catch (err: any) {
        if (newImageSavedUrl) {
          removeStoredImageIfLocal(newImageSavedUrl);
        }
        throw err;
      }
    } catch (err: any) {
      console.error('[BookInfo] Failed to update book information:', err);
      return res.status(500).json({ error: 'Failed to update book information.' });
    }
  }
);

// DELETE a Book Information entry (Admin only)
router.delete(
  '/:id',
  authenticateToken,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const existing = await prisma.bookInfo.findUnique({
        where: { id: req.params.id },
      });
      if (!existing) {
        return res.status(404).json({ error: 'Book information not found.' });
      }

      await prisma.bookInfo.delete({
        where: { id: existing.id },
      });

      removeStoredImageIfLocal(existing.imageUrl);

      return res.json({ message: 'Book information deleted successfully.', id: existing.id });
    } catch (err: any) {
      console.error('[BookInfo] Failed to delete book information:', err);
      return res.status(500).json({ error: 'Failed to delete book information.' });
    }
  }
);

export default router;

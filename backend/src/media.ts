import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { z } from 'zod';
import type { Config } from './config.js';
import { Content, Media } from './models.js';
import { ApiError } from './security.js';
import { audit, pagination, validId } from './content.js';

export function fileType(buffer: Buffer): {
  mime: string;
  format: string;
  resourceType: 'image' | 'raw';
} {
  if (
    buffer.subarray(0, 5).toString() === '%PDF-' &&
    buffer.subarray(-1024).includes(Buffer.from('%%EOF'))
  )
    return { mime: 'application/pdf', format: 'pdf', resourceType: 'raw' };
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
    return { mime: 'image/png', format: 'png', resourceType: 'image' };
  if (buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255)
    return { mime: 'image/jpeg', format: 'jpg', resourceType: 'image' };
  if (buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP')
    return { mime: 'image/webp', format: 'webp', resourceType: 'image' };
  throw new ApiError(400, 'Upload a PNG, JPEG, WebP image or valid PDF');
}
export function mediaProvider(config: Config) {
  const options = {
    cloud_name: config.CLOUDINARY_CLOUD_NAME,
    api_key: config.CLOUDINARY_API_KEY,
    api_secret: config.CLOUDINARY_API_SECRET,
    secure: true,
  };
  function configured() {
    if (!options.cloud_name || !options.api_key || !options.api_secret)
      throw new ApiError(503, 'Media storage is not configured');
  }
  return {
    async upload(buffer: Buffer, type: ReturnType<typeof fileType>) {
      configured();
      return new Promise<{ public_id: string; bytes: number }>((resolve, reject) => {
        cloudinary.uploader
          .upload_stream(
            {
              ...options,
              resource_type: type.resourceType,
              type: 'authenticated',
              folder: 'therushcode',
              ...(type.resourceType === 'image'
                ? { format: type.format }
                : { public_id: randomUUID() + '.pdf' }),
            },
            (error, result) => {
              if (error || !result) reject(new ApiError(502, 'Media provider rejected upload'));
              else resolve(result);
            },
          )
          .end(buffer);
      });
    },
    async remove(publicId: string, resourceType: string) {
      configured();
      await cloudinary.uploader.destroy(publicId, {
        ...options,
        resource_type: resourceType,
        type: 'authenticated',
        invalidate: true,
      });
    },
    url(publicId: string, resourceType: string, attachment = false) {
      configured();
      return cloudinary.utils.private_download_url(publicId, '', {
        ...options,
        resource_type: resourceType,
        type: 'authenticated',
        expires_at: Math.floor(Date.now() / 1000) + 60,
        attachment,
      });
    },
  };
}
export type MediaProvider = ReturnType<typeof mediaProvider>;
export async function mediaUsage(id: string, publishedOnly = false) {
  const records = await Content.find(
    publishedOnly ? { 'data.publicationStatus': 'published' } : {},
  );
  const path = '/api/v1/media/' + id;
  return records
    .filter((record) => JSON.stringify(record.data).includes(path))
    .map((record) => ({ id: record.id, title: record.data.title, kind: record.kind }));
}
export function mediaRouter(provider: MediaProvider) {
  const router = Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 4 * 1024 * 1024, files: 1, fields: 2 },
  });
  router.get('/', async (req, res) => {
    const { page, limit } = pagination(req.query);
    const filter =
      typeof req.query.search === 'string'
        ? {
            name: {
              $regex: req.query.search.slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
              $options: 'i',
            },
          }
        : {};
    const [items, total] = await Promise.all([
      Media.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Media.countDocuments(filter),
    ]);
    res.json({
      items: await Promise.all(
        items.map(async (item) => ({
          id: item.id,
          name: item.name,
          alt: item.alt,
          contentType: item.contentType,
          bytes: item.bytes,
          path: '/api/v1/media/' + item.id,
          usages: await mediaUsage(item.id),
        })),
      ),
      total,
      page,
      limit,
    });
  });
  router.post('/', upload.single('file'), async (req, res) => {
    if (!req.file) throw new ApiError(400, 'Choose a file');
    const type = fileType(req.file.buffer);
    if (req.file.mimetype !== type.mime)
      throw new ApiError(400, 'File content does not match its declared type');
    const uploaded = await provider.upload(req.file.buffer, type);
    let item;
    try {
      item = await Media.create({
        name: req.file.originalname.slice(0, 180),
        alt: z.string().max(500).catch('').parse(req.body.alt),
        publicId: uploaded.public_id,
        bytes: uploaded.bytes,
        contentType: type.mime,
        format: type.format,
        resourceType: type.resourceType,
      });
    } catch (error) {
      await provider.remove(uploaded.public_id, type.resourceType);
      throw error;
    }
    await audit(res.locals.user.id, 'upload', 'media', item.id);
    res.status(201).json({ id: item.id, path: '/api/v1/media/' + item.id });
  });
  router.patch('/:id', async (req, res) => {
    const data = z
      .object({ name: z.string().min(1).max(180), alt: z.string().max(500) })
      .strict()
      .parse(req.body);
    const item = await Media.findByIdAndUpdate(
      validId(req.params.id),
      { $set: data },
      { returnDocument: 'after' },
    );
    if (!item) throw new ApiError(404, 'Media not found');
    await audit(res.locals.user.id, 'update', 'media', item.id);
    res.json({ id: item.id, ...data });
  });
  router.get('/:id/preview', async (req, res) => {
    const item = await Media.findOne({ _id: validId(req.params.id), deletingAt: null });
    if (!item) throw new ApiError(404, 'Media not found');
    res.set('Cache-Control', 'no-store').redirect(provider.url(item.publicId!, item.resourceType!));
  });
  router.delete('/:id', async (req, res) => {
    const item = await Media.findOneAndUpdate(
      { _id: validId(req.params.id), deletingAt: null },
      { $set: { deletingAt: new Date() } },
    );
    if (!item) throw new ApiError(404, 'Media not found');
    try {
      if ((await mediaUsage(item.id)).length)
        throw new ApiError(409, 'Remove references to this media before deleting it');
      await provider.remove(item.publicId!, item.resourceType!);
      await item.deleteOne();
    } catch (error) {
      await Media.updateOne({ _id: item._id }, { $unset: { deletingAt: 1 } });
      throw error;
    }
    await audit(res.locals.user.id, 'delete', 'media', item.id);
    res.status(204).end();
  });
  return router;
}

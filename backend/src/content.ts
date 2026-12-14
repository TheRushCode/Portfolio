import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { resourceSchemas, resourceNames, type ResourceName } from '../../shared/src/contracts.js';
import { Content, AuditLog, Media, publicRecord } from './models.js';
import { ApiError } from './security.js';

export function pagination(query: Record<string, unknown>) {
  return {
    page: z.coerce.number().int().min(1).max(10000).catch(1).parse(query.page),
    limit: z.coerce.number().int().min(1).max(100).catch(12).parse(query.limit),
  };
}
export function validId(value: string) {
  if (!mongoose.isObjectIdOrHexString(value)) throw new ApiError(400, 'Invalid record ID');
  return value;
}
export function resource(value: string): ResourceName {
  if (!resourceNames.includes(value as ResourceName))
    throw new ApiError(404, 'Unknown content section');
  return value as ResourceName;
}
export function validateContent(kind: ResourceName, input: unknown) {
  const data = resourceSchemas[kind].parse(input);
  if (kind === 'education' || kind === 'experience') {
    const timeline = data as z.infer<typeof resourceSchemas.education>;
    for (const date of [timeline.startDate, timeline.endDate])
      if (date && !z.iso.date().safeParse(date).success)
        throw new ApiError(400, 'Dates must use YYYY-MM-DD');
    if (timeline.startDate && timeline.endDate && timeline.startDate > timeline.endDate)
      throw new ApiError(400, 'End date must follow start date');
  }
  if (
    kind === 'resumes' &&
    !/^\/api\/v1\/media\/[a-f0-9]{24}$/.test((data as z.infer<typeof resourceSchemas.resumes>).file)
  )
    throw new ApiError(400, 'Select an uploaded PDF from the media library');
  return data;
}
async function validateMedia(data: unknown, kind: ResourceName, session: mongoose.ClientSession) {
  const serialized = JSON.stringify(data);
  const ids = [...serialized.matchAll(/\/api\/v1\/media\/([a-f0-9]{24})/g)].map(
    (match) => match[1],
  );
  for (const id of ids) {
    // Lock referenced assets in the same transaction as the content write.
    const media = await Media.findOneAndUpdate(
      { _id: id, deletingAt: null },
      { $inc: { referenceVersion: 1 } },
      { session },
    );
    if (!media) throw new ApiError(400, 'Referenced media no longer exists');
    if (kind === 'resumes' && media.contentType !== 'application/pdf')
      throw new ApiError(400, 'Resume must be a PDF');
  }
}
export const audit = (userId: string, action: string, kind: string, id?: string) =>
  AuditLog.create({ userId, action, resource: kind, resourceId: id });
export function contentRouter(admin: boolean) {
  const router = Router();
  router.get('/:kind', async (req, res) => {
    const kind = resource(req.params.kind);
    const { page, limit } = pagination(req.query);
    const filter: Record<string, unknown> = { kind };
    if (!admin) filter['data.publicationStatus'] = 'published';
    if (admin && typeof req.query.publicationStatus === 'string')
      filter['data.publicationStatus'] = z
        .enum(['draft', 'published', 'archived'])
        .parse(req.query.publicationStatus);
    if (typeof req.query.search === 'string' && req.query.search.trim())
      filter['data.title'] = {
        $regex: req.query.search.slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        $options: 'i',
      };
    for (const field of ['category', 'status', 'technologies', 'tags'])
      if (typeof req.query[field] === 'string' && req.query[field])
        filter['data.' + field] = req.query[field];
    const sort: Record<string, 1 | -1> =
      req.query.sort === 'newest'
        ? { createdAt: -1 }
        : req.query.sort === 'title'
          ? { 'data.title': 1 }
          : { 'data.featured': -1, 'data.displayOrder': 1, createdAt: -1 };
    const [items, total] = await Promise.all([
      Content.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit),
      Content.countDocuments(filter),
    ]);
    const records = items.map(publicRecord).map((record) => {
      if (!admin && kind === 'settings') {
        const data = resourceSchemas.settings.parse(record.data);
        record.data = {
          siteTitle: data.siteTitle,
          siteDescription: data.siteDescription,
          defaultTheme: data.defaultTheme,
          hiddenSections: data.hiddenSections,
          analyticsEnabled: data.analyticsEnabled,
        };
      }
      return record;
    });
    res.json({ items: records, total, page, limit });
  });
  router.get('/:kind/:slug', async (req, res) => {
    const kind = resource(req.params.kind);
    if (!admin && kind === 'settings') throw new ApiError(404, 'Record not found');
    const filter = admin
      ? { kind, _id: validId(req.params.slug) }
      : { kind, 'data.slug': req.params.slug, 'data.publicationStatus': 'published' };
    const item = await Content.findOne(filter);
    if (!item) throw new ApiError(404, 'Record not found');
    res.json(publicRecord(item));
  });
  if (!admin) return router;
  router.post('/:kind', async (req, res) => {
    const kind = resource(req.params.kind);
    const data = validateContent(kind, req.body);
    const item = await mongoose.connection.transaction(async (session) => {
      await validateMedia(data, kind, session);
      const [created] = await Content.create(
        [
          {
            kind,
            data,
            publishedAt: data.publicationStatus === 'published' ? new Date() : undefined,
          },
        ],
        { session },
      );
      return created;
    });
    await audit(res.locals.user.id, 'create', kind, item.id);
    res.status(201).json(publicRecord(item));
  });
  router.put('/:kind/:id', async (req, res) => {
    const kind = resource(req.params.kind);
    const version = z.coerce.number().int().min(1).parse(req.get('if-match'));
    const data = validateContent(kind, req.body);
    const existing = await Content.findOne({ _id: validId(req.params.id), kind });
    if (!existing) throw new ApiError(404, 'Record not found');
    const item = await mongoose.connection.transaction(async (session) => {
      await validateMedia(data, kind, session);
      return Content.findOneAndUpdate(
        { _id: existing._id, version },
        {
          $set: {
            data,
            publishedAt:
              data.publicationStatus === 'published' ? existing.publishedAt || new Date() : null,
          },
          $inc: { version: 1 },
        },
        { returnDocument: 'after', session },
      );
    });
    if (!item) throw new ApiError(409, 'This record changed. Reload before saving.');
    await audit(res.locals.user.id, 'update', kind, item.id);
    res.json(publicRecord(item));
  });
  router.post('/:kind/:id/duplicate', async (req, res) => {
    const kind = resource(req.params.kind);
    if (['settings', 'profile'].includes(kind))
      throw new ApiError(400, 'This section contains a single record');
    const item = await Content.findOne({ _id: validId(req.params.id), kind });
    if (!item) throw new ApiError(404, 'Record not found');
    const data = validateContent(kind, {
      ...item.data,
      title: item.data.title.slice(0, 170) + ' (copy)',
      slug: item.data.slug.slice(0, 160) + '-' + Date.now(),
      publicationStatus: 'draft',
      featured: false,
    });
    const copy = await mongoose.connection.transaction(async (session) => {
      await validateMedia(data, kind, session);
      const [created] = await Content.create([{ kind, data }], { session });
      return created;
    });
    await audit(res.locals.user.id, 'duplicate', kind, copy.id);
    res.status(201).json(publicRecord(copy));
  });
  router.delete('/:kind/:id', async (req, res) => {
    const kind = resource(req.params.kind);
    const item = await Content.findOneAndDelete({
      _id: validId(req.params.id),
      kind,
      version: z.coerce.number().int().min(1).parse(req.get('if-match')),
    });
    if (!item) throw new ApiError(409, 'Record changed or no longer exists');
    await audit(res.locals.user.id, 'delete', kind, req.params.id);
    res.status(204).end();
  });
  return router;
}

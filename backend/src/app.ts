import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import pino from 'pino';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { inquirySchema, messageStatuses } from '../../shared/src/contracts.js';
import type { Config } from './config.js';
import { Analytics, AuditLog, Content, Media, Message } from './models.js';
import {
  ApiError,
  cookieOptions,
  csrfProtection,
  hashToken,
  randomToken,
  requireAdmin,
} from './security.js';
import { authRouter } from './auth.js';
import { audit, contentRouter, pagination, validId, resource } from './content.js';
import { deliverInquiry } from './email.js';
import { mediaProvider, mediaRouter, mediaUsage, type MediaProvider } from './media.js';
import { openApi } from './openapi.js';

export function csvCell(value: unknown) {
  const raw = String(value ?? '');
  return '"' + (/^[\s]*[=+\-@\t\r]/.test(raw) ? "'" + raw : raw).replace(/"/g, '""') + '"';
}
export function createApp(config: Config, dependencies: { media?: MediaProvider } = {}) {
  const app = express();
  const logger = pino({ level: config.LOG_LEVEL });
  const storage = dependencies.media || mediaProvider(config);
  app.disable('x-powered-by');
  app.set('trust proxy', config.NODE_ENV === 'production' ? 1 : false);
  app.use(helmet());
  app.use(cors({ origin: new URL(config.FRONTEND_URL).origin, credentials: true }));
  app.use(express.json({ limit: '128kb' }));
  app.use(cookieParser());
  app.use((req, _res, next) => {
    const key = req.get('x-portfolio-gateway-key');
    const address = req.get('x-portfolio-client-ip');
    if (
      config.GATEWAY_SECRET &&
      key &&
      hashToken(key) === hashToken(config.GATEWAY_SECRET) &&
      address &&
      isIP(address)
    )
      Object.defineProperty(req, 'ip', { value: address });
    next();
  });
  app.use((req, res, next) => {
    const requestId = randomUUID();
    res.set('X-Request-ID', requestId);
    res.on('finish', () =>
      logger.info(
        { requestId, method: req.method, path: req.path, status: res.statusCode },
        'request',
      ),
    );
    next();
  });
  app.use(
    '/api',
    rateLimit({
      windowMs: 60000,
      limit: config.NODE_ENV === 'test' ? 2000 : 150,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
    }),
  );
  app.get(['/api/health', '/api/v1/health'], (_req, res) =>
    res
      .status(mongoose.connection.readyState === 1 ? 200 : 503)
      .json({ status: mongoose.connection.readyState === 1 ? 'ok' : 'unavailable' }),
  );
  app.get('/api-docs/openapi.json', (_req, res) => res.json(openApi));
  app.get('/api-docs', (_req, res) =>
    res
      .type('html')
      .send(
        '<!doctype html><html lang="en"><head><title>TheRushCode API</title></head><body><h1>TheRushCode REST API</h1><p>Download the specification for Swagger Editor or an OpenAPI client.</p><a href="/api-docs/openapi.json">OpenAPI JSON</a></body></html>',
      ),
  );
  app.get('/api/v1/csrf', (_req, res) => {
    const token = randomToken();
    res.cookie('csrf', token, { ...cookieOptions(config), httpOnly: false });
    res.set('Cache-Control', 'no-store').json({ token });
  });
  app.use('/api', csrfProtection(config));
  app.get('/api/v1/sitemap.xml', async (_req, res) => {
    const records = await Content.find({
      kind: { $in: ['projects', 'blogs'] },
      'data.publicationStatus': 'published',
    });
    const origin = new URL(config.PUBLIC_SITE_URL).origin;
    const paths = [
      '/',
      '/about',
      '/projects',
      '/services',
      '/blog',
      '/resume',
      '/contact',
      '/privacy',
    ];
    for (const record of records)
      paths.push((record.kind === 'blogs' ? '/blog/' : '/projects/') + record.data.slug);
    res
      .type('application/xml')
      .send(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          paths
            .map((path) => '<url><loc>' + origin.replace(/&/g, '&amp;') + path + '</loc></url>')
            .join('') +
          '</urlset>',
      );
  });
  app.use(
    '/api/v1/auth',
    (_req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    },
    authRouter(config),
  );
  app.use('/api/v1/content', contentRouter(false));
  app.get('/api/v1/facets/:kind', async (req, res) => {
    const filter = { kind: resource(req.params.kind), 'data.publicationStatus': 'published' };
    const [categories, technologies, tags] = await Promise.all(
      ['category', 'technologies', 'tags'].map((field) =>
        Content.distinct('data.' + field, filter),
      ),
    );
    const strings = (values: unknown[]) =>
      values.filter((value): value is string => typeof value === 'string' && !!value).sort();
    res.json({
      categories: strings(categories),
      technologies: strings(technologies),
      tags: strings(tags),
    });
  });
  app.get('/api/projects', async (_req, res) => {
    const items = await Content.find({ kind: 'projects', 'data.publicationStatus': 'published' });
    res.json(items.map((item) => item.data));
  });
  app.post(
    ['/api/contact', '/api/v1/contact'],
    rateLimit({ windowMs: 3600000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false }),
    async (req, res) => {
      const data = inquirySchema.parse(req.body);
      if (data.website) throw new ApiError(400, 'Unable to accept this inquiry');
      const idempotencyKey = z.string().uuid().parse(req.get('idempotency-key'));
      const { website: _website, ...fields } = data;
      const fingerprint = hashToken(JSON.stringify(fields) + Math.floor(Date.now() / 3600000));
      let item = await Message.findOne({ $or: [{ idempotencyKey }, { fingerprint }] });
      if (!item) {
        try {
          item = await Message.create({ ...fields, fingerprint, idempotencyKey });
        } catch (error) {
          if ((error as { code?: number }).code !== 11000) throw error;
          item = await Message.findOne({ $or: [{ idempotencyKey }, { fingerprint }] });
        }
      }
      if (!item) throw new ApiError(503, 'Please try again later');
      await deliverInquiry(config, item.id);
      res
        .status(201)
        .json({ message: 'Your inquiry has been saved. Thank you for getting in touch.' });
    },
  );
  app.get('/api/v1/media/:id', async (req, res) => {
    const id = validId(req.params.id);
    if (!(await mediaUsage(id, true)).length) throw new ApiError(404, 'Media not found');
    const item = await Media.findById(id);
    if (!item) throw new ApiError(404, 'Media not found');
    res.set('Cache-Control', 'no-store').redirect(storage.url(item.publicId!, item.resourceType!));
  });
  app.get('/api/v1/resume/:slug/download', async (req, res) => {
    const resume = await Content.findOne({
      kind: 'resumes',
      'data.slug': req.params.slug,
      'data.publicationStatus': 'published',
    });
    if (!resume) throw new ApiError(404, 'Resume not found');
    const id = String(resume.data.file).split('/').pop()!;
    const item = await Media.findById(validId(id));
    if (!item) throw new ApiError(404, 'Resume file not found');
    await Analytics.updateOne(
      { day: new Date().toISOString().slice(0, 10), path: '/resume', type: 'download' },
      { $inc: { count: 1 } },
      { upsert: true },
    );
    res
      .set('Cache-Control', 'no-store')
      .redirect(storage.url(item.publicId!, item.resourceType!, true));
  });
  let githubCache: { value: unknown; timestamp: number } | undefined;
  let githubUnavailableUntil = 0;
  app.get('/api/v1/github', async (_req, res) => {
    if (Date.now() < githubUnavailableUntil) {
      if (githubCache) return res.json({ data: githubCache.value, stale: true });
      throw new ApiError(503, 'GitHub information is temporarily unavailable');
    }
    if (githubCache && Date.now() - githubCache.timestamp < 15 * 60000)
      return res.json({ data: githubCache.value, stale: false });
    try {
      const headers = {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'TheRushCode-Portfolio',
        ...(config.GITHUB_TOKEN ? { Authorization: 'Bearer ' + config.GITHUB_TOKEN } : {}),
      };
      const responses = await Promise.all(
        ['', '/repos?type=owner&sort=updated&per_page=100'].map((path) =>
          fetch('https://api.github.com/users/' + config.GITHUB_USERNAME + path, {
            headers,
            signal: AbortSignal.timeout(7000),
          }),
        ),
      );
      if (responses.some((response) => !response.ok)) throw new Error('GitHub unavailable');
      const profile = (await responses[0].json()) as Record<string, unknown>;
      const repositories = (await responses[1].json()) as Record<string, unknown>[];
      const settings = await Content.findOne({ kind: 'settings' });
      const featured: string[] = settings?.data.featuredRepositories || [];
      githubCache = {
        value: {
          profile: {
            login: profile.login,
            public_repos: profile.public_repos,
            followers: profile.followers,
            html_url: profile.html_url,
          },
          repositories: repositories
            .filter((repo) => !repo.private && !repo.fork && Number(repo.size) > 0)
            .map((repo) => ({
              name: repo.name,
              description: repo.description,
              language: repo.language,
              stars: repo.stargazers_count,
              forks: repo.forks_count,
              updatedAt: repo.updated_at,
              featured: featured.includes(String(repo.name)),
              url: repo.html_url,
            })),
        },
        timestamp: Date.now(),
      };
      res.json({ data: githubCache.value, stale: false });
    } catch {
      githubUnavailableUntil = Date.now() + 60000;
      if (githubCache) res.json({ data: githubCache.value, stale: true });
      else throw new ApiError(503, 'GitHub information is temporarily unavailable');
    }
  });
  app.post('/api/v1/analytics', rateLimit({ windowMs: 60000, limit: 20 }), async (req, res) => {
    const data = z
      .object({
        path: z
          .string()
          .regex(/^\/[a-zA-Z0-9/_-]*$/)
          .max(200),
      })
      .parse(req.body);
    if (data.path.startsWith('/admin')) return res.status(204).end();
    const settings = await Content.findOne({
      kind: 'settings',
      'data.publicationStatus': 'published',
    });
    if (settings?.data.analyticsEnabled && req.get('dnt') !== '1')
      await Analytics.updateOne(
        { day: new Date().toISOString().slice(0, 10), path: data.path, type: 'pageview' },
        { $inc: { count: 1 } },
        { upsert: true },
      );
    res.status(204).end();
  });
  const admin = express.Router();
  app.use(
    '/api/v1/admin',
    (_req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    },
    requireAdmin(config),
    admin,
  );
  admin.use('/content', contentRouter(true));
  admin.use('/media', mediaRouter(storage));
  admin.get('/dashboard', async (_req, res) => {
    const [projects, blogs, inquiries, unread, downloads, activity] = await Promise.all([
      Content.aggregate([
        { $match: { kind: 'projects' } },
        { $group: { _id: '$data.publicationStatus', count: { $sum: 1 } } },
      ]),
      Content.aggregate([
        { $match: { kind: 'blogs' } },
        { $group: { _id: '$data.publicationStatus', count: { $sum: 1 } } },
      ]),
      Message.countDocuments(),
      Message.countDocuments({ status: 'new' }),
      Analytics.aggregate([
        { $match: { type: 'download' } },
        { $group: { _id: null, count: { $sum: '$count' } } },
      ]),
      AuditLog.find().sort({ createdAt: -1 }).limit(10).lean(),
    ]);
    res.json({ projects, blogs, inquiries, unread, downloads: downloads[0]?.count || 0, activity });
  });
  admin.get('/analytics', async (_req, res) =>
    res.json(await Analytics.find().sort({ day: -1 }).limit(1000).lean()),
  );
  admin.get('/audit', async (req, res) => {
    const { page, limit } = pagination(req.query);
    res.json({
      items: await AuditLog.find()
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      total: await AuditLog.countDocuments(),
      page,
      limit,
    });
  });
  function inquiryFilter(query: Record<string, unknown>) {
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = z.enum(messageStatuses).parse(query.status);
    if (typeof query.search === 'string' && query.search) {
      const regex = {
        $regex: query.search.slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        $options: 'i',
      };
      filter.$or = [{ name: regex }, { subject: regex }, { email: regex }];
    }
    return filter;
  }
  admin.get('/messages/export', async (req, res) => {
    const items = await Message.find(inquiryFilter(req.query))
      .sort({ createdAt: -1 })
      .limit(10000)
      .lean();
    const fields = [
      'name',
      'email',
      'company',
      'inquiryType',
      'subject',
      'message',
      'status',
      'notes',
      'createdAt',
    ] as const;
    await audit(res.locals.user.id, 'export', 'messages');
    res
      .type('text/csv')
      .attachment('inquiries.csv')
      .send(
        [
          fields.join(','),
          ...items.map((item) => fields.map((field) => csvCell(item[field])).join(',')),
        ].join('\r\n'),
      );
  });
  admin.get('/messages', async (req, res) => {
    const { page, limit } = pagination(req.query);
    const filter = inquiryFilter(req.query);
    res.json({
      items: await Message.find(filter)
        .sort({ createdAt: req.query.sort === 'oldest' ? 1 : -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      total: await Message.countDocuments(filter),
      page,
      limit,
    });
  });
  admin.patch('/messages/:id', async (req, res) => {
    const data = z
      .object({
        status: z.enum(messageStatuses),
        notes: z.string().max(10000),
        confirmReplied: z.boolean().optional(),
      })
      .strict()
      .parse(req.body);
    if (data.status === 'replied' && !data.confirmReplied)
      throw new ApiError(400, 'Confirm that you have replied before applying this status');
    const item = await Message.findByIdAndUpdate(
      validId(req.params.id),
      { $set: { status: data.status, notes: data.notes } },
      { returnDocument: 'after' },
    );
    if (!item) throw new ApiError(404, 'Inquiry not found');
    await audit(res.locals.user.id, 'update', 'messages', item.id);
    res.json(item);
  });
  admin.post('/messages/:id/retry', rateLimit({ windowMs: 60000, limit: 5 }), async (req, res) => {
    const id = validId(req.params.id);
    if (!(await Message.exists({ _id: id }))) throw new ApiError(404, 'Inquiry not found');
    await deliverInquiry(config, id);
    await audit(res.locals.user.id, 'retry notification', 'messages', id);
    const item = await Message.findById(id);
    res.json({ notification: item!.notification, acknowledgement: item!.acknowledgement });
  });
  admin.delete('/messages/:id', async (req, res) => {
    const item = await Message.findByIdAndDelete(validId(req.params.id));
    if (!item) throw new ApiError(404, 'Inquiry not found');
    await audit(res.locals.user.id, 'delete', 'messages', req.params.id);
    res.status(204).end();
  });
  app.use((_req, res) => res.status(404).json({ error: 'Endpoint not found' }));
  app.use(
    (error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      if (error instanceof z.ZodError)
        return res.status(400).json({
          error: 'Please check the submitted fields',
          issues: error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        });
      if (error instanceof ApiError) return res.status(error.status).json({ error: error.message });
      if ((error as { code?: number }).code === 11000)
        return res.status(409).json({ error: 'A record with this slug already exists' });
      if ((error as { code?: string }).code === 'LIMIT_FILE_SIZE')
        return res.status(400).json({ error: 'Files must be 4 MB or smaller' });
      if (error instanceof SyntaxError) return res.status(400).json({ error: 'Invalid JSON body' });
      logger.error(
        { errorType: error instanceof Error ? error.name : 'UnknownError' },
        'Request failed',
      );
      return res.status(mongoose.connection.readyState === 1 ? 500 : 503).json({
        error:
          mongoose.connection.readyState === 1
            ? 'An unexpected error occurred'
            : 'Service is temporarily unavailable',
      });
    },
  );
  return app;
}

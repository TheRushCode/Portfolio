import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from './app';
import { seedContent, provisionAdmin } from './seed';
import { Content, Message, PasswordReset, Session, User, Media } from './models';
import { hashToken, randomToken } from './security';
import { config, testEmail, testPassword } from '../../tests/support/config';
let mongo: MongoMemoryReplSet;
const app = createApp(config);
const agent = request.agent(app);
let csrf = '';
let projectId = '';
let version = 1;
const inquiry = {
  name: 'A Visitor',
  email: 'visitor@example.test',
  subject: 'A project inquiry',
  message: 'Please discuss a useful software project with me.',
  privacy: true,
};
async function login() {
  const token = await agent.get('/api/v1/csrf');
  csrf = token.body.token;
  return agent
    .post('/api/v1/auth/login')
    .set('origin', config.FRONTEND_URL)
    .set('x-csrf-token', csrf)
    .send({ email: testEmail, password: testPassword });
}
const write = (method: 'post' | 'put' | 'patch' | 'delete', path: string) =>
  agent[method](path).set('origin', config.FRONTEND_URL).set('x-csrf-token', csrf);
beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 }, binary: { version: '8.3.16' } });
  await mongoose.connect(mongo.getUri('portfolio_test'));
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  await seedContent();
  await provisionAdmin(testEmail, testPassword);
});
afterAll(async () => {
  vi.restoreAllMocks();
  await mongoose.disconnect();
  await mongo?.stop();
});
describe('Authentication, CMS and inquiries', () => {
  it('rejects unauthorized private APIs', async () => {
    for (const path of ['dashboard', 'messages', 'content/projects', 'media', 'analytics', 'audit'])
      expect((await request(app).get('/api/v1/admin/' + path)).status).toBe(401);
  });
  it('rejects missing CSRF and untrusted origins', async () => {
    expect(
      (await agent.post('/api/v1/auth/login').send({ email: testEmail, password: testPassword }))
        .status,
    ).toBe(403);
    await login();
    expect(
      (
        await agent
          .post('/api/v1/auth/logout')
          .set('origin', 'https://evil.test')
          .set('x-csrf-token', csrf)
      ).status,
    ).toBe(403);
  });
  it('uses generic invalid credentials and returns no hash', async () => {
    const invalid = await write('post', '/api/v1/auth/login').send({
      email: testEmail,
      password: 'wrong',
    });
    expect(invalid.status).toBe(401);
    const result = await login();
    expect(result.status).toBe(200);
    expect(JSON.stringify(result.body)).not.toContain('passwordHash');
    expect(String(result.headers['set-cookie'])).toContain('HttpOnly');
    expect((await agent.get('/api/v1/auth/me')).body.user.email).toBe(testEmail);
  });
  it('creates drafts that stay private, including direct slug lookup', async () => {
    const result = await write('post', '/api/v1/admin/content/projects').send({
      title: 'Private draft',
      slug: 'private-draft',
      description: 'Private details',
    });
    expect(result.status).toBe(201);
    projectId = result.body.id;
    const publicList = await request(app).get('/api/v1/content/projects');
    expect(JSON.stringify(publicList.body)).not.toContain('Private draft');
    expect((await request(app).get('/api/v1/content/projects/private-draft')).status).toBe(404);
    expect((await agent.get('/api/v1/admin/content/projects/' + projectId)).status).toBe(200);
  });
  it('publishes, edits and detects stale updates', async () => {
    let result = await write('put', '/api/v1/admin/content/projects/' + projectId)
      .set('if-match', '1')
      .send({
        title: 'Published build',
        slug: 'private-draft',
        publicationStatus: 'published',
        status: 'In development',
      });
    expect(result.status).toBe(200);
    version = result.body.version;
    expect((await request(app).get('/api/v1/content/projects/private-draft')).status).toBe(200);
    result = await write('put', '/api/v1/admin/content/projects/' + projectId)
      .set('if-match', '1')
      .send({ title: 'Stale edit', slug: 'private-draft' });
    expect(result.status).toBe(409);
    expect(
      (await write('post', '/api/v1/admin/content/projects/' + projectId + '/duplicate').send())
        .status,
    ).toBe(201);
  });
  it('rejects invalid IDs, unsafe URLs, and invalid file uploads', async () => {
    expect((await agent.get('/api/v1/admin/content/projects/bad-id')).status).toBe(400);
    expect(
      (
        await write('post', '/api/v1/admin/content/projects').send({
          title: 'X',
          slug: 'x',
          liveUrl: 'javascript:alert(1)',
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await write('post', '/api/v1/admin/media').attach(
          'file',
          Buffer.from('<svg onload="x"/>'),
          { filename: 'image.png', contentType: 'image/png' },
        )
      ).status,
    ).toBe(400);
  });
  it('supports every structured CMS resource and keeps updates private until published', async () => {
    const fixtures = {
      skills: { title: 'Testing skill', slug: 'testing-skill', category: 'Tools' },
      education: { title: 'Testing degree', slug: 'testing-degree', degree: 'B.Tech' },
      experience: { title: 'Testing role', slug: 'testing-role' },
      services: {
        title: 'Testing service',
        slug: 'testing-service',
        shortDescription: 'Test service description',
      },
      certifications: {
        title: 'Testing certificate',
        slug: 'testing-certificate',
        organization: 'Test issuer',
      },
      blogs: {
        title: 'Testing article',
        slug: 'testing-article',
        excerpt: 'A test excerpt',
        content: '## A heading\nUseful content',
      },
    };
    for (const [kind, data] of Object.entries(fixtures)) {
      const created = await write('post', '/api/v1/admin/content/' + kind).send(data);
      expect(created.status).toBe(201);
      expect((await request(app).get('/api/v1/content/' + kind + '/' + data.slug)).status).toBe(
        404,
      );
      const published = await write('put', '/api/v1/admin/content/' + kind + '/' + created.body.id)
        .set('if-match', '1')
        .send({ ...data, publicationStatus: 'published' });
      expect(published.status).toBe(200);
      expect((await request(app).get('/api/v1/content/' + kind + '/' + data.slug)).status).toBe(
        200,
      );
    }
  });
  it('protects private media and validates published resumes and deletion references', async () => {
    const provider = {
      upload: vi.fn().mockResolvedValue({ public_id: 'private-test-pdf', bytes: 24 }),
      remove: vi.fn().mockResolvedValue(undefined),
      url: vi.fn().mockReturnValue('https://example.test/signed-private-file'),
    };
    const mediaApp = createApp(config, { media: provider });
    const mediaAgent = request.agent(mediaApp);
    const token = await mediaAgent.get('/api/v1/csrf');
    const mediaWrite = (path: string) =>
      mediaAgent
        .post(path)
        .set('origin', config.FRONTEND_URL)
        .set('x-csrf-token', token.body.token);
    await mediaWrite('/api/v1/auth/login').send({ email: testEmail, password: testPassword });
    const uploaded = await mediaWrite('/api/v1/admin/media').attach(
      'file',
      Buffer.from('%PDF-1.7\nbody\n%%EOF'),
      { filename: 'resume.pdf', contentType: 'application/pdf' },
    );
    expect(uploaded.status).toBe(201);
    const path = uploaded.body.path;
    expect((await request(mediaApp).get(path)).status).toBe(404);
    const created = await mediaWrite('/api/v1/admin/content/resumes').send({
      title: 'Resume PDF',
      slug: 'resume-pdf',
      file: path,
    });
    expect(created.status).toBe(201);
    expect((await request(mediaApp).get(path)).status).toBe(404);
    const publish = await mediaAgent
      .put('/api/v1/admin/content/resumes/' + created.body.id)
      .set('origin', config.FRONTEND_URL)
      .set('x-csrf-token', token.body.token)
      .set('if-match', '1')
      .send({ ...created.body.data, publicationStatus: 'published' });
    expect(publish.status).toBe(200);
    expect((await request(mediaApp).get(path)).status).toBe(302);
    expect((await request(mediaApp).get('/api/v1/resume/resume-pdf/download')).status).toBe(302);
    const deletion = await mediaAgent
      .delete('/api/v1/admin/media/' + uploaded.body.id)
      .set('origin', config.FRONTEND_URL)
      .set('x-csrf-token', token.body.token);
    expect(deletion.status).toBe(409);
    expect(provider.remove).not.toHaveBeenCalled();
    expect((await Media.findById(uploaded.body.id))?.deletingAt).toBeUndefined();
  });
  it('caches public GitHub data and excludes forks and private repositories', async () => {
    const mock = vi.spyOn(globalThis, 'fetch').mockImplementation(
      async (input) =>
        new Response(
          JSON.stringify(
            String(input).includes('/repos?')
              ? [
                  {
                    name: 'Original',
                    private: false,
                    fork: false,
                    size: 1,
                    html_url: 'https://github.com/example/original',
                  },
                  { name: 'Fork', private: false, fork: true, size: 1 },
                  { name: 'Private', private: true, fork: false, size: 1 },
                ]
              : { login: 'TheRushCode', html_url: 'https://github.com/TheRushCode' },
          ),
          { status: 200 },
        ),
    );
    const response = await request(app).get('/api/v1/github');
    expect(response.status).toBe(200);
    expect(response.body.data.repositories.map((repo: { name: string }) => repo.name)).toEqual([
      'Original',
    ]);
    await request(app).get('/api/v1/github');
    expect(mock).toHaveBeenCalledTimes(2);
    mock.mockRestore();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 16 * 60000);
    const offline = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline'));
    expect((await request(app).get('/api/v1/github')).body.stale).toBe(true);
    clock.mockRestore();
    offline.mockRestore();
  });
  it('saves an inquiry before email failure and deduplicates retries', async () => {
    const key = crypto.randomUUID();
    const result = await write('post', '/api/v1/contact').set('idempotency-key', key).send(inquiry);
    expect(result.status).toBe(201);
    expect((await Message.findOne({ email: inquiry.email }))?.notification).toBe('unavailable');
    expect(
      (await write('post', '/api/v1/contact').set('idempotency-key', key).send(inquiry)).status,
    ).toBe(201);
    expect(await Message.countDocuments()).toBe(1);
    const item = await Message.findOne({ email: inquiry.email });
    expect(
      (
        await write('patch', '/api/v1/admin/messages/' + item!.id).send({
          status: 'replied',
          notes: '',
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await write('patch', '/api/v1/admin/messages/' + item!.id).send({
          status: 'read',
          notes: 'Reviewed',
        })
      ).status,
    ).toBe(200);
    const exported = await agent.get('/api/v1/admin/messages/export');
    expect(exported.text).toContain(inquiry.subject);
  });
  it('retains inquiries when configured email provider rejects delivery', async () => {
    const providerApp = createApp({
      ...config,
      BREVO_API_KEY: 'test',
      EMAIL_FROM: 'sender@example.test',
      CONTACT_NOTIFICATION_EMAIL: 'admin@example.test',
    });
    const provider = request.agent(providerApp);
    const token = await provider.get('/api/v1/csrf');
    const mock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}', { status: 500 }));
    const result = await provider
      .post('/api/v1/contact')
      .set('origin', config.FRONTEND_URL)
      .set('x-csrf-token', token.body.token)
      .set('idempotency-key', crypto.randomUUID())
      .send({ ...inquiry, email: 'other@example.test' });
    expect(result.status).toBe(201);
    expect((await Message.findOne({ email: 'other@example.test' }))?.notification).toBe('failed');
    mock.mockRestore();
  });
  it('rejects invalid inquiries and limits submissions', async () => {
    expect(
      (
        await write('post', '/api/v1/contact')
          .set('idempotency-key', crypto.randomUUID())
          .send({ ...inquiry, email: 'invalid' })
      ).status,
    ).toBe(400);
    for (let i = 0; i < 6; i++)
      await write('post', '/api/v1/contact')
        .set('idempotency-key', crypto.randomUUID())
        .send(inquiry);
    expect(
      (
        await write('post', '/api/v1/contact')
          .set('idempotency-key', crypto.randomUUID())
          .send(inquiry)
      ).status,
    ).toBe(429);
  });
  it('deletes a content record using its current version', async () => {
    expect(
      (
        await write('delete', '/api/v1/admin/content/projects/' + projectId).set(
          'if-match',
          String(version),
        )
      ).status,
    ).toBe(204);
    expect(await Content.findById(projectId)).toBeNull();
  });
  it('rotates refresh tokens and revokes a family on reuse', async () => {
    await login();
    const before = await Session.findOne({ revokedAt: null }).sort({ createdAt: -1 });
    const loginResponse = await login();
    const cookies = loginResponse.headers['set-cookie'] as unknown as string[];
    const originalRefresh = cookies.find((cookie) => cookie.startsWith('refresh='))!.split(';')[0];
    const refresh = await write('post', '/api/v1/auth/refresh').send();
    expect(refresh.status).toBe(200);
    const reuse = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [originalRefresh, 'csrf=' + csrf])
      .set('origin', config.FRONTEND_URL)
      .set('x-csrf-token', csrf);
    expect(reuse.status).toBe(401);
    expect((await agent.get('/api/v1/auth/me')).status).toBe(401);
    expect(before).toBeTruthy();
  });
  it('expires reset links, consumes tokens once and invalidates sessions', async () => {
    await login();
    const user = await User.findOne({ email: testEmail });
    const expired = randomToken();
    await PasswordReset.create({
      userId: user!._id,
      tokenHash: hashToken(expired),
      expiresAt: new Date(Date.now() - 1000),
    });
    expect(
      (
        await write('post', '/api/v1/auth/reset-password').send({
          token: expired,
          password: 'NewPasswordSecure123',
        })
      ).status,
    ).toBe(400);
    const token = randomToken();
    await PasswordReset.create({
      userId: user!._id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 60000),
    });
    expect(
      (
        await write('post', '/api/v1/auth/reset-password').send({
          token,
          password: 'NewPasswordSecure123',
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await write('post', '/api/v1/auth/reset-password').send({
          token,
          password: 'NewPasswordSecure123',
        })
      ).status,
    ).toBe(400);
    expect((await agent.get('/api/v1/auth/me')).status).toBe(401);
  });
  it('reports database errors safely', async () => {
    await mongoose.disconnect();
    const result = await request(app).get('/api/v1/content/projects');
    expect(result.status).toBe(503);
    expect(JSON.stringify(result.body)).not.toContain('mongodb');
    await mongoose.connect(mongo.getUri('portfolio_test'));
  });
});

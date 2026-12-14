import { z } from 'zod';
import {
  resourceNames,
  resourceSchemas,
  inquirySchema,
  loginSchema,
  passwordSchema,
} from '../../shared/src/contracts.js';

const responses = {
  '200': { description: 'Success' },
  '201': { description: 'Created' },
  '204': { description: 'No content' },
  '400': { description: 'Validation error' },
  '401': { description: 'Authentication required' },
  '403': { description: 'Origin or CSRF verification failed' },
  '404': { description: 'Record not found' },
  '409': { description: 'Version, publication or unique constraint conflict' },
  '429': { description: 'Rate limit reached' },
  '503': { description: 'Service unavailable' },
};
const security = [{ cookieAuth: [] }];
const parameters = (names: string[]) =>
  names.map((name) => ({ name, in: 'path', required: true, schema: { type: 'string' } }));
const jsonBody = (schema: unknown) => ({
  required: true,
  content: { 'application/json': { schema } },
});
const ref = (name: string) => ({ $ref: '#/components/schemas/' + name });
const contentBody = jsonBody({ oneOf: resourceNames.map(ref) });
const version = {
  name: 'if-match',
  in: 'header',
  required: true,
  schema: { type: 'integer', minimum: 1 },
};
const operation = { responses, security };
export const openApi = {
  openapi: '3.1.0',
  info: {
    title: 'TheRushCode API',
    version: '1.0.0',
    description:
      'Writes require the configured Origin and matching x-csrf-token from /csrf. Admin routes require active session cookies. Content PUT and DELETE require an if-match record version.',
  },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: 'access' } },
    schemas: {
      ...Object.fromEntries(
        resourceNames.map((name) => [name, z.toJSONSchema(resourceSchemas[name])]),
      ),
      Inquiry: z.toJSONSchema(inquirySchema),
      Login: z.toJSONSchema(loginSchema, { io: 'input' }),
      PasswordReset: z.toJSONSchema(z.object({ token: z.string(), password: passwordSchema })),
      PasswordChange: z.toJSONSchema(
        z.object({ currentPassword: z.string(), password: passwordSchema }),
      ),
    },
  },
  paths: {
    ...Object.fromEntries(
      ['health', 'csrf', 'github', 'sitemap.xml'].map((name) => [
        '/' + name,
        { get: { responses } },
      ]),
    ),
    '/auth/login': { post: { responses, requestBody: jsonBody(ref('Login')) } },
    ...Object.fromEntries(
      ['refresh', 'logout'].map((name) => ['/auth/' + name, { post: { responses } }]),
    ),
    '/auth/forgot-password': {
      post: {
        responses,
        requestBody: jsonBody({
          type: 'object',
          required: ['email'],
          properties: { email: { type: 'string', format: 'email' } },
        }),
      },
    },
    '/auth/reset-password': { post: { responses, requestBody: jsonBody(ref('PasswordReset')) } },
    '/auth/change-password': {
      post: { ...operation, requestBody: jsonBody(ref('PasswordChange')) },
    },
    '/auth/me': { get: operation },
    '/content/{kind}': {
      parameters: [
        {
          name: 'kind',
          in: 'path',
          required: true,
          schema: { type: 'string', enum: resourceNames },
        },
        ...['search', 'category', 'status', 'technologies', 'tags', 'sort', 'page', 'limit'].map(
          (name) => ({ name, in: 'query', schema: { type: 'string' } }),
        ),
      ],
      get: { responses },
    },
    '/content/{kind}/{slug}': { parameters: parameters(['kind', 'slug']), get: { responses } },
    '/facets/{kind}': { parameters: parameters(['kind']), get: { responses } },
    '/contact': {
      post: {
        responses,
        parameters: [
          {
            name: 'idempotency-key',
            in: 'header',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        requestBody: jsonBody(ref('Inquiry')),
        description:
          'Persists an inquiry before delivery. Email delivery status is managed separately.',
      },
    },
    '/analytics': {
      post: {
        responses,
        requestBody: jsonBody({
          type: 'object',
          required: ['path'],
          properties: { path: { type: 'string' } },
        }),
      },
    },
    '/media/{id}': {
      parameters: parameters(['id']),
      get: {
        responses,
        description: 'Published media only. Redirects to a short-lived signed provider URL.',
      },
    },
    '/resume/{slug}/download': { parameters: parameters(['slug']), get: { responses } },
    '/admin/content/{kind}': {
      parameters: parameters(['kind']),
      get: operation,
      post: { ...operation, requestBody: contentBody },
    },
    '/admin/content/{kind}/{id}': {
      parameters: parameters(['kind', 'id']),
      get: operation,
      put: { ...operation, parameters: [version], requestBody: contentBody },
      delete: { ...operation, parameters: [version] },
    },
    '/admin/content/{kind}/{id}/duplicate': {
      parameters: parameters(['kind', 'id']),
      post: operation,
    },
    ...Object.fromEntries(
      ['dashboard', 'messages', 'messages/export', 'audit', 'analytics'].map((name) => [
        '/admin/' + name,
        { get: operation },
      ]),
    ),
    '/admin/messages/{id}': {
      parameters: parameters(['id']),
      patch: {
        ...operation,
        requestBody: jsonBody({
          type: 'object',
          properties: {
            status: { type: 'string' },
            notes: { type: 'string' },
            confirmReplied: { type: 'boolean' },
          },
        }),
      },
      delete: operation,
    },
    '/admin/messages/{id}/retry': { parameters: parameters(['id']), post: operation },
    '/admin/media': {
      get: operation,
      post: {
        ...operation,
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['file'],
                properties: { file: { type: 'string', format: 'binary' }, alt: { type: 'string' } },
              },
            },
          },
        },
      },
    },
    '/admin/media/{id}': {
      parameters: parameters(['id']),
      patch: {
        ...operation,
        requestBody: jsonBody({
          type: 'object',
          properties: { name: { type: 'string' }, alt: { type: 'string' } },
        }),
      },
      delete: operation,
    },
    '/admin/media/{id}/preview': { parameters: parameters(['id']), get: operation },
  },
};

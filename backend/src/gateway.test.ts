import { afterEach, describe, expect, it, vi } from 'vitest';
import { proxyRequest } from '../../api/gateway.js';
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
describe('Same-origin production gateway', () => {
  it('reports missing configuration explicitly', async () => {
    vi.stubEnv('BACKEND_URL', '');
    expect(
      (await proxyRequest(new Request('https://front.example.test/api/gateway?route=v1/health')))
        .status,
    ).toBe(503);
  });
  it('forwards raw request bytes, cookies and trusted visitor metadata', async () => {
    vi.stubEnv('BACKEND_URL', 'https://backend.example.test');
    vi.stubEnv('GATEWAY_SECRET', 'a-private-gateway-secret');
    const headers = new Headers({ 'content-type': 'application/json' });
    headers.append('set-cookie', 'access=a; HttpOnly; Secure; Path=/api');
    headers.append('set-cookie', 'refresh=b; HttpOnly; Secure; Path=/api');
    const provider = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"ok":true}', { status: 200, headers }));
    const body = JSON.stringify({ name: 'Visitor' });
    const result = await proxyRequest(
      new Request('https://front.example.test/api/gateway?route=v1/contact&test=value', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vercel-forwarded-for': '192.0.2.1',
          'x-portfolio-client-ip': '198.51.100.4',
          'x-portfolio-gateway-key': 'forged',
        },
        body,
      }),
    );
    expect(result.status).toBe(200);
    expect(result.headers.getSetCookie()).toHaveLength(2);
    const [target, options] = provider.mock.calls[0];
    expect(String(target)).toBe('https://backend.example.test/api/v1/contact?test=value');
    expect((options?.headers as Headers).get('x-portfolio-client-ip')).toBe('192.0.2.1');
    expect((options?.headers as Headers).get('x-portfolio-gateway-key')).toBe(
      'a-private-gateway-secret',
    );
    expect(Buffer.from(options?.body as ArrayBuffer).toString()).toBe(body);
  });
  it('rejects invalid route paths before contacting the backend', async () => {
    vi.stubEnv('BACKEND_URL', 'https://backend.example.test');
    vi.stubEnv('GATEWAY_SECRET', 'a-private-gateway-secret');
    const provider = vi.spyOn(globalThis, 'fetch');
    expect(
      (await proxyRequest(new Request('https://front.example.test/api/gateway?route=../private')))
        .status,
    ).toBe(400);
    expect(provider).not.toHaveBeenCalled();
  });
});

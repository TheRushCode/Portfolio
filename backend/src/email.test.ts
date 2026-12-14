import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendEmail } from './email';
import { config } from '../../tests/support/config';
afterEach(() => vi.restoreAllMocks());
describe('Brevo retry identifiers', () => {
  it('keeps long identifiers compact and stable across retries', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => new Response('{}', { status: 201 }));
    const configured = { ...config, BREVO_API_KEY: 'test-only', EMAIL_FROM: 'sender@example.test' };
    for (let attempt = 0; attempt < 2; attempt++)
      await sendEmail(
        configured,
        'recipient@example.test',
        'Test',
        'Message',
        undefined,
        'setup-' + 'a'.repeat(64),
      );
    const payloads = fetchMock.mock.calls.map(
      ([, options]) => JSON.parse(String(options?.body)) as { headers: { idempotencyKey: string } },
    );
    expect(payloads[0].headers.idempotencyKey).toMatch(/^[a-f0-9]{32}$/);
    expect(payloads[1].headers.idempotencyKey).toBe(payloads[0].headers.idempotencyKey);
  });
});

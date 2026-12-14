import { describe, it, expect } from 'vitest';
import { resourceSchemas, inquirySchema, passwordSchema, slugify } from './contracts';
import { escapeHtml } from '../../backend/src/email';
import { fileType } from '../../backend/src/media';
import { csvCell } from '../../backend/src/app';
import { hashPassword, verifyPassword, hashToken } from '../../backend/src/security';
import { pagination } from '../../backend/src/content';
describe('Shared validation and security helpers', () => {
  it('keeps development status separate from publication', () => {
    const project = resourceSchemas.projects.parse({
      title: 'Build',
      slug: 'build',
      status: 'In development',
      publicationStatus: 'published',
    });
    expect(project.status).toBe('In development');
    expect(project.publicationStatus).toBe('published');
  });
  it('rejects script links and unknown content fields', () => {
    expect(
      resourceSchemas.projects.safeParse({
        title: 'Build',
        slug: 'build',
        liveUrl: 'javascript:alert(1)',
      }).success,
    ).toBe(false);
    expect(
      resourceSchemas.projects.safeParse({ title: 'Build', slug: 'build', secret: 'hidden' })
        .success,
    ).toBe(false);
  });
  it('requires privacy consent and a useful inquiry', () => {
    expect(inquirySchema.safeParse({ name: 'A', email: 'bad' }).success).toBe(false);
  });
  it('requires strong passwords and hashes with Argon2id', async () => {
    expect(passwordSchema.safeParse('short').success).toBe(false);
    const hash = await hashPassword('StrongPassword123');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(hash, 'StrongPassword123')).toBe(true);
    expect(await verifyPassword(hash, 'WrongPassword123')).toBe(false);
    expect(hashToken('token')).not.toBe('token');
  });
  it('escapes email HTML and CSV formulas', () => {
    expect(escapeHtml('<script>"x"&')).toBe('&lt;script&gt;&quot;x&quot;&amp;');
    expect(csvCell(' =IMPORTXML("x")')).toContain("' =IMPORTXML");
  });
  it('checks file signatures', () => {
    expect(() => fileType(Buffer.from('<svg onload="alert(1)"/>'))).toThrow();
    expect(fileType(Buffer.from('%PDF-1.7\nbody\n%%EOF')).mime).toBe('application/pdf');
    expect(() => fileType(Buffer.from('%PDF-invalid'))).toThrow();
  });
  it('normalizes slugs and bounds pagination', () => {
    expect(slugify('A useful Project!')).toBe('a-useful-project');
    expect(pagination({ page: -5, limit: 1000 })).toEqual({ page: 1, limit: 12 });
  });
});

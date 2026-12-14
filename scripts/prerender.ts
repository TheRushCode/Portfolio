import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { escapeHtml } from '../backend/src/email.js';
const root = resolve('frontend/dist');
const shell = await readFile(resolve(root, 'index.html'), 'utf8');
const origin = process.env.VITE_SITE_URL ? new URL(process.env.VITE_SITE_URL).origin : '';
const routes = [
  [
    '/',
    'Rushikesh Waghmare — Full-Stack Software Developer',
    'I build practical web applications and digital products that solve real-world problems.',
  ],
  [
    '/about',
    'About Rushikesh Waghmare',
    'Final-year Computer Science and Engineering student focused on MERN stack development, AI-powered applications, SaaS and business automation.',
  ],
  ['/projects', 'Software projects', 'Explore original software projects by Rushikesh Waghmare.'],
  [
    '/services',
    'Software development services',
    'Website development, full-stack web applications and business automation.',
  ],
  ['/blog', 'Technical blog', 'Published technical articles and development notes.'],
  ['/resume', 'Professional resume', 'Education, technical skills and project experience.'],
  [
    '/contact',
    'Contact Rushikesh Waghmare',
    'Discuss a software project, job opportunity, internship or collaboration.',
  ],
  [
    '/privacy',
    'Privacy policy',
    'Inquiry details are used to review and respond to messages. Administrative cookies protect access. Optional analytics record aggregate page counts.',
  ],
];
async function render(path: string, title: string, description: string, body = '') {
  const canonical = origin ? '<link rel="canonical" href="' + escapeHtml(origin + path) + '">' : '';
  const html = shell
    .replace(/<title>.*?<\/title>/s, '<title>' + escapeHtml(title) + ' | TheRushCode</title>')
    .replace(
      /<meta name="description"[^>]*>/,
      '<meta name="description" content="' + escapeHtml(description) + '">',
    )
    .replace('</head>', canonical + '</head>')
    .replace(
      '<div id="root"></div>',
      '<div id="root"><main><h1>' +
        escapeHtml(title) +
        '</h1><p>' +
        escapeHtml(description) +
        '</p>' +
        body +
        '<nav aria-label="Main navigation">' +
        routes
          .map(([href, label]) => '<a href="' + href + '">' + escapeHtml(label) + '</a> ')
          .join('') +
        '</nav></main></div>',
    );
  if (path === '/') await writeFile(resolve(root, 'index.html'), html);
  else {
    await mkdir(resolve(root, '.' + path), { recursive: true });
    await writeFile(resolve(root, '.' + path, 'index.html'), html);
  }
}
for (const [path, title, description] of routes) await render(path, title, description);
// An optional public API produces current published project/article snapshots.
// Never read administrative endpoints or draft content at build time.
if (process.env.PRERENDER_API_URL) {
  const api = process.env.PRERENDER_API_URL.replace(/\/$/, '');
  for (const kind of ['projects', 'blogs']) {
    let page = 1,
      total = 1;
    while ((page - 1) * 100 < total) {
      const response = await fetch(api + '/content/' + kind + '?limit=100&page=' + page, {
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error('Published content pre-render failed');
      const result = (await response.json()) as {
        total: number;
        items: {
          data: {
            title: string;
            slug: string;
            shortDescription?: string;
            excerpt?: string;
            description?: string;
            content?: string;
          };
        }[];
      };
      total = result.total;
      for (const { data } of result.items) {
        if (!/^[a-z0-9-]+$/.test(data.slug)) throw new Error('Invalid public slug');
        await render(
          (kind === 'blogs' ? '/blog/' : '/projects/') + data.slug,
          data.title,
          data.shortDescription || data.excerpt || '',
          '<article><pre style="white-space:pre-wrap">' +
            escapeHtml(data.content || data.description || '') +
            '</pre></article>',
        );
      }
      page++;
    }
  }
}
if (origin)
  await writeFile(
    resolve(root, 'robots.txt'),
    'User-agent: *\nAllow: /\nDisallow: /admin/\nSitemap: ' + origin + '/sitemap.xml\n',
  );
console.log('Public route snapshots generated.');

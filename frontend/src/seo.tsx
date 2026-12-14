import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
export function SEO({
  title,
  description = 'Software projects, technical writing and development services by Rushikesh Waghmare.',
  image,
}: {
  title: string;
  description?: string;
  image?: string;
}) {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = title + ' | TheRushCode';
    const set = (name: string, content: string, property = false) => {
      let tag = document.head.querySelector<HTMLMetaElement>(
        'meta[' + (property ? 'property' : 'name') + '="' + name + '"]',
      );
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(property ? 'property' : 'name', name);
        document.head.append(tag);
      }
      tag.content = content;
    };
    set('description', description);
    set('og:title', title, true);
    set('og:description', description, true);
    set('og:type', 'website', true);
    set('twitter:card', 'summary_large_image');
    const url = (import.meta.env.VITE_SITE_URL || window.location.origin) + pathname;
    set('og:url', url, true);
    set('og:image', image ? new URL(image, window.location.origin).href : '', true);
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.append(canonical);
    }
    canonical.href = url;
    set('robots', pathname.startsWith('/admin') ? 'noindex,nofollow' : 'index,follow');
  }, [title, description, image, pathname]);
  return null;
}

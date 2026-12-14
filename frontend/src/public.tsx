import { useEffect, useState, useRef, lazy, Suspense, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, useReducedMotion } from 'motion/react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowUpRight, ArrowRight, Layers, Code2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import {
  inquirySchema,
  resourceSchemas,
  type ContentRecord,
  type ResourceName,
} from '../../shared/src/contracts';
import { api, errorToast } from './api';
import { useContent, useRecord } from './hooks';
const MarkdownContent = lazy(() =>
  import('./markdown').then((module) => ({ default: module.Markdown })),
);
function Markdown({ content }: { content: string }) {
  return (
    <Suspense fallback={<p role="status">Loading content…</p>}>
      <MarkdownContent content={content} />
    </Suspense>
  );
}
import { SEO } from './seo';
import { Button } from './components/ui/button';
import SpotlightCard from './components/reactbits/SpotlightCard';

type Project = z.infer<typeof resourceSchemas.projects>;
type Profile = z.infer<typeof resourceSchemas.profile>;
export function QueryState({
  pending,
  error,
  children,
}: {
  pending: boolean;
  error: Error | null;
  children: ReactNode;
}) {
  if (pending)
    return (
      <div className="skeleton" role="status">
        Loading…
      </div>
    );
  if (error)
    return (
      <div className="notice" role="alert">
        <p>{error.message}</p>
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </div>
    );
  return <>{children}</>;
}
export function PageHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="page-heading">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {description && <p className="lede">{description}</p>}
    </div>
  );
}
export function ProjectCard({ record }: { record: ContentRecord }) {
  const project = record.data as Project;
  return (
    <article className="project-card glass">
      {project.thumbnail ? (
        <Link to={'/projects/' + project.slug} tabIndex={-1} aria-hidden="true">
          <img loading="lazy" src={project.thumbnail} alt="" width="640" height="400" />
        </Link>
      ) : (
        <div className="project-art" aria-hidden="true">
          <Code2 size={48} />
        </div>
      )}
      <div className="project-copy">
        <div className="meta">
          <span>{project.category}</span>
          <span>{project.status}</span>
        </div>
        <h3>
          <Link to={'/projects/' + project.slug}>
            {project.title}
            <ArrowUpRight size={20} />
          </Link>
        </h3>
        <p>{project.shortDescription}</p>
        <div className="tags">
          {project.technologies.map((value) => (
            <span key={value}>{value}</span>
          ))}
        </div>
        <div className="actions">
          {project.githubUrl && <a href={project.githubUrl}>Source code ↗</a>}
          {project.liveUrl && <a href={project.liveUrl}>Live website ↗</a>}
        </div>
      </div>
    </article>
  );
}
export function Home() {
  const profile = useContent('profile');
  const projects = useContent('projects', 'limit=3');
  const resume = useContent('resumes', 'limit=1');
  const settings = useContent('settings');
  const reduced = useReducedMotion();
  const data = profile.data?.items[0]?.data as Profile | undefined;
  const hidden =
    (settings.data?.items[0]?.data as { hiddenSections?: string[] } | undefined)?.hiddenSections ||
    [];
  return (
    <>
      <SEO
        title={data ? data.name + ' — ' + data.professionalTitle : 'TheRushCode'}
        description={data?.heroDescription}
      />
      <QueryState pending={profile.isPending} error={profile.error}>
        {data ? (
          <section className="hero">
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
            >
              <p className="availability">
                <span />
                {data.availability}
              </p>
              <p className="eyebrow">Hello, I'm {data.name}</p>
              <h1>
                Thoughtful code.
                <br />
                <span>Useful software.</span>
              </h1>
              <p className="hero-role">{data.professionalTitle}</p>
              <p className="lede">{data.heroDescription}</p>
              <div className="actions">
                <Link className="button button-primary" to="/projects">
                  Explore my work <ArrowUpRight size={18} />
                </Link>
                <Link className="button" to="/contact">
                  Let's talk <ArrowRight size={18} />
                </Link>
                {resume.data?.items[0] && (
                  <a
                    className="text-link"
                    href={'/api/v1/resume/' + resume.data.items[0].data.slug + '/download'}
                  >
                    Download resume
                  </a>
                )}
              </div>
              <div className="social-links">
                {data.githubUrl && (
                  <a href={data.githubUrl}>
                    <Code2 size={17} />
                    GitHub
                  </a>
                )}
                {data.linkedinUrl && <a href={data.linkedinUrl}>LinkedIn ↗</a>}
                {data.facebookUrl && <a href={data.facebookUrl}>Facebook ↗</a>}
                {data.instagramUrl && <a href={data.instagramUrl}>Instagram ↗</a>}
                {data.publicEmail && (
                  <a href={'mailto:' + data.publicEmail}>
                    <Mail size={17} />
                    Email
                  </a>
                )}
              </div>
            </motion.div>
            <div className="portrait-wrap">
              <img
                className="portrait"
                src={data.profileImage}
                alt={data.name}
                width="480"
                height="600"
                fetchPriority="high"
              />
              <div className="portrait-caption">
                <Code2 size={21} />
                <div>
                  <b>TheRushCode</b>
                  <span>MERN stack · AI-assisted development</span>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <PageHeading
            title="TheRushCode"
            description="Profile information will be available soon."
          />
        )}
      </QueryState>
      {!hidden.includes('projects') && (
        <section>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Ideas put into practice</p>
              <h2>Selected work</h2>
            </div>
            <Link to="/projects">
              All projects <ArrowUpRight size={18} />
            </Link>
          </div>
          <QueryState pending={projects.isPending} error={projects.error}>
            <div className="project-grid">
              {projects.data?.items.map((record) => (
                <ProjectCard key={record.id} record={record} />
              ))}
            </div>
            {!projects.data?.items.length && <p>Projects will appear here when published.</p>}
          </QueryState>
        </section>
      )}
      {!hidden.includes('about') && (
        <section className="about-bento">
          <div className="glass bento-main">
            <p className="eyebrow">Behind the code</p>
            <h2>
              Curious by nature.
              <br />
              Practical by design.
            </h2>
            <p>{data?.biography}</p>
            <Link to="/about">
              Get to know me <ArrowUpRight size={18} />
            </Link>
          </div>
          <SpotlightCard
            className="glass bento-side"
            style={{ background: 'var(--card)' }}
            ambient={false}
            grain={0}
            proximity={0}
          >
            <Layers size={30} />
            <h3>From interface to API</h3>
            <p>
              Building across the MERN stack, with an interest in SaaS products and business
              automation.
            </p>
            <Link to="/services">Explore services ↗</Link>
          </SpotlightCard>
        </section>
      )}
      {!hidden.includes('skills') && <ContentSection kind="skills" title="Tools I work with" />}
      {!hidden.includes('education') && <ContentSection kind="education" title="Education" />}
      {!hidden.includes('experience') && <ContentSection kind="experience" title="Experience" />}
      {!hidden.includes('services') && <ContentSection kind="services" title="How I can help" />}
      {!hidden.includes('certifications') && (
        <ContentSection kind="certifications" title="Certifications" />
      )}
      {!hidden.includes('github') && <GitHubSection />}
      {!hidden.includes('blogs') && <ContentSection kind="blogs" title="Notes from the build" />}
      <section className="contact-banner glass">
        <p className="eyebrow">Have something in mind?</p>
        <h2>Let's build something useful.</h2>
        <Link className="button button-primary" to="/contact">
          Discuss your project <ArrowUpRight size={18} />
        </Link>
      </section>
    </>
  );
}
export function ContentSection({ kind, title }: { kind: ResourceName; title: string }) {
  const query = useContent(kind, 'limit=100');
  if (!query.isPending && !query.error && !query.data?.items.length) return null;
  return (
    <section>
      <h2>{title}</h2>
      <QueryState pending={query.isPending} error={query.error}>
        <div className={kind === 'skills' ? 'skills-grid' : 'content-grid'}>
          {query.data?.items.map((item) => (
            <ContentCard key={item.id} record={item} />
          ))}
        </div>
      </QueryState>
    </section>
  );
}
function ContentCard({ record }: { record: ContentRecord }) {
  const data = record.data;
  return (
    <article className="glass content-card">
      {'coverImage' in data && data.coverImage && (
        <img
          className="blog-cover"
          src={data.coverImage}
          alt=""
          loading="lazy"
          width="640"
          height="360"
        />
      )}
      <p className="eyebrow">
        {'category' in data ? data.category : 'organization' in data ? data.organization : ''}
      </p>
      <h3>
        {record.kind === 'blogs' ? (
          <Link to={'/blog/' + data.slug}>{data.title} ↗</Link>
        ) : (
          data.title
        )}
      </h3>
      {'proficiency' in data && <p>{data.proficiency}</p>}
      {'shortDescription' in data && <p>{data.shortDescription}</p>}
      {'description' in data && data.description && <Markdown content={data.description} />}
      {'degree' in data && (
        <p>
          {data.degree} · {data.specialization}
        </p>
      )}
      {'startDate' in data && (
        <p>
          {data.startDate}
          {data.current ? ' — Present' : data.endDate ? ' — ' + data.endDate : ''}
        </p>
      )}
      {'tags' in data && (
        <div className="tags">
          {data.tags.map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
      )}
      {'excerpt' in data && (
        <>
          <p>{data.excerpt}</p>
          <p className="muted">
            {Math.max(1, Math.ceil(data.content.split(/\s+/).length / 200))} min read ·{' '}
            {new Date(record.publishedAt || record.createdAt).toLocaleDateString()}
          </p>
        </>
      )}
      {'technologies' in data && (
        <div className="tags">
          {data.technologies.map((value) => (
            <span key={value}>{value}</span>
          ))}
        </div>
      )}
      {'achievements' in data && data.achievements.length > 0 && (
        <ul>
          {data.achievements.map((value) => (
            <li key={value}>{value}</li>
          ))}
        </ul>
      )}
      {'coursework' in data && data.coursework.length > 0 && (
        <p>Coursework · {data.coursework.join(', ')}</p>
      )}
      {'useCases' in data && data.useCases.length > 0 && (
        <ul>
          {data.useCases.map((value) => (
            <li key={value}>{value}</li>
          ))}
        </ul>
      )}
      {'inquiryLabel' in data && (
        <Link to={'/contact?service=' + encodeURIComponent(data.title)}>{data.inquiryLabel} ↗</Link>
      )}
      {'verificationUrl' in data && data.verificationUrl && (
        <a href={data.verificationUrl}>Verify credential ↗</a>
      )}
      {'media' in data && data.media && <a href={data.media}>View certificate ↗</a>}
    </article>
  );
}
export function About() {
  const query = useContent('profile');
  const data = query.data?.items[0]?.data as Profile | undefined;
  return (
    <>
      <SEO title="About" />
      <PageHeading
        eyebrow="The person behind TheRushCode"
        title="Always learning. Always building."
      />
      <QueryState pending={query.isPending} error={query.error}>
        {data && (
          <div className="about-layout">
            <img src={data.profileImage} alt={data.name} width="360" height="450" />
            <div>
              <h2>{data.name}</h2>
              <Markdown content={data.biography} />
              <h3>Where I'm headed</h3>
              <p>{data.careerObjectives}</p>
              {data.location && <p>Based in {data.location}</p>}
            </div>
          </div>
        )}
      </QueryState>
      <ContentSection kind="skills" title="Technical skills" />
      <ContentSection kind="education" title="Education" />
      <ContentSection kind="experience" title="Experience" />
      <ContentSection kind="certifications" title="Certifications" />
      <GitHubSection />
    </>
  );
}
export function Listing({ blog = false }: { blog?: boolean }) {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') || '');
  const kind = blog ? 'blogs' : 'projects';
  const query = useContent(kind, params.toString());
  const facets = useQuery({
    queryKey: ['facets', kind],
    queryFn: () =>
      api<{ categories: string[]; technologies: string[]; tags: string[] }>('/facets/' + kind),
  });
  useEffect(() => {
    const timeout = setTimeout(() => {
      if (search !== (params.get('search') || '')) {
        const next = new URLSearchParams(params);
        next.set('search', search);
        next.delete('page');
        setParams(next, { replace: true });
      }
    }, 300);
    return () => clearTimeout(timeout);
  }, [search, params, setParams]);
  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    setParams(next);
  }
  return (
    <>
      <SEO title={blog ? 'Technical blog' : 'Projects'} />
      <PageHeading
        eyebrow={blog ? 'Notes from the build' : 'Selected work'}
        title={blog ? 'Ideas worth writing down.' : 'Built to solve real problems.'}
        description={
          blog
            ? 'Thoughts on software, learning and the details along the way.'
            : 'Explore original projects and the decisions behind them.'
        }
      />
      <div className="filters glass">
        <label>
          Search
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={blog ? 'Find an article' : 'Find a project'}
          />
        </label>
        <label>
          Category
          <select
            aria-label="Category"
            value={params.get('category') || ''}
            onChange={(event) => filter('category', event.target.value)}
          >
            <option value="">All categories</option>
            {facets.data?.categories.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        {!blog && (
          <>
            <label>
              Technology
              <select
                aria-label="Technology"
                value={params.get('technologies') || ''}
                onChange={(event) => filter('technologies', event.target.value)}
              >
                <option value="">All technologies</option>
                {facets.data?.technologies.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <label>
              Status
              <select
                value={params.get('status') || ''}
                onChange={(event) => filter('status', event.target.value)}
              >
                <option value="">All statuses</option>
                {['Live', 'Completed', 'In development', 'Prototype', 'Planned', 'Archived'].map(
                  (value) => (
                    <option key={value}>{value}</option>
                  ),
                )}
              </select>
            </label>
          </>
        )}
        {blog && (
          <label>
            Tag
            <select
              aria-label="Tag"
              value={params.get('tags') || ''}
              onChange={(event) => filter('tags', event.target.value)}
            >
              <option value="">All tags</option>
              {facets.data?.tags.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          Sort
          <select
            value={params.get('sort') || ''}
            onChange={(event) => filter('sort', event.target.value)}
          >
            <option value="">Featured first</option>
            <option value="newest">Newest</option>
            <option value="title">Title</option>
          </select>
        </label>
      </div>
      <QueryState pending={query.isPending} error={query.error}>
        <div className={blog ? 'content-grid' : 'project-grid'}>
          {query.data?.items.map((record) =>
            blog ? (
              <ContentCard key={record.id} record={record} />
            ) : (
              <ProjectCard key={record.id} record={record} />
            ),
          )}
        </div>
        {query.data?.total === 0 && (
          <div className="empty">
            <h2>{blog ? 'No articles yet' : 'No matching projects'}</h2>
            <p>
              {blog ? 'Published articles will appear here.' : 'Try a different search or filter.'}
            </p>
          </div>
        )}
        <div className="pagination">
          <Button
            disabled={!query.data || query.data.page <= 1}
            onClick={() => {
              const next = new URLSearchParams(params);
              next.set('page', String((query.data?.page || 1) - 1));
              setParams(next);
            }}
          >
            Previous
          </Button>
          <span>
            Page {query.data?.page || 1} · {query.data?.total || 0} results
          </span>
          <Button
            disabled={!query.data || query.data.page * query.data.limit >= query.data.total}
            onClick={() => {
              const next = new URLSearchParams(params);
              next.set('page', String((query.data?.page || 1) + 1));
              setParams(next);
            }}
          >
            Next
          </Button>
        </div>
      </QueryState>
    </>
  );
}
export function Details({ blog = false, preview }: { blog?: boolean; preview?: ContentRecord }) {
  const { slug = '' } = useParams();
  const query = useRecord(blog ? 'blogs' : 'projects', preview ? '' : slug);
  const record = preview || query.data;
  const related = useContent(blog ? 'blogs' : 'projects', 'limit=4');
  if (!record)
    return (
      <QueryState pending={query.isPending} error={query.error}>
        <p>Content unavailable.</p>
      </QueryState>
    );
  const data = preview
    ? (JSON.parse(
        JSON.stringify(record.data).replace(
          /\/api\/v1\/media\/([a-f0-9]{24})/g,
          '/api/v1/admin/media/$1/preview',
        ),
      ) as typeof record.data)
    : record.data;
  return (
    <>
      <SEO
        title={'seo' in data && data.seo.title ? data.seo.title : data.title}
        image={
          'thumbnail' in data ? data.thumbnail : 'coverImage' in data ? data.coverImage : undefined
        }
        description={
          'seo' in data && data.seo.description
            ? data.seo.description
            : 'shortDescription' in data
              ? data.shortDescription
              : 'excerpt' in data
                ? data.excerpt
                : undefined
        }
      />
      {preview && <p className="notice">Private draft preview</p>}
      <Link to={blog ? '/blog' : '/projects'}>← {blog ? 'All articles' : 'All projects'}</Link>
      <PageHeading
        eyebrow={'category' in data ? data.category : undefined}
        title={data.title}
        description={
          'shortDescription' in data
            ? data.shortDescription
            : 'excerpt' in data
              ? data.excerpt
              : undefined
        }
      />
      {'content' in data ? (
        <>
          {data.coverImage && (
            <img
              className="case-cover"
              src={data.coverImage}
              alt={data.title + ' cover'}
              width="1200"
              height="675"
            />
          )}
          <p className="muted">
            {new Date(record.publishedAt || record.createdAt).toLocaleDateString()} · Updated{' '}
            {new Date(record.updatedAt).toLocaleDateString()} ·{' '}
            {Math.max(1, Math.ceil(data.content.split(/\s+/).length / 200))} min read
          </p>
          <ArticleBody content={data.content} />
          <Button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(window.location.href);
                toast.success('Article link copied');
              } catch (error) {
                errorToast(error);
              }
            }}
          >
            Copy article link
          </Button>
        </>
      ) : null}
      {'status' in data && (
        <>
          <div className="tags">
            <span>{data.status}</span>
            {data.technologies.map((value) => (
              <span key={value}>{value}</span>
            ))}
          </div>
          <div className="actions">
            {data.liveUrl && (
              <a className="button button-primary" href={data.liveUrl}>
                Live website ↗
              </a>
            )}
            {data.githubUrl && (
              <a className="button" href={data.githubUrl}>
                Source code ↗
              </a>
            )}
          </div>
          {data.thumbnail && (
            <img
              className="case-cover"
              src={data.thumbnail}
              alt={data.title + ' screenshot'}
              width="1200"
              height="750"
            />
          )}
          {(
            [
              ['Overview', data.description],
              ['Problem', data.problemStatement],
              ['Solution', data.solution],
              ['Architecture', data.architecture],
              ['Implementation approach', data.implementation],
              ['Database design', data.databaseDesign],
              ['Challenges and solutions', data.challenges],
              ['Future improvements', data.futureImprovements],
            ] as const
          )
            .filter(([, value]) => value)
            .map(([title, value]) => (
              <section className="case-section" key={title}>
                <h2>{title}</h2>
                <Markdown content={value} />
              </section>
            ))}
          {(
            [
              ['Target users', data.targetUsers],
              ['Objectives', data.objectives],
              ['Features', data.features],
            ] as const
          )
            .filter(([, values]) => values.length)
            .map(([title, values]) => (
              <section key={title}>
                <h2>{title}</h2>
                <ul>
                  {values.map((value) => (
                    <li key={value}>{value}</li>
                  ))}
                </ul>
              </section>
            ))}
          {data.timeline && <p>Development timeline · {data.timeline}</p>}
          {!!data.screenshots.length && (
            <section>
              <h2>Screenshots</h2>
              <div className="gallery">
                {data.screenshots.map((src, index) => (
                  <Dialog.Root key={src}>
                    <Dialog.Trigger className="gallery-trigger">
                      <img
                        src={src}
                        alt={data.title + ' screenshot ' + (index + 1)}
                        loading="lazy"
                      />
                    </Dialog.Trigger>
                    <Dialog.Portal>
                      <Dialog.Overlay className="dialog-overlay" />
                      <Dialog.Content className="dialog-content gallery-dialog">
                        <Dialog.Title>
                          {data.title} · Screenshot {index + 1}
                        </Dialog.Title>
                        <Dialog.Description>
                          Application screenshot. Press Escape to close.
                        </Dialog.Description>
                        <img src={src} alt={data.title + ' screenshot ' + (index + 1)} />
                        <Dialog.Close asChild>
                          <Button>Close</Button>
                        </Dialog.Close>
                      </Dialog.Content>
                    </Dialog.Portal>
                  </Dialog.Root>
                ))}
              </div>
            </section>
          )}
        </>
      )}
      {!preview &&
        related.data &&
        related.data.items.filter((item) => item.id !== record.id).length > 0 && (
          <section>
            <h2>Keep exploring</h2>
            <div className="content-grid">
              {related.data.items
                .filter((item) => item.id !== record.id)
                .slice(0, 3)
                .map((item) => (
                  <article className="glass content-card" key={item.id}>
                    <Link to={(blog ? '/blog/' : '/projects/') + item.data.slug}>
                      {item.data.title} ↗
                    </Link>
                  </article>
                ))}
            </div>
          </section>
        )}
    </>
  );
}
function ArticleBody({ content }: { content: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [headings, setHeadings] = useState<{ id: string; title: string }[]>([]);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const update = () =>
      setHeadings(
        [...element.querySelectorAll('h2[id],h3[id]')].map((heading) => ({
          id: heading.id,
          title: heading.textContent || '',
        })),
      );
    const observer = new MutationObserver(update);
    observer.observe(element, { childList: true, subtree: true });
    update();
    return () => observer.disconnect();
  }, [content]);
  return (
    <>
      {headings.length > 0 && (
        <nav className="toc" aria-label="Table of contents">
          {headings.map((heading) => (
            <a key={heading.id} href={'#' + heading.id}>
              {heading.title}
            </a>
          ))}
        </nav>
      )}
      <div ref={container}>
        <Markdown content={content} />
      </div>
    </>
  );
}
export function Services() {
  return (
    <>
      <SEO title="Services" />
      <PageHeading
        eyebrow="Software for your next step"
        title="From a clear idea to a working product."
        description="Discuss your goals and we'll work out the right approach."
      />
      <ContentSection kind="services" title="How I can help" />
    </>
  );
}
export function Resume() {
  const resume = useContent('resumes', 'limit=1');
  const profile = useContent('profile');
  const data = profile.data?.items[0]?.data as Profile | undefined;
  const current = resume.data?.items[0]?.data as
    z.infer<typeof resourceSchemas.resumes> | undefined;
  return (
    <>
      <SEO title="Resume" />
      <PageHeading title={data?.name || 'Resume'} description={data?.professionalTitle} />
      <div className="actions no-print">
        <Button onClick={() => window.print()}>Print resume</Button>
        {current && (
          <a
            className="button button-primary"
            href={'/api/v1/resume/' + current.slug + '/download'}
          >
            Download PDF
          </a>
        )}
      </div>
      {data && <p>{data.biography}</p>}
      <QueryState pending={resume.isPending} error={resume.error}>
        {current ? (
          <section className="no-print">
            <h2>{current.title}</h2>
            <p>{current.description}</p>
            <object
              className="resume-preview"
              data={current.file}
              type="application/pdf"
              aria-label="Resume PDF preview"
            >
              <p>
                Your browser can open the resume using the <a href={current.file}>PDF link</a>.
              </p>
            </object>
          </section>
        ) : (
          <p className="notice">A downloadable PDF will appear when a resume is published.</p>
        )}
      </QueryState>
      <ContentSection kind="skills" title="Technical skills" />
      <ContentSection kind="education" title="Education" />
      <ContentSection kind="experience" title="Experience" />
      <ContentSection kind="projects" title="Project experience" />
      {data?.publicEmail && <a href={'mailto:' + data.publicEmail}>{data.publicEmail}</a>}
    </>
  );
}
export function Contact() {
  const [params] = useSearchParams();
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [success, setSuccess] = useState('');
  const form = useForm<z.input<typeof inquirySchema>, unknown, z.output<typeof inquirySchema>>({
    resolver: zodResolver(inquirySchema),
    defaultValues: {
      name: '',
      email: '',
      subject: params.get('service') ? 'Inquiry about ' + params.get('service') : '',
      message: '',
      company: '',
      inquiryType: 'General inquiry',
      budget: '',
      timeline: '',
      website: '',
    },
  });
  const field = (
    name: 'name' | 'email' | 'company' | 'subject' | 'budget' | 'timeline',
    label: string,
    type = 'text',
  ) => (
    <label>
      {label}
      <input
        type={type}
        aria-label={label}
        {...form.register(name)}
        aria-invalid={!!form.formState.errors[name]}
        aria-describedby={name + '-error'}
      />
      <span id={name + '-error'} className="field-error">
        {form.formState.errors[name]?.message}
      </span>
    </label>
  );
  return (
    <>
      <SEO title="Contact" />
      <PageHeading
        eyebrow="Let's talk"
        title="Good software starts with a conversation."
        description="Tell me about your project, opportunity or idea."
      />
      <div className="contact-layout">
        <div className="glass contact-aside">
          <Mail size={28} />
          <h2>What are you working on?</h2>
          <p>Share a little context, what you need, and what success looks like.</p>
          <p>For internships, roles, freelance projects and collaborations.</p>
          <Link to="/privacy">How inquiry data is handled ↗</Link>
        </div>
        <form
          className="glass form-panel"
          onSubmit={form.handleSubmit(async (data) => {
            try {
              const result = await api<{ message: string }>('/contact', {
                method: 'POST',
                headers: { 'idempotency-key': key },
                body: JSON.stringify(data),
              });
              setSuccess(result.message);
              form.reset();
              setKey(crypto.randomUUID());
            } catch (error) {
              errorToast(error);
            }
          })}
          noValidate
        >
          <div className="form-grid">
            {field('name', 'Full name')}
            {field('email', 'Email address', 'email')}
            {field('company', 'Company (optional)')}
            <label>
              Inquiry type
              <select {...form.register('inquiryType')}>
                {inquirySchema.shape.inquiryType.unwrap().options.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          </div>
          {field('subject', 'Subject')}
          <label>
            Message
            <textarea
              rows={6}
              aria-label="Message"
              {...form.register('message')}
              aria-invalid={!!form.formState.errors.message}
              aria-describedby="message-error"
            />
            <span id="message-error" className="field-error">
              {form.formState.errors.message?.message}
            </span>
          </label>
          <div className="form-grid">
            {field('budget', 'Estimated budget (optional)')}
            {field('timeline', 'Expected timeline (optional)')}
          </div>
          <label className="honeypot" aria-hidden="true">
            Website
            <input tabIndex={-1} autoComplete="off" {...form.register('website')} />
          </label>
          <label className="checkbox">
            <input type="checkbox" {...form.register('privacy')} />I agree to the{' '}
            <Link to="/privacy">privacy policy</Link> and the use of my details to respond to this
            inquiry.
          </label>
          {form.formState.errors.privacy && (
            <p role="alert" className="field-error">
              Please acknowledge the privacy policy.
            </p>
          )}
          <Button variant="primary" type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Saving inquiry…' : 'Send inquiry'}
            <ArrowUpRight size={18} />
          </Button>
          <p role="status">{success}</p>
        </form>
      </div>
    </>
  );
}
export function GitHubSection() {
  const query = useQuery({
    queryKey: ['github'],
    queryFn: () =>
      api<{
        data: {
          profile: { login: string; html_url: string };
          repositories: {
            name: string;
            description: string;
            language: string;
            stars: number;
            forks: number;
            updatedAt: string;
            url: string;
            featured: boolean;
          }[];
        };
        stale: boolean;
      }>('/github'),
    retry: false,
  });
  return (
    <section>
      <div className="section-heading">
        <h2>On GitHub</h2>
        <a href="https://github.com/TheRushCode">View profile ↗</a>
      </div>
      {query.isPending ? (
        <p role="status">Loading GitHub…</p>
      ) : query.error ? (
        <p className="notice">
          GitHub information is temporarily unavailable. Visit the profile to explore repositories.
        </p>
      ) : (
        <>
          {query.data.stale && <p>Showing cached GitHub information.</p>}
          <div className="content-grid">
            {[...query.data.data.repositories]
              .sort((a, b) => Number(b.featured) - Number(a.featured))
              .slice(0, 6)
              .map((repo) => (
                <article className="glass content-card" key={repo.name}>
                  <Code2 size={22} />
                  <h3>
                    <a href={repo.url}>{repo.name} ↗</a>
                  </h3>
                  <p>{repo.description}</p>
                  <p className="muted">
                    {repo.language} · {repo.stars} stars · {repo.forks} forks
                  </p>
                  <p className="muted">Updated {new Date(repo.updatedAt).toLocaleDateString()}</p>
                </article>
              ))}
          </div>
        </>
      )}
    </section>
  );
}
export function Privacy() {
  return (
    <>
      <SEO title="Privacy policy" />
      <PageHeading title="Privacy policy" />
      <div className="prose">
        <p>
          Contact inquiries collect the details you submit so Rushikesh Waghmare can review and
          respond to your message. Required details are your name, email, inquiry type, subject and
          message. Company, budget and timeline are optional.
        </p>
        <p>
          Inquiries are stored in MongoDB. When configured, Brevo delivers notification and
          acknowledgement emails. Cloudinary stores portfolio media. Access to inquiries and
          administrative records is restricted to the administrator.
        </p>
        <p>
          Session cookies secure the administrative area. A CSRF cookie protects submitted forms.
          Your theme preference is stored on your device. Optional analytics count pages and resume
          downloads without visitor profiles or advertising cookies. The server respects the Do Not
          Track setting for page counts.
        </p>
        <p>
          To request access to or deletion of inquiry details, use the contact form and identify the
          email address associated with your inquiry. Retention is managed by the administrator.
          Avoid sending sensitive personal information.
        </p>
      </div>
    </>
  );
}
export function NotFound() {
  return (
    <>
      <SEO title="Page not found" />
      <PageHeading title="This page took a different route." />
      <Link className="button" to="/">
        Back to home
      </Link>
    </>
  );
}

import { useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { toast } from 'sonner';
import { LayoutDashboard, LogOut, ArrowUpRight } from 'lucide-react';
import {
  resourceNames,
  resourceSchemas,
  messageStatuses,
  slugify,
  type ContentRecord,
  type ResourceName,
} from '../../../shared/src/contracts';
import { api, downloadCsv, errorToast, type PageResult } from '../api';
import { useContent } from '../hooks';
import { Details, QueryState, PageHeading } from '../public';
import { PasswordChange } from '../auth';
import { Button } from '../components/ui/button';
import { Confirm } from '../components/ui/confirm';
import { SEO } from '../seo';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';

const labels: Record<string, string> = {
  profile: 'Profile',
  projects: 'Projects',
  skills: 'Skills',
  education: 'Education',
  experience: 'Experience',
  services: 'Services',
  certifications: 'Certifications',
  blogs: 'Articles',
  resumes: 'Resume versions',
  settings: 'Settings',
};
export function AdminLayout() {
  const navigate = useNavigate();
  const client = useQueryClient();
  return (
    <div className="admin-shell">
      <SEO title="Admin workspace" />
      <aside className="admin-nav">
        <Link className="brand" to="/admin/dashboard">
          TheRushCode<span> / CMS</span>
        </Link>
        <nav aria-label="Administration">
          <NavLink to="/admin/dashboard">
            <LayoutDashboard size={16} />
            Overview
          </NavLink>
          {resourceNames.map((kind) => (
            <NavLink to={'/admin/content/' + kind} key={kind}>
              {labels[kind]}
            </NavLink>
          ))}
          <NavLink to="/admin/messages">Inquiries</NavLink>
          <NavLink to="/admin/media">Media library</NavLink>
          <NavLink to="/admin/analytics">Analytics</NavLink>
          <NavLink to="/admin/audit">Audit log</NavLink>
          <NavLink to="/admin/security">Account security</NavLink>
        </nav>
        <Link to="/">
          View website <ArrowUpRight size={16} />
        </Link>
        <Button
          onClick={async () => {
            try {
              await api('/auth/logout', { method: 'POST' });
              client.clear();
              navigate('/admin/login');
            } catch (error) {
              errorToast(error);
            }
          }}
        >
          <LogOut size={16} />
          Sign out
        </Button>
      </aside>
      <main id="main-content" className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
type DashboardData = {
  projects: { _id: string; count: number }[];
  blogs: { _id: string; count: number }[];
  inquiries: number;
  unread: number;
  downloads: number;
  activity: AuditItem[];
};
type AuditItem = {
  _id: string;
  action: string;
  resource: string;
  resourceId?: string;
  createdAt: string;
};
export function Dashboard() {
  const query = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api<DashboardData>('/admin/dashboard'),
  });
  return (
    <>
      <PageHeading
        title="Your workspace"
        description="Content, conversations and the details that keep your portfolio current."
      />
      <QueryState pending={query.isPending} error={query.error}>
        {query.data && (
          <>
            <div className="stats-grid">
              {[
                ['Projects', query.data.projects.reduce((sum, item) => sum + item.count, 0)],
                [
                  'Published projects',
                  query.data.projects.find((item) => item._id === 'published')?.count || 0,
                ],
                [
                  'Draft projects',
                  query.data.projects.find((item) => item._id === 'draft')?.count || 0,
                ],
                ['Inquiries', query.data.inquiries],
                ['Unread inquiries', query.data.unread],
                [
                  'Published articles',
                  query.data.blogs.find((item) => item._id === 'published')?.count || 0,
                ],
                [
                  'Draft articles',
                  query.data.blogs.find((item) => item._id === 'draft')?.count || 0,
                ],
                ['Resume downloads', query.data.downloads],
              ].map(([label, value]) => (
                <div className="glass stat" key={label}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <h2>Recent activity</h2>
            <AuditTable items={query.data.activity} />
          </>
        )}
      </QueryState>
    </>
  );
}
interface FieldSchema {
  type?: string;
  enum?: string[];
  default?: unknown;
  properties?: Record<string, FieldSchema>;
  items?: FieldSchema;
  anyOf?: FieldSchema[];
  minLength?: number;
  maxLength?: number;
}
function initialValue(field: FieldSchema): unknown {
  if (field.default !== undefined) return structuredClone(field.default);
  if (field.type === 'object')
    return Object.fromEntries(
      Object.entries(field.properties || {}).map(([key, value]) => [key, initialValue(value)]),
    );
  if (field.type === 'array') return [];
  if (field.type === 'boolean') return false;
  if (field.type === 'number' || field.type === 'integer') return 0;
  return field.enum?.[0] || '';
}
function labelFor(value: string) {
  return value.replace(/([A-Z])/g, ' $1').replace(/^./, (value) => value.toUpperCase());
}
function Field({
  name,
  schema,
  value,
  onChange,
}: {
  name: string;
  schema: FieldSchema;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const label = labelFor(name);
  if (schema.type === 'object')
    return (
      <fieldset>
        <legend>{label}</legend>
        {Object.entries(schema.properties || {}).map(([key, field]) => (
          <Field
            key={key}
            name={key}
            schema={field}
            value={((value as Record<string, unknown>) || {})[key]}
            onChange={(next) => onChange({ ...(value as Record<string, unknown>), [key]: next })}
          />
        ))}
      </fieldset>
    );
  if (schema.type === 'boolean')
    return (
      <label className="checkbox">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => onChange(event.target.checked)}
        />
        {label}
      </label>
    );
  if (schema.enum)
    return (
      <label>
        {label}
        <select
          aria-label={label}
          value={String(value ?? '')}
          onChange={(event) => onChange(event.target.value)}
        >
          {schema.enum.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </label>
    );
  if (schema.type === 'array')
    return (
      <label>
        {label}
        <textarea
          aria-label={label}
          rows={3}
          value={Array.isArray(value) ? value.join('\n') : String(value || '')}
          onChange={(event) => onChange(event.target.value)}
        />
        <span className="muted">One item per line.</span>
      </label>
    );
  const inputType = schema.type === 'number' || schema.type === 'integer' ? 'number' : 'text';
  if (
    [
      'content',
      'biography',
      'description',
      'problemStatement',
      'solution',
      'architecture',
      'implementation',
      'databaseDesign',
      'challenges',
      'futureImprovements',
      'careerObjectives',
    ].includes(name)
  )
    return (
      <label>
        {label}
        <textarea
          aria-label={label}
          rows={name === 'content' ? 16 : 4}
          value={String(value ?? '')}
          onChange={(event) => onChange(event.target.value)}
          maxLength={schema.maxLength}
        />
        {name === 'content' && (
          <span className="muted">Markdown is supported. HTML is disabled.</span>
        )}
      </label>
    );
  return (
    <label>
      {label}
      <input
        aria-label={label}
        type={inputType}
        value={String(value ?? '')}
        onChange={(event) =>
          onChange(inputType === 'number' ? Number(event.target.value) : event.target.value)
        }
        maxLength={schema.maxLength}
      />
      {['file', 'thumbnail', 'coverImage', 'profileImage', 'media'].includes(name) && (
        <span className="muted">Use a path copied from the media library.</span>
      )}
    </label>
  );
}
function normalize(schema: FieldSchema, data: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(schema.properties || {}).map(([key, field]) => {
      let value = data[key];
      if (field.type === 'array' && typeof value === 'string')
        value = value
          .split('\n')
          .map((item) => item.trim())
          .filter(Boolean);
      if (field.type === 'object')
        value = normalize(field, (value || {}) as Record<string, unknown>);
      return [key, value];
    }),
  );
}
export function ContentManager() {
  const { kind: raw = 'projects' } = useParams();
  if (!resourceNames.includes(raw as ResourceName))
    return <PageHeading title="Unknown content section" />;
  return <ContentManagerSection key={raw} kind={raw as ResourceName} />;
}
function ContentManagerSection({ kind }: { kind: ResourceName }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<ContentRecord | 'new' | null>(null);
  const query = useContent(
    kind,
    new URLSearchParams({ search, page: String(page), limit: '12' }).toString(),
    true,
  );
  const client = useQueryClient();
  function refresh() {
    void client.invalidateQueries();
    setEditing(null);
  }
  return (
    <div key={kind}>
      <PageHeading
        title={labels[kind]}
        description="Save drafts, preview changes, and publish when ready."
      />
      <div className="toolbar">
        <label>
          Search
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <Button
          variant="primary"
          onClick={() => setEditing('new')}
          disabled={['profile', 'settings'].includes(kind) && !!query.data?.total}
        >
          Create {kind === 'blogs' ? 'article' : 'record'}
        </Button>
      </div>
      {editing && (
        <Editor
          key={kind + (editing === 'new' ? 'new' : editing.id)}
          kind={kind}
          record={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
      <QueryState pending={query.isPending} error={query.error}>
        <div className="record-list">
          {query.data?.items.map((record) => (
            <article className="glass record-row" key={record.id}>
              <div>
                <h2>{record.data.title}</h2>
                <p>
                  {record.data.publicationStatus} · Order {record.data.displayOrder} · Version{' '}
                  {record.version}
                </p>
              </div>
              <div className="actions">
                <Button onClick={() => setEditing(record)}>Edit</Button>
                {!['profile', 'settings'].includes(kind) && (
                  <Button
                    onClick={async () => {
                      try {
                        await api('/admin/content/' + kind + '/' + record.id + '/duplicate', {
                          method: 'POST',
                        });
                        refresh();
                        toast.success('Draft copy created');
                      } catch (error) {
                        errorToast(error);
                      }
                    }}
                  >
                    Duplicate draft
                  </Button>
                )}
                <Confirm
                  label="Delete"
                  title={'Delete ' + record.data.title + '?'}
                  description="This permanently removes this content record."
                  onConfirm={() => {
                    void api('/admin/content/' + kind + '/' + record.id, {
                      method: 'DELETE',
                      headers: { 'if-match': String(record.version) },
                    })
                      .then(() => {
                        refresh();
                        toast.success('Record deleted');
                      })
                      .catch(errorToast);
                  }}
                />
              </div>
            </article>
          ))}
        </div>
        {query.data?.total === 0 && <p className="empty">No records in this section yet.</p>}
        <div className="pagination">
          <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span>
            Page {page} · {query.data?.total || 0} records
          </span>
          <Button
            disabled={!query.data || page * 12 >= query.data.total}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      </QueryState>
    </div>
  );
}
function Editor({
  kind,
  record,
  onClose,
  onSaved,
}: {
  kind: ResourceName;
  record?: ContentRecord;
  onClose: () => void;
  onSaved: () => void;
}) {
  const schema = z.toJSONSchema(resourceSchemas[kind]) as FieldSchema;
  const [data, setData] = useState<Record<string, unknown>>(() =>
    record
      ? (structuredClone(record.data) as Record<string, unknown>)
      : (initialValue(schema) as Record<string, unknown>),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const [automaticSlug, setAutomaticSlug] = useState(!record);
  const normalized = normalize(schema, data);
  const parsed = resourceSchemas[kind].safeParse(normalized);
  async function save(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!parsed.success) {
      setError(
        parsed.error.issues
          .map((issue) => labelFor(issue.path.join('.')) + ' ' + issue.message)
          .join('. '),
      );
      return;
    }
    setBusy(true);
    try {
      await api('/admin/content/' + kind + (record ? '/' + record.id : ''), {
        method: record ? 'PUT' : 'POST',
        headers: record ? { 'if-match': String(record.version) } : undefined,
        body: JSON.stringify(parsed.data),
      });
      toast.success('Content saved');
      onSaved();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to save');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="glass editor">
      <div className="section-heading">
        <h2>{record ? 'Edit record' : 'New record'}</h2>
        <Button type="button" onClick={onClose}>
          Close editor
        </Button>
      </div>
      <form onSubmit={save}>
        <div className="editor-grid">
          {Object.entries(schema.properties || {}).map(([key, field]) => (
            <Field
              key={key}
              name={key}
              schema={field}
              value={data[key]}
              onChange={(value) => {
                if (key === 'slug') setAutomaticSlug(false);
                setData((current) => ({
                  ...current,
                  [key]: value,
                  ...(key === 'title' && automaticSlug ? { slug: slugify(String(value)) } : {}),
                }));
              }}
            />
          ))}
        </div>
        <p className="field-error" role="alert">
          {error}
        </p>
        <div className="actions">
          <Button variant="primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save changes'}
          </Button>
          {['projects', 'blogs'].includes(kind) && (
            <Button type="button" onClick={() => setPreview(!preview)}>
              {preview ? 'Hide preview' : 'Preview draft'}
            </Button>
          )}
        </div>
      </form>
      {preview &&
        (parsed.success ? (
          <div className="draft-preview">
            <Details
              blog={kind === 'blogs'}
              preview={{
                id: record?.id || 'preview',
                kind,
                data: parsed.data,
                version: 1,
                createdAt: record?.createdAt || new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              }}
            />
          </div>
        ) : (
          <p role="alert">Complete required fields to preview.</p>
        ))}
    </section>
  );
}
type Inquiry = {
  _id: string;
  name: string;
  email: string;
  company: string;
  inquiryType: string;
  subject: string;
  message: string;
  budget: string;
  timeline: string;
  status: string;
  notes: string;
  notification: string;
  acknowledgement: string;
  createdAt: string;
};
export function Messages() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('newest');
  const params = new URLSearchParams({ search, status, page: String(page), sort }).toString();
  const query = useQuery({
    queryKey: ['messages', params],
    queryFn: () => api<PageResult<Inquiry>>('/admin/messages?' + params),
  });
  const client = useQueryClient();
  return (
    <>
      <PageHeading title="Inquiries" description="Keep track of opportunities and conversations." />
      <div className="toolbar">
        <label>
          Search inquiries
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          Status
          <select
            aria-label="Status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {messageStatuses.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Sort
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
          </select>
        </label>
        <Button
          onClick={() => {
            void downloadCsv('/admin/messages/export?' + params).catch(errorToast);
          }}
        >
          Export matching inquiries
        </Button>
      </div>
      <QueryState pending={query.isPending} error={query.error}>
        {query.data?.items.map((item) => (
          <InquiryRow
            key={item._id + item.status + item.notes}
            item={item}
            refresh={() => {
              void client.invalidateQueries({ queryKey: ['messages'] });
              void client.invalidateQueries({ queryKey: ['dashboard'] });
            }}
          />
        ))}
        {query.data?.total === 0 && <p className="empty">No matching inquiries.</p>}
        <div className="pagination">
          <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span>Page {page}</span>
          <Button
            disabled={!query.data || page * query.data.limit >= query.data.total}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      </QueryState>
    </>
  );
}
function InquiryRow({ item, refresh }: { item: Inquiry; refresh: () => void }) {
  const [status, setStatus] = useState(item.status);
  const [notes, setNotes] = useState(item.notes);
  const [confirmReplied, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <article className="glass inquiry">
      <div className="section-heading">
        <h2>{item.subject}</h2>
        <span className="tag">{item.status}</span>
      </div>
      <p>
        <b>{item.name}</b> · <a href={'mailto:' + item.email}>{item.email}</a>
        {item.company ? ' · ' + item.company : ''}
      </p>
      <p className="muted">
        {item.inquiryType} · {new Date(item.createdAt).toLocaleString()}
      </p>
      <p className="message-body">{item.message}</p>
      {item.budget && <p>Budget · {item.budget}</p>}
      {item.timeline && <p>Timeline · {item.timeline}</p>}
      <p>
        Notification · {item.notification} / Acknowledgement · {item.acknowledgement}
      </p>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          try {
            await api('/admin/messages/' + item._id, {
              method: 'PATCH',
              body: JSON.stringify({ status, notes, confirmReplied }),
            });
            refresh();
            toast.success('Inquiry updated');
          } catch (error) {
            errorToast(error);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Status
          <select
            aria-label="Status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            {messageStatuses.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        {status === 'replied' && (
          <label className="checkbox">
            <input
              type="checkbox"
              checked={confirmReplied}
              onChange={(event) => setConfirm(event.target.checked)}
            />
            I confirm I have replied to this inquiry.
          </label>
        )}
        <label>
          Internal notes
          <textarea
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={10000}
          />
        </label>
        <div className="actions">
          <Button disabled={busy} variant="primary">
            Save inquiry
          </Button>
          <Button
            type="button"
            onClick={async () => {
              try {
                const result = await api<{ notification: string; acknowledgement: string }>(
                  '/admin/messages/' + item._id + '/retry',
                  { method: 'POST' },
                );
                toast.info('Notification status: ' + result.notification);
                refresh();
              } catch (error) {
                errorToast(error);
              }
            }}
          >
            Retry email delivery
          </Button>
          <Confirm
            label="Delete inquiry"
            title="Delete this inquiry?"
            description="This permanently removes the message and internal notes."
            onConfirm={() => {
              void api('/admin/messages/' + item._id, { method: 'DELETE' })
                .then(refresh)
                .catch(errorToast);
            }}
          />
        </div>
      </form>
    </article>
  );
}
type MediaItem = {
  id: string;
  name: string;
  alt: string;
  contentType: string;
  bytes: number;
  path: string;
  usages: { id: string; title: string; kind: string }[];
};
export function MediaLibrary() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ['media', search, page],
    queryFn: () =>
      api<PageResult<MediaItem>>(
        '/admin/media?' + new URLSearchParams({ search, page: String(page) }),
      ),
  });
  const client = useQueryClient();
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ['media'] });
  };
  return (
    <>
      <PageHeading
        title="Media library"
        description="Upload PNG, JPEG, WebP or PDF files up to 4 MB. Copy a path to use it in the content editor."
      />
      <form
        className="glass form-panel"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          setBusy(true);
          try {
            await api('/admin/media', { method: 'POST', body: new FormData(form) });
            form.reset();
            refresh();
            toast.success('Media uploaded');
          } catch (error) {
            errorToast(error);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          File
          <input
            name="file"
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            required
          />
        </label>
        <label>
          Alternative text
          <input name="alt" maxLength={500} />
        </label>
        <Button variant="primary" disabled={busy}>
          {busy ? 'Uploading…' : 'Upload file'}
        </Button>
      </form>
      <label>
        Search media
        <input
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
      </label>
      <QueryState pending={query.isPending} error={query.error}>
        <div className="content-grid">
          {query.data?.items.map((item) => (
            <MediaRow key={item.id} item={item} refresh={refresh} />
          ))}
          {query.data?.total === 0 && <p>No uploaded media yet.</p>}
        </div>
        <div className="pagination">
          <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span>Page {page}</span>
          <Button
            disabled={!query.data || page * query.data.limit >= query.data.total}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      </QueryState>
    </>
  );
}
function MediaRow({ item, refresh }: { item: MediaItem; refresh: () => void }) {
  return (
    <article className="glass content-card">
      <h2>{item.name}</h2>
      <p>
        {item.contentType} · {(item.bytes / 1024).toFixed(0)} KB
      </p>
      <a href={'/api/v1/admin/media/' + item.id + '/preview'} target="_blank" rel="noreferrer">
        Preview file ↗
      </a>
      <code className="media-path">{item.path}</code>
      <Button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(item.path);
            toast.success('Media path copied');
          } catch (error) {
            errorToast(error);
          }
        }}
      >
        Copy path
      </Button>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          try {
            await api('/admin/media/' + item.id, {
              method: 'PATCH',
              body: JSON.stringify({ name: data.get('name'), alt: data.get('alt') }),
            });
            toast.success('Media details saved');
            refresh();
          } catch (error) {
            errorToast(error);
          }
        }}
      >
        <label>
          Name
          <input name="name" defaultValue={item.name} required maxLength={180} />
        </label>
        <label>
          Alternative text
          <input name="alt" defaultValue={item.alt} maxLength={500} />
        </label>
        <Button>Save details</Button>
      </form>
      <p>Used by {item.usages.length} content record(s)</p>
      {item.usages.map((usage) => (
        <p key={usage.id}>
          {usage.kind} · {usage.title}
        </p>
      ))}
      <Confirm
        label="Delete file"
        title="Delete this file?"
        description="Deletion is blocked while content references this file."
        onConfirm={() => {
          void api('/admin/media/' + item.id, { method: 'DELETE' })
            .then(refresh)
            .catch(errorToast);
        }}
      />
    </article>
  );
}
function AuditTable({ items }: { items: AuditItem[] }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Action</th>
            <th>Section</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item._id}>
              <td>{item.action}</td>
              <td>{item.resource}</td>
              <td>{new Date(item.createdAt).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!items.length && <p>No administrative activity yet.</p>}
    </div>
  );
}
export function AuditPage() {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['audit', page],
    queryFn: () => api<PageResult<AuditItem>>('/admin/audit?page=' + page),
  });
  return (
    <>
      <PageHeading title="Audit log" />
      <QueryState pending={query.isPending} error={query.error}>
        {query.data && <AuditTable items={query.data.items} />}
        <div className="pagination">
          <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span>Page {page}</span>
          <Button
            disabled={!query.data || page * query.data.limit >= query.data.total}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      </QueryState>
    </>
  );
}
type CountItem = { _id: string; day: string; path: string; type: string; count: number };
export function AnalyticsPage() {
  const query = useQuery({
    queryKey: ['analytics'],
    queryFn: () => api<CountItem[]>('/admin/analytics'),
  });
  return (
    <>
      <PageHeading
        title="Aggregate analytics"
        description="Page counts and resume downloads. Page counting is optional and respects Do Not Track."
      />
      <QueryState pending={query.isPending} error={query.error}>
        {query.data?.length ? (
          <>
            <div className="chart glass">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={query.data.slice(0, 30)}>
                  <XAxis dataKey="day" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#818cf8" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Path</th>
                    <th>Event</th>
                    <th>Count</th>
                  </tr>
                </thead>
                <tbody>
                  {query.data.map((item) => (
                    <tr key={item._id}>
                      <td>{item.day}</td>
                      <td>{item.path}</td>
                      <td>{item.type}</td>
                      <td>{item.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="empty">No events have been recorded.</p>
        )}
      </QueryState>
    </>
  );
}
export function SecurityPage() {
  return (
    <>
      <PageHeading title="Account security" />
      <PasswordChange />
    </>
  );
}

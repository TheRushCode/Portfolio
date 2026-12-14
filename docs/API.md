# REST API

The base path is /api/v1. GET /api-docs/openapi.json exposes the machine-readable OpenAPI document. Public responses exclude unpublished records. Administrative responses use Cache-Control no-store.

## Secure requests

GET /csrf returns a token and sets a matching cookie. Include x-csrf-token and the exact allowed browser Origin on every write. Credentials must be included. Login sets access and refresh HTTP-only cookies. Refresh rotates both. Frontend code automatically retries a protected request once after a coordinated refresh.

## Authentication

| Method | Route                 | Input                     |
| ------ | --------------------- | ------------------------- |
| POST   | /auth/login           | email, password           |
| GET    | /auth/me              | Active access session     |
| POST   | /auth/refresh         | Refresh cookie            |
| POST   | /auth/logout          | Refresh cookie            |
| POST   | /auth/forgot-password | email                     |
| POST   | /auth/reset-password  | token, password           |
| POST   | /auth/change-password | currentPassword, password |

Reset delivery uses Brevo. When email is unavailable the API returns an explicit unavailable response. Invalid credentials return generic errors. There is no registration endpoint.

## Public content

GET /content/:kind returns items, total, page and limit. Supported kinds are profile, projects, skills, education, experience, services, certifications, blogs, resumes and settings.

Query parameters include search, category, technologies, status, tags, sort, page and limit. Sorting accepts newest or title, with featured/order as the default. Limit is bounded at 100. GET /content/:kind/:slug reads a published record. GET /facets/:kind returns category, technology and tag choices derived from published content.

GET /github returns cached public GitHub profile/repository data and a stale flag. GET /media/:id permits delivery only while published content references the asset. GET /resume/:slug/download counts an aggregate download and redirects to the authenticated provider's signed URL. GET /sitemap.xml lists static public routes and published project/article routes.

POST /contact validates shared inquirySchema. Include a UUID idempotency-key header. Required fields are name, email, inquiryType, subject, message and privacy=true. Optional fields include company, budget and timeline. The website honeypot must remain empty. Success confirms saved inquiry data. Notification status is available to the administrator.

POST /analytics accepts a path. It records aggregate events only when enabled and Do Not Track permits it. Admin paths are excluded.

## CMS

All /admin routes require an active administrator session.

| Method             | Route                              | Behavior                                   |
| ------------------ | ---------------------------------- | ------------------------------------------ |
| GET / POST         | /admin/content/:kind               | List or create                             |
| GET / PUT / DELETE | /admin/content/:kind/:id           | Read, fully replace or delete              |
| POST               | /admin/content/:kind/:id/duplicate | Copy as a draft                            |
| GET                | /admin/dashboard                   | Actual database counts and recent activity |
| GET                | /admin/messages                    | Search, status, sort and pagination        |
| PATCH              | /admin/messages/:id                | status, notes, optional confirmReplied     |
| POST               | /admin/messages/:id/retry          | Retry pending/failed email delivery        |
| DELETE             | /admin/messages/:id                | Delete an inquiry                          |
| GET                | /admin/messages/export             | Export matching inquiries as safe CSV      |
| GET / POST         | /admin/media                       | List or upload multipart file and alt text |
| PATCH / DELETE     | /admin/media/:id                   | Edit metadata or remove an unused file     |
| GET                | /admin/media/:id/preview           | Authorized signed preview                  |
| GET                | /admin/analytics                   | Aggregate counters                         |
| GET                | /admin/audit                       | Paginated administrative events            |

PUT and DELETE content operations require an if-match header containing the record version. A conflict returns 409. Profile and settings are singletons. Only one resume can be published.

Errors use an error string and optional field issue list. Statuses include 400 for invalid input, 401 for missing/invalid sessions, 403 for CSRF/origin failures, 404 for unavailable records, 409 for conflicts, 429 for rate limits and 503 for unavailable services.

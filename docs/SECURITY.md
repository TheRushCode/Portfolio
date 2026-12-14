# Security implementation

## Authentication

The first administrator is provisioned through a local/server command. No public registration exists. Passwords use Argon2id with 19 MiB memory, two iterations and one lane. Password input requires 12–128 characters with lowercase, uppercase and a number.

Access JWTs default to 15 minutes and refresh JWTs to seven days. Both use independent secrets, explicit algorithms, issuer and audience. Browser tokens are HTTP-only, SameSite Lax cookies, Secure in production, scoped to /api. Refresh records store hashes. Every protected request verifies the JWT, active session, account status and administrator role.

Refresh consumption and replacement occur transactionally. Reusing a consumed token revokes its family. Password reset tokens are cryptographically random, hashed at rest, expire after 30 minutes and are consumed transactionally. Reset and password change revoke existing sessions.

## Request boundaries

Writes require the configured Origin plus a matching CSRF cookie/header. CORS permits the selected frontend origin. Helmet sets API response headers. Vercel adds frontend CSP and browser security headers. Public and authenticated routes enforce independent authorization. Responses to private routes disable caching.

Login/recovery, inquiries, delivery retries and general traffic have bounded rates. Rate counters are in process memory and fit the supplied single API instance. Multiple API instances require a shared rate-limit store. The gateway authenticates its visitor-IP forwarding with GATEWAY_SECRET. Direct Render requests use the hosting proxy's normal IP handling.

Strict shared schemas reject unknown fields and unsafe URLs. IDs, slugs, input lengths, pagination and body sizes are bounded. Regex search input is escaped. CSV output protects spreadsheet formula prefixes. React Markdown renders without raw HTML execution.

## Content and media

Publication status is separate from project development status. Public APIs constrain publication status. Media delivery checks current published references. Cloudinary assets use authenticated storage and short-lived signed downloads. Draft previews require administrator authorization.

Uploads are limited to 4 MB and accepted PNG/JPEG/WebP/PDF signatures with matching MIME types. SVG and executable files are rejected. The provider validates actual image decoding. PDF uploads require the PDF header and EOF marker. Files should still come from trusted administrative sources.

Content replacement and reference checks share a database transaction. Deletion marks media unavailable before checking references. Referenced files cannot be deleted. Content versions prevent stale overwrites. Only one resume can be published.

## Privacy and secrets

Integration keys remain in backend/server-only variables. Logs contain generated request IDs, method, path and response status. Passwords, request bodies, reset tokens and provider response bodies are excluded. Audit records store actor/action/resource identifiers.

Aggregate page counting is disabled by default and respects Do Not Track. Resume downloads are aggregate counters. Inquiry deletion and exports are authorized. Administrators manage retention and should apply their chosen retention policy consistently.

## Deployment verification

Real HTTPS cookie behavior, domain configuration, provider email delivery, Cloudinary delivery and Atlas networking require a configured deployment. Review these before treating the application as production verified. Rotate secrets when exposure is suspected. Keep Node 24 and dependencies on supported security releases.

References used during implementation include [Cloudinary authenticated assets](https://cloudinary.com/documentation/upload_parameters), [Brevo transactional email](https://developers.brevo.com/reference/send-transac-email) and [Vercel request headers](https://vercel.com/docs/headers/request-headers).

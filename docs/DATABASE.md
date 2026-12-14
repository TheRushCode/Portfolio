# Database setup

Use separate databases for development, tests and production. Automated tests start temporary MongoDB replica sets and ignore production connection variables.

## Atlas

Create a cluster in a region appropriate for the API. Create a database user with readWrite access restricted to the application database. Store its connection string in backend/.env locally or the Render secret environment. Percent-encode credentials in connection strings.

Allow the API host's outbound IP addresses in the Atlas access list. Private networking or fixed egress addresses provide tighter controls when available. An unrestricted 0.0.0.0/0 rule permits connections from every IPv4 address and broadens credential exposure risk. Prefer explicit egress ranges. Use a short-lived development rule when necessary.

A replica set is required for refresh rotation, password recovery and content/media consistency transactions. Atlas provides this capability. For a local MongoDB, initialize a single-member replica set and use its connection string.

## Collections and indexes

Content records have kind, data, version, publishedAt and timestamps. Shared Zod schemas validate every content write. Indexes constrain slugs, singleton settings/profile and the active published resume. Public queries always constrain publication status.

User email and administrator role are unique. Refresh sessions store token hashes, family IDs and expiration. Reset tokens store hashes, expiry and consumption time. TTL indexes remove expired records. Authorization checks expiry immediately and does not depend on TTL cleanup timing.

Inquiries have sparse unique idempotency/fingerprint indexes so earlier inquiries without those fields can coexist. Media metadata records hold provider IDs and reference locks. Analytics has a unique day/path/event index. Audit records contain actor ID, action and resource IDs without secret content.

The server initializes indexes on startup. Review MongoDB index errors during a migration and resolve existing conflicting records before deployment. Never silently drop indexes.

## Initial data

npm run seed inserts verified content without changing existing records. DairySync and the travel project have source-backed case studies. Unverified project briefs stay private. No blog articles, jobs, institution names or certificates are invented.

npm run seed:admin provisions the first administrator from ADMIN_EMAIL and temporary ADMIN_INITIAL_PASSWORD. Existing passwords are preserved.

## Backups

Enable appropriate Atlas backup retention and encrypted snapshots for the hosting tier. Keep restoration access separate from everyday application credentials. Test restore procedures into a separate database before relying on them. Exporting inquiry CSV supports workflow review and does not replace database backups. Cloudinary originals require their own retention and recovery policy.

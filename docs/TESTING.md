# Verification results

Local checks were run on 14 December 2026 using Node 24 on Windows. Tests use isolated MongoDB replica sets and synthetic accounts. External email/media providers are mocked where exercised. The browser fixture deliberately returns an unavailable GitHub response so external API availability cannot affect the workflows.

## Commands

| Check                                              | Result                                                           |
| -------------------------------------------------- | ---------------------------------------------------------------- |
| npm ci in an isolated source copy                  | Passed, 604 packages installed                                   |
| npm audit during clean installation                | Zero reported vulnerabilities across 614 audited packages        |
| npm run lint                                       | Passed                                                           |
| npm run typecheck                                  | Passed for shared, backend, frontend, tooling, tests and gateway |
| npm test                                           | Passed, 32 tests across four files                               |
| Shared/backend helper and frontend component tests | 13 passed                                                        |
| API and gateway integration tests                  | 19 passed                                                        |
| npm run test:e2e with PLAYWRIGHT_CHANNEL=msedge    | Passed, three compound scenarios                                 |
| Production workspace builds and public snapshots   | Passed                                                           |
| Build after isolated clean installation            | Passed                                                           |

The three browser scenarios cover navigation, persistent themes, project filtering, case study access, empty resume state, invalid and valid inquiry submissions, login, draft creation, public draft exclusion, publishing, inquiry review/status update, logout, protected-route rejection and mobile navigation.

Responsive checks cover 320, 375, 390, 768, 1024, 1440 and 1920 px. No horizontal overflow was observed in those homepage checks. Axe scans found zero violations for the selected WCAG A/AA tags on home, projects, contact and admin login. Browser Escape/focus restoration was verified for mobile navigation.

Integration tests cover strict validation, unknown/unsafe inputs, authentication cookies, unauthorized access, CSRF/origin checks, refresh rotation/reuse revocation, password reset expiration/single use, draft exclusion, resource CRUD/publication, stale versions, invalid IDs, inquiry deduplication, email provider failure retention, rate limiting, CSV export, private media, published PDF delivery, media-reference deletion protection, GitHub caching/stale responses, safe database errors and gateway cookie/header forwarding.

## Conditions and remaining live checks

The browser suite uses an installed headless Microsoft Edge channel with Playwright. The requested Chromium distribution download did not finish, so the supported Edge channel was used. CI is configured to install Chromium.

Database tests use a temporary local MongoDB 8.3.16 replica set. Atlas networking, production HTTPS cookies, Brevo sender delivery, Cloudinary account-specific file delivery and public hosting have not been verified.

Build output includes third-party use-client directive warnings and an initial bundle size warning. The browser workflows completed without application exceptions. Initial JavaScript was 214.94 KB gzipped, with Markdown and admin modules loaded separately. Lighthouse and production Core Web Vitals were not measured.

See PERFORMANCE_RESULTS.json for the actual local timing sample. It is an unthrottled development-server sample and cannot establish production performance targets.

## Live setup follow-up

Subsequent local provider checks passed for MongoDB, administrator authentication, GitHub and Cloudinary image/PDF delivery. Brevo accepted the approved setup email. The email retry-identifier regression increases the automated suite to 33 tests across five files. See LOCAL_SETUP_VERIFICATION.md. Public production deployment remains unverified.

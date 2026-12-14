# Local setup verification

Verified on 14 December 2026 against the locally configured services. Credential values, account emails and provider asset identifiers are intentionally omitted.

- MongoDB connection and read-only ping passed. Initial portfolio content was seeded without overwriting existing records.
- Administrator provisioning passed. Login, protected dashboard access, refresh rotation, logout and subsequent unauthorized-access rejection passed against the configured database.
- The temporary administrator password was removed from backend/.env after successful verification.
- GitHub token authentication returned HTTP 200.
- Cloudinary authentication, authenticated image upload and signed image delivery passed. The temporary image was removed.
- Authenticated PDF upload and signed PDF delivery returned HTTP 200. Raw PDF uploads now retain the .pdf extension so delivery uses application/pdf. Temporary PDF assets were removed.
- Brevo transactional reporting returned HTTP 200. Account and sender-list endpoints returned permission restrictions for this key.
- One setup email was accepted by Brevo after explicit user approval. Earlier requests were rejected because the test retry identifier exceeded the provider length limit. The email service now hashes supplied identifiers into stable 32-character values, covered by a regression test.
- Inbox receipt requires recipient confirmation. Provider acceptance alone does not establish inbox delivery.

The configuration was initially entered into backend/.env.example. Those values were moved into the ignored backend/.env, and the example was restored to credential-free defaults. No values were printed during checks.

Production hosting, final-domain HTTPS cookies, public deployment, a real resume PDF, missing genuine project screenshots and confirmation of unpublished content remain separate setup steps. The live provider checks used private temporary assets without publishing portfolio content.

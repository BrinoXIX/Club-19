# Stage 1 security acceptance criteria

- Disable public signup in Supabase Auth before exposing the application.
- Owner-only invitation issuance; store token digests, expiry and usage limits.
- Redeem invitations atomically and bind them to verified email identities.
- Check active membership on every protected server operation and RLS policy.
- Never authorize using user-editable metadata.
- Keep privileged keys server-only; never commit real environment files.
- Test anonymous access, expired and revoked invitations, concurrent redemption, cross-user access and suspended membership before release.

These are acceptance criteria, not implemented controls.

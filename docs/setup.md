# Local setup (not production-ready)

Install Node.js 22, run npm install, copy .env.example to .env.local and fill in the Supabase URL, publishable key and server-only secret from the project dashboard. Set APP_URL to the actual trusted application origin. Run npm run typecheck and npm run build before npm run dev.

Disable new public signups and anonymous sign-ins in Supabase Auth settings. Configure Site URL and exact redirect URLs. Create the owner in Auth dashboard and insert a matching active owner profile using the SQL editor. Never commit credentials.

The owner invitation issuance page is /invite. Invitation acceptance, password setup, atomic redemption and revocation UI are not implemented yet; do not send real invitations or deploy until those flows and tests are complete.

Dependency versions are pinned but installation and lockfile generation have not been verified.

# CLUB 19

Next.js App Router, React, strict TypeScript, Tailwind CSS and a customized shadcn/ui button. Use Node 24 and npm. Run commands from the folder containing package.json.

## 1. Explore locally

Run `npm ci` then `npm run dev`. Open http://localhost:3000. Without Supabase variables this is a browser-only workspace with starter content, local persistence and public news feeds. It has no access to member data. Do not enter sensitive information. Use a secure origin for microphone and clipboard features.

## 2. Enable membership

The Club 19 Supabase project in .env.example already has all migrations. On a fresh Supabase project run schema.sql, profiles-gallery.sql and open-push.sql in order once with the SQL editor and change the two public settings. Keep the private bucket and RLS enabled. Never put an elevated Supabase key in the client.

Copy .env.example to .env.local before building. Set Supabase Auth Site URL and allowed redirects to the app origins. Enable email/password signup and email confirmation. Set a strong password policy and configure production SMTP and rate limits.

To bootstrap the first admin, use Supabase Authentication to create the owner's account with a confirmed email under your control. Run this in the SQL editor after replacing the address and display name. Confirm exactly one row returns.

```sql
insert into public.club_people(id,name,admin,gallery_owner)
select id,'Brino',true,true from auth.users
where lower(email)=lower('replace@example.invalid') and email_confirmed_at is not null
returning id,name;
```

Anyone with the workspace URL may register, confirm their email and choose a display name. All members can read community channels. Direct messages and personal items remain restricted.

## 3. Connect services

- Newsroom polls every five minutes while open. The server caches RSS and Atom feeds for four minutes. Trending ranks stories by distinct publisher coverage and recency within 24 hours. Breaking requires a publisher label and a timestamp within three hours. Source availability varies. Check publisher terms. The local publisher icons are site favicons.
- Set LIVEKIT_URL to a wss endpoint and LIVEKIT_API_KEY and LIVEKIT_API_SECRET to its credentials. Keep all three server-side. Join voice from the same conversation or server channel on two devices. A chat post signals the call. Members join explicitly. Suspending an account prevents new tokens. Disconnect existing rooms through LiveKit for immediate removal.
- All communities are club-wide. Admins create channels grouped by community name. Private conversations have fixed recipients. Only friends can initiate new chats with members who enable that setting. Uploads have a 15 MiB cap. Signed downloads expire after 60 seconds. Deleting channels does not purge stored files.
- This implementation targets small groups. The client applies individual Realtime changes and reconciles visible sessions roughly every four minutes, with more frequent retries while disconnected. It shows the latest 1,000 visible messages in aggregate. Other tables use the project's default row cap. Notifications are in-app with per-browser read state. Folders group notes by name.

## 4. Verify and deploy

Run `npm run build` and `npm start`. With no .env.local, run `npm test` in a second terminal. Set CHROMIUM to the installed browser executable if it differs from /usr/bin/chromium. The included GitHub Actions workflow builds and smoke tests this mode. With Supabase configured and a fresh build run `TEST_ORIGIN=http://localhost:3000 node gate-test.mjs`. access-test.sql is a rollback-only database test for a clean staging project.

Push this folder to a private GitHub repository and import it in Vercel using the Next.js preset. Set environment variables before building, including for preview deployments. The build refuses Vercel deployments without both public Supabase settings. Keep staging and production data separate. Rebuild after changing public variables.

Before launch, test a full confirmation email, single-use and revoked links, admin suspension, two simultaneous sessions, DMs, group chat, allowed and denied file downloads, microphone permissions, mute and disconnect, and live publisher feeds. Review Supabase security advisors and set backups and storage retention.

## Assets

Photography from images.unsplash.com under the Unsplash License. Photo IDs in file order are 1446776811953-b23d57bd21aa, 1470770841072-f978cf4d019e, 1473448912268-2022ce9509d8, 1485827404703-89b55fcc595e, 1500530855697-b586d89ba3ee, 1500648767791-00dcc994a43e, 1501785888041-af3ef285b470 and 1542751371-adc38448a05e. The local portrait represents sample content. Inter is distributed through Fontsource. See SHADCN-LICENSE for the adapted button.
Sports cover photo from Unsplash, image 1461896836934-ffe607ba8211.

## Mobile

On iPhone use Safari → Share → Add to Home Screen. On Android use Chrome → Add to Home screen or Install app. The standalone app uses the same online membership checks. No offline workspace data is stored by a service worker. Run node mobile-test.mjs against the local browser-only build and node change-test.mjs for realtime update tests.

## Profiles and private media

Open Settings to edit your profile and crop a member-visible avatar. Only the designated gallery owner can use the private gallery. Supabase RLS restricts access even for other workspace admins. Originals retain metadata and have a 25 MB limit each. Storage is not end-to-end encrypted.

Ban suspends workspace access until lifted. An existing LiveKit connection may persist until disconnected. Remove allows rejoining via the site and retains the authentication account, posts and stored files.

Run privacy-test.sql in staging after assigning the gallery owner. Run gallery-test.mjs against an isolated test build on port 3195 configured with NEXT_PUBLIC_SUPABASE_URL=https://fixture.invalid and NEXT_PUBLIC_SUPABASE_KEY=example.

## Publishing updates

Prepend a release to public/updates.json with a higher integer id, ISO date, kind, title and body before deploying. This feed is public. Visible workspaces check every five minutes and when the tab becomes visible. Read and dismissal state are stored per member in this browser.

## Task notifications

Generate one key pair using web-push generate-vapid-keys. Store VAPID_publicKey and VAPID_privateKey in the deployment environment. Keep the private key secret. For other deployments change the URL in open-push.sql and the VAPID contact URL in app/api/reminders/route.ts. Use HTTPS. Supabase Cron checks every quarter hour for due and overdue tasks during the chosen local hour. An acknowledged push suppresses further reminders that day. Reminders use the time zone recorded when enabled or saved. Signing out unsubscribes the device. Run reminders-test.sql in staging to exercise scheduling in a rolled-back transaction.

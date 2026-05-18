# OAuth setup

PlanA supports signing in with GitHub or Google. Both flows are off by default — the API runs without them, but the "Continue with GitHub" / "Continue with Google" buttons on the login page will redirect to a provider error page until you register OAuth apps and set the credentials.

> Quick local bypass: when `ENV=development`, the login page also shows a **Dev Login** button that mints a JWT for `test@plana.dev` without OAuth. Fine for poking around; not a substitute for setting up real OAuth before sharing the app.

## What you need to know first

Both providers want a single **redirect URI** — the URL the user's browser comes back to after they approve the app on github.com / accounts.google.com. The API exposes that URI under `/api/auth/<provider>/callback`. In development, requests flow through the Vite dev server's `/api` proxy, so the URL the provider needs to call is the **frontend** origin, not the API origin:

| Environment | Redirect URI to register |
|---|---|
| Local dev | `http://localhost:5173/api/auth/github/callback` (GitHub)<br>`http://localhost:5173/api/auth/google/callback` (Google) |
| Production | `https://<your-frontend-domain>/api/auth/github/callback`<br>`https://<your-frontend-domain>/api/auth/google/callback` |

Match the protocol and host exactly — providers reject the callback if a single character differs.

## GitHub

PlanA uses a **GitHub OAuth App** (not a GitHub App — those are a different thing meant for repo integrations).

1. Open https://github.com/settings/developers (or, for an organization-owned app, `https://github.com/organizations/<org>/settings/applications`).
2. Click **OAuth Apps → New OAuth App**.
3. Fill in:
   - **Application name** — anything. `PlanA (local)` or `PlanA` works.
   - **Homepage URL** — `http://localhost:5173` for dev, or your production frontend URL.
   - **Authorization callback URL** — from the table above.
4. Click **Register application**.
5. On the resulting page, copy the **Client ID**.
6. Click **Generate a new client secret** and copy that value too — GitHub only shows it once.
7. Add both to `apps/api/.env`:
   ```env
   GITHUB_CLIENT_ID=Ov23li...
   GITHUB_CLIENT_SECRET=...
   ```

**Scopes requested:** `read:user`, `user:email`. PlanA only reads the user profile and primary email for sign-in — it never writes to GitHub. (VCS integration with repos uses a separate flow; see below.)

## Google

1. Open https://console.cloud.google.com and select or create a project.
2. **APIs & Services → OAuth consent screen.** Configure the consent screen if you haven't already:
   - User type: **External** for personal Google accounts, **Internal** if you're running this on a Google Workspace domain and want to restrict to that domain.
   - App name, support email, developer contact — required, anything reasonable.
   - Scopes: you don't need to add any non-default scopes; PlanA only uses `openid`, `email`, `profile`.
   - Test users: while the app is in "Testing" mode, only listed test users can sign in. Add yourself, or publish the app.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID.**
4. **Application type: Web application.**
5. **Authorized redirect URIs** — add the URI from the table above.
6. Click **Create**. Copy the **Client ID** and **Client secret**.
7. Add to `apps/api/.env`:
   ```env
   GOOGLE_CLIENT_ID=...apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=...
   ```

**Scopes requested:** `openid`, `email`, `profile`. Read-only profile lookup for sign-in.

## After updating `.env`

The Go API reads `.env` once at startup. Restart whatever process is running it:

```bash
# from apps/api:
go run ./cmd/server
```

No web restart needed — the frontend just redirects the browser to the URL the API returns.

## Troubleshooting

**Clicking "Continue with GitHub" lands on a github.com 404.** Your `GITHUB_CLIENT_ID` is empty or wrong. Check `apps/api/.env` and restart the API.

**Clicking "Continue with Google" lands on `Error 401: invalid_client`.** Same root cause for Google — `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` is missing or doesn't match what's in the Cloud Console.

**Callback succeeds but the API returns `redirect_uri_mismatch`.** The URI registered with the provider doesn't exactly match what the API generates. Check the protocol (`http` vs `https`), the port, the trailing slash, and that you're registering the **frontend** origin in dev, not the API origin.

**Google says "Access blocked: PlanA has not completed the Google verification process."** Your OAuth consent screen is in Testing mode and you're not on the test-user list. Add your account under "Test users", or publish the app (Google requires verification for sensitive scopes, but `openid email profile` doesn't trigger that).

**GitHub OAuth works but the user has no email.** GitHub omits the email if the user set it to private. The API falls back to the `users.noreply.github.com` address — sign-in still works, but the recorded email is the noreply one.

## Not the same thing: VCS integration

If you want PlanA to actually link to GitHub issues/PRs (the project's VCS integration features), that's a **separate flow** using a different credential set per project, configured in-app from the project's VCS settings page. The OAuth App above is only for signing in to PlanA.

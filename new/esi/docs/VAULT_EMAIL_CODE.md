# Vault Home Screen sign-in

Vault uses the existing GoTrue accounts and sessions. The Vault sign-in and signup screens send a numeric email code and verify it inside the same browser or installed app. Safari and an installed Home Screen app must not depend on sharing subsequent login state.

The server generates a GoTrue email code and delivers a code-only email with the existing Resend integration. Code verification uses the public GoTrue verify endpoint; GoTrue controls expiry and single use. No session tokens or action links are returned to the client. Successful verification sets HttpOnly session cookies on the response received by the installed app.

Returning-user requests require an existing matching account and profile before code generation. Signup requires acceptance of Terms and Privacy Policy and records both before issuing cookies. Delivery responses do not reveal whether an email is registered. Existing non-Vault authentication screens are unchanged.

## Configuration
Uses the existing public GoTrue URL and anon key, SUPABASE_SERVICE_ROLE_KEY, and Resend configuration. No database migrations, new identity provider, or GoTrue email-template change is required. Missing configuration returns a temporary-unavailable message.

## Release validation
- Run the auth unit tests and full repository CI.
- On staging, use /vault-login to exercise this flow with a controlled existing account and a new signup.
- On iPhone, open vault.tryesi.com from its Home Screen icon, request a code, read it in Mail, return to Vault and enter it.
- Verify the protected Vault page loads, then close and reopen the app and check session recovery.
- Check invalid/expired/reused codes fail without issuing cookies, resend works, and signup records consent.
- Production promotion follows RELEASE_STAGES.md. A successful build is not proof of actual iOS login or email delivery.

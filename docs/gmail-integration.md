# Gmail integration setup

The Gmail integration uses server-side OAuth 2.0 and requests only `https://www.googleapis.com/auth/gmail.readonly`. OAuth refresh tokens are encrypted with AES-256-GCM before they are stored. The encrypted tokens and extracted message metadata live in owner-only Supabase tables.

## Configure

1. Apply `supabase/migrations/0002_gmail_connections.sql` to the existing Supabase project.
2. Create separate OAuth client IDs for development and production in Google Cloud Console. Enable Gmail API and configure the OAuth consent screen.
3. Add the exact callback URI to each client: `http://localhost:4000/api/gmail/callback` locally and `https://<api-host>/api/gmail/callback` in production. The deployed project currently uses the Render website URL; use the API's actual public origin for the callback.
4. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, and `GMAIL_TOKEN_ENCRYPTION_KEY` in the API environment. The encryption key must be a stable private random value with at least 32 characters. Never put these values in Vite variables.
5. Set `CLIENT_ORIGIN` to the exact web origin. Restart the API after configuring variables.

## Google public app review

`gmail.readonly` is a restricted Gmail scope. A public application must complete Google's OAuth verification, publish an accurate privacy policy and homepage, explain the minimum data use, and satisfy Google's verification evidence requirements. Because the integration accesses restricted-scope Gmail data on a server, Google may require an independent security assessment under its current User Data Policy. Use a testing consent configuration and test users during development, separate OAuth clients and credentials from production, and do not publicly launch the Gmail feature until Google approves the consent screen and any applicable assessment. Review Google's current requirements in the [OAuth verification guide](https://support.google.com/cloud/answer/9110914) and [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy).

## Current behavior and limits

Connect and disconnect are per signed-in Supabase user. Sync scans up to 100 messages from the previous year when manually requested, uses message IDs and transaction fingerprints for deduplication, and stores transaction metadata without retaining message bodies. Disconnect attempts Google revocation and deletes that user's connection and Gmail records. Gmail-derived transactions are kept in their own table because the existing expense model cannot represent income, refunds, transfers, reference IDs, or source message IDs. No background scheduler is configured. Incremental sync currently avoids previously stored message IDs but repeats the bounded search; a Gmail history cursor and scheduled job can be added when deployment infrastructure is selected.

The initial extractor uses message snippets and headers with conservative financial keywords and amount patterns. It should be reviewed against representative bank and payment-provider formats before relying on automatic classification. Gmail records are not silently forced into the expense-only dashboard.

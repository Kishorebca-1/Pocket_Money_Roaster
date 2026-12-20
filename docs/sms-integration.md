# SMS integration

Apply `supabase/migrations/20261221000000_sms_integration.sql`. Signed-in users can register each phone in Dashboard → SMS transaction detection. Each device gets a separate bearer credential. The token is returned only at registration or regeneration time; store it in the forwarding app's secret/header settings. Disconnect revokes it immediately. Regeneration replaces it.

## Forwarder setup

The selected documented format is the open-source [SMS Forwarder by ronylicha](https://github.com/ronylicha/SMS-Forwarder), whose documented webhook sends JSON with `sender`, `content`, `receivedAt` and optional `sourceLabel` / `originalDestination`. Install from its linked release or F-Droid source, grant SMS receive access, and configure HTTP POST with `Content-Type: application/json` and `Authorization: Bearer <device-token>`. Set the JSON body to include `sender`, `content`, `receivedAt` using the app's template UI. Restrict forwarding rules to bank/payment sender IDs; do not enable notification forwarding or OTP forwarding. Paste the per-device webhook URL shown in the dashboard.

The endpoint also accepts the common `message` and ISO `timestamp` field aliases. Payload fields are validated and limited. A device credential, never a payload user ID, selects the account. Production requests require HTTPS. Repeated stored fingerprints return `duplicate: true`; recognized transaction records are kept in the SMS review table, while OTP/promotional/unrelated and unknown transaction types are not recorded. No raw message body is persisted. Financial transaction records remain separate from expenses until reviewed, so income/refunds/transfers cannot silently distort expense totals.

## Security and limits

Credentials are random, per device, revocable bearer secrets and are stored as SHA-256 hashes for authentication. Apply owner-only RLS policies in the migration. API rate limiting applies to webhook delivery. Device management and record reads require the user's Supabase session.

## Deduplication scope

SMS uses a per-user fingerprint from reference, sender, amount, message fingerprint and time. Gmail records have a separate table and currently do not share a transaction ledger or cross-source uniqueness constraint, so cross Gmail/SMS deduplication is not guaranteed. A shared normalized transaction table and reviewed migration are needed to guarantee that case.

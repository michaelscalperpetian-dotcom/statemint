# Security incident response plan

Use this when you think someone got into Mint Statements data, a secret leaked, or the site is being attacked.
The security page (mintstatements.com/security) promises that this plan exists. Keep it short and keep it current.

**Who decides:** the business owner (an adult with access to Cloudflare, Stripe and Google Cloud).
Write down what you find and when, as you go: times, what you saw, what you changed.

## 1. Contain it (first hour)

1. **Sign everyone out.** In Cloudflare → D1 → `statemint` → Console, run `DELETE FROM sessions;`.
2. **Change the keys.** Create new values and put them in Cloudflare Pages → Settings → Variables and Secrets
   (Production), then redeploy:
   - `GOOGLE_CLIENT_SECRET` (Google Cloud Console → Credentials → the OAuth client → reset secret)
   - `STRIPE_SECRET_KEY` (Stripe → Developers → API keys → roll the restricted key)
   - `STRIPE_WEBHOOK_SECRET` (Stripe → Webhooks → the endpoint → roll the signing secret)
   - `IP_SALT` (any new long random value)
3. **Stop the cause.** For example, revert the bad deploy (Cloudflare Pages → Deployments → roll back), or block
   an abusive address with a Cloudflare WAF rule.
4. Never paste secrets into chat, email or code.

## 2. Work out what happened (first day)

- Which data could have been seen or changed: accounts (email), saved CSVs (guest names, bookings, payouts),
  owner links, plan records.
- Which accounts were affected, and roughly when it started and stopped.
- Cloudflare → Analytics and Logs shows recent requests. Stripe → Developers → Logs shows API calls.
- If data was changed or deleted, D1 Time Travel can restore the database to an earlier point
  (Cloudflare → D1 → `statemint` → Time Travel). Check how far back your plan allows. Restoring undoes every
  change made after that point, so note what will be lost first.

## 3. Get advice and notify (as soon as the facts are clear)

- **Talk to a lawyer before sending notices.** Which laws apply depends on what data was involved and where the
  people live (for example California Civil Code §1798.82, other US states, and the GDPR if it applies, which
  can require notice to a regulator within 72 hours).
- **Tell affected users** by email: what happened, what data was involved, what you've done, what they should
  do, and how to contact you (support@mintstatements.com).
- If owners' or guests' data was involved, tell the hosts who uploaded it, so they can tell the people concerned.
- If payment systems might be involved, contact Stripe support.

## 4. Afterwards (within two weeks)

- Fix the root cause and add a test that would have caught it.
- Write a short summary in this folder: what happened, the timeline, what was affected, what changed.
- Review this plan and update it.

## Test the plan

Once a year, rehearse steps 1 and 2 on a local copy: practise signing everyone out, rotating one key and
restoring from Time Travel, so you know the steps work before you need them.

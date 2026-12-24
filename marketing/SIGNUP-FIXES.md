# Why a first-time visitor might leave without using Mint Statements

Reviewed 2026-12-24 at 390×844 (phone) and 1366×768 (desktop). Landing and sign-in were viewed on the live site, signed out. App screens were run on a local server with fake Google sign-in, using the sample data and the test CSV.

**Observed** = seen in the browser or read in the code. **Guess** = why it might lose a visitor. There is no visitor data behind the ranking; it is judgment. Effort: S = under half a day, M = 1 to 2 days, L = more.

## 1. Google sign-in comes before anything can be tried (M to L)

- **Observed:** "Make my first statement", "Make a statement" and "Start free" all go to `/app`, which redirects to a page whose only option is "Continue with Google". "Try with sample data" is behind that wall. The sign-in page does not mention sample data or price. The landing page has a demo (commission slider and cleaning switch), but no upload.
- **Where:** `functions/_middleware.js:5` and `:22-25`; `public/js/account.js:54`; `public/login.html:15-17`; `public/index.html:36`, `:39`, `:98`.
- **Guess:** this is the largest drop-off. A stranger is asked for an account before seeing their own numbers, or even the app.
- **Fix:** let signed-out visitors open `/app` with the sample data, and ideally their own CSV, kept in the browser only. Ask for sign-in at Save or Get owner link. This touches the middleware, `ensureSession`, and the privacy and FAQ wording.
- **Cheap first step (S):** on the sign-in page say "Free for 1 property, no card. You can try sample data first thing after signing in."

## 2. On a phone, tapping "Try with sample data" seems to do almost nothing (S)

- **Observed:** after the tap the page stays at the top. The drop box text changes and form fields appear. The statement starts about 3,170 px down, nearly four screens, below the whole settings form. A small "View statement ↓" pill is the only pointer. Upload uses the same layout.
- **Where:** `public/app.html:709` (sample), `:187` (`loadCSV` shows the results), `:120` (pill); `public/css/app.css:146-149` (one column under 1000 px).
- **Guess:** people do not realize the statement is ready.
- **Fix:** on narrow screens, scroll to `#out` after a sample or a successful upload, or put the statement above the settings.

## 3. The one free property is picked for you (S to M)

- **Observed:** uploading the two-listing test file on a new Free account selected "Ocean Studio" (first alphabetically), recorded it as the plan's property and locked "Sunny Bungalow". Nothing asked first. The code allows one free swap, then one every 30 days.
- **Where:** `public/app.html:441-447` (`allowedSet` fills empty slots), `:452-456` (swap limit).
- **Guess:** a co-host with several homes may find the free slot on the wrong one, see a lock and a paywall, and conclude the free plan is a trick.
- **Fix:** when a file has more listings than the plan allows, ask "Which property do you want free?" before saving the choice. The FAQ already says you choose (`public/index.html:116`).

## 4. Sharing sends you hunting for the owner's email (S to M)

- **Observed:** "Get owner link" sits above the statement, but the required email field is in step 4 of the form. Pressing the button without it jumps to the field (on a phone, from the statement to the middle of the form) with a clear error. You then have to get back and press the button again.
- **Observed:** a link made from sample data is a real link with a ready-to-send email, and neither the statement nor the message says it is sample data.
- **Where:** `public/app.html:733` (jump), `:73` (field), `:99` (button), `:741-747` (link and email).
- **Fix:** ask for the email in the share box next to the button and create the link from there. Label sample statements "Sample data" and disable sharing for them, or mark the shared copy.

## 5. "Free" is not said where the visitor decides (S)

- **Observed:** the first screen (headline, text, buttons, three trust lines) never says free. Pricing starts about 6,360 px down on a phone. Under 720 px the nav hides "Pricing", "FAQ" and also "Sign in".
- **Where:** `public/index.html:34-39`; `public/css/app.css:35`.
- **Guess:** visitors assume it is paid, especially when the next step is an account.
- **Fix:** add "Free for 1 property. No card needed." under the hero buttons, and keep "Sign in" visible on phones.

## 6. Phone layout hides the comparison and covers property names (S)

- **Observed:** on a phone the comparison table is 760 px wide in a 358 px box. The first view shows only the row labels and "Spreadsheet"; the "Mint Statements" column is entirely off screen.
- **Observed:** the green circle on the statement header covers the end of property names ("Lakeview Cabin", "Downtown Loft", "Ocean Studio"), including in the landing demo.
- **Where:** `public/index.html:77-88`; `public/css/app.css:429` (`min-width: 760px`); `public/css/app.css:104` (`.st-coin`), `public/js/view.js:38`.
- **Fix:** on phones, stack the table or put the Mint Statements column first. Shrink the circle or give the title room.

## 7. One "Owner's name" is used for every property (S)

- **Observed (code, not clicked through):** the owner's email is saved per property, but the owner's name is saved once for the whole account, so it stays the same when you switch property.
- **Where:** `public/app.html:410` (saved in `brand`), `:412` (email saved per property), `:743` (name used in the email greeting).
- **Guess:** a co-host with several owners could send one owner a statement addressed to another, and stop trusting the tool. This matters only with more than one property.
- **Fix:** save the owner's name with the property's settings, next to the email.

## 8. The owner also has to sign in with Google (M)

- **Observed:** opening an owner link signed out shows "Sign in to view this statement" and a Google button, with no other way in.
- **Where:** `public/statement.html:34`; the promise is at `public/index.html:39` and `:86`.
- **Guess:** a co-host whose owners do not use Google, or dislike signing in, may not adopt it. PDF export exists but the share box does not suggest it.
- **Fix:** first (S), add "Owner doesn't use Google? Send the PDF instead" to the share box. Later (M), consider a one-time email code, which needs an email-sending service.

## Not verified

- **Real Airbnb exports.** `marketing/MARKETING-PLAN.md` says the app has only been tested on files built to look like Airbnb's export. If a real file fails or gives a wrong total, that would outrank everything above. Test with real files before acting on the lower items.
- **Real Google sign-in** was not exercised, and nothing was submitted on the live site. Real phones and Safari were not tested.
- **Drop-off cannot be measured from what I saw.** The privacy page says there is no analytics (`public/privacy.html:33`). The live pages also tried to load Cloudflare's analytics beacon, and the site's security policy blocked it (`public/_headers:8`). Check whether that beacon is meant to be switched on in Cloudflare, since it conflicts with that statement.

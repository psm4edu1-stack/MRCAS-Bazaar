# MRCAS Bazaar interactive demonstration

Any temporary anonymous Vercel preview deployment should be treated as ephemeral and unclaimed. Do not share `publish/.vercel/anonymous.json`, private CLI logs, or any claim link. Use a college-authorized account and check the plan before claiming or deploying.

## Files

- package.json and package-lock.json isolate React Router DOM 7.18.8. The production npm audit returned zero. The original project remains unchanged, including its dependencies. No Zod or Supabase client is required here.
- export.mjs reads only the public catalogue via the existing server configuration at build time. catalogue.json and public/photos hold approved public fields and the 14 original full and small WebP pairs. No customer queries or writes.
- prepare.py copies the approved UI and assets from client. It adapts the copied HomePage, ServicesPage, Creation, AuthPage, CartCheckoutPage and navigation observer. Only edit the generator for generated files. src/App.jsx, src/context/StoreContext.jsx and src/config/constants.js provide demo routes, browser-only state and isolated settings. vite.config.js disables env-file loading.
- verify.mjs checks flows in a fresh Edge context. It blocks the Google Fonts CSS during automation to avoid external font delays. verify-live.mjs compares deployed file hashes. pack.py enforces the static file list and creates publish/.vercel/output with deep link rewrites and restrictive security headers. .gitignore excludes deployment state, credentials and generated outputs.
- Only the static Build Output folder was submitted. Do not upload the development repository or share the parent publish folder.

## WhatsApp enquiries

Set VITE_WHATSAPP_NUMBER in the build process environment only after the college approves a recipient. Use international digits including country code. Without a number, visitors can review drafts locally and call the general college contact. The site does not save booking details. A WhatsApp link opens a draft for the visitor to send and cannot confirm delivery or reserve a slot.

## Usage

Run from PowerShell with the existing Node, Python and test tooling installed.

~~~powershell
Set-Location '<REPO_ROOT>'
# Only when refreshing approved catalogue data
node interactive-demo/export.mjs --marketplace
if ($LASTEXITCODE) { throw 'Review the catalogue export' }
Set-Location interactive-demo
npm.cmd ci
npm.cmd audit --omit=dev
python prepare.py
npm.cmd run build
if ($LASTEXITCODE) { throw 'Build failed' }
python pack.py
if ($LASTEXITCODE) { throw 'Artifact rejected' }
$env:PLAYWRIGHT_CORE="$env:TEMP\mrcas-ui-check\node_modules\playwright-core"
node verify.mjs
if ($LASTEXITCODE) { throw 'Check browser regression' }
# Only for an authorized update while the unclaimed temporary deployment is active
Set-Location publish
npx.cmd --yes vercel@latest deploy --temporary --prebuilt
~~~

Never publish from the application root. For an expired temporary project, create a fresh empty publishing directory containing only .vercel/output before requesting another temporary link. Do not overwrite previous private project metadata. For a claimed project, verify account, destination, plan and costs separately before deploying. See [Vercel CLI](https://vercel.com/docs/cli/deploy).

## Reset and removal

Clear site data for this origin to reset the browser cart and wishlist. Closing a tab does not clear browser storage. Leave the unclaimed site to expire automatically. For early removal claim it under an approved account, then delete only the dedicated temporary demo project from its Vercel project settings. Never delete the original campus application or database.

## Resume migration

No changes to persistence or migration were made. Return to the application root and resume the native PostgreSQL access checkpoint in docs/rollback-guide.md and docs/migration-plan.md once instructed. Do not import browser demonstration data into the application.

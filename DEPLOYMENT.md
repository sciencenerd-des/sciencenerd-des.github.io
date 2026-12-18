# Portfolio deployment

## Environments

| Environment | URL and purpose |
| --- | --- |
| Current public site | [GitHub Pages](https://sciencenerd-des.github.io/), served from `main`. Keep it available during migration. |
| Cloudflare production | Use the **actual** `pages.dev` deployment URL from the Cloudflare project. Not recorded here until verified. |
| Cloudflare preview | Use the commit or branch preview URL reported by Cloudflare for a same-repository PR; previews should never become canonical. |
| Optional developer domain | `biswajit.is-a.dev` is already assigned. Check the registry for an available alternative at submission time. Do not publish a canonical URL before HTTPS works. |

The source is [sciencenerd-des/sciencenerd-des.github.io](https://github.com/sciencenerd-des/sciencenerd-des.github.io).
The portfolio is static HTML, CSS, JavaScript, images and public-source JSON. It has no server, database, runtime packages, paid integrations, or runtime secrets. The Python packaging step stages an explicit asset list; it does not transform the frontend. Keep private material out of **both** the public repository and the deployment package. Treat any new image or data extract as public before committing it.

## Setup for Git-integrated Cloudflare Pages Free

Use [Workers & Pages](https://dash.cloudflare.com/) → **Create application** → **Continue to Pages** → **Import an existing Git repository**. Cloudflare recommends Workers for new Git-connected projects, but still documents [native Git integration for Pages](https://developers.cloudflare.com/pages/get-started/git-integration/). Do not select Workers or Direct Upload for this setup. Reuse an existing Pages project if it is connected to the correct repository and otherwise meets these settings. Check the existing Workers mirror separately; it does not establish the existence of a Pages project.

Scope the [Cloudflare GitHub App](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/) to this repository only. Confirm Free before creating the project. Do not buy a domain, add a payment method, enable Functions or analytics, or enable Cloudflare Access for public visitors.

| Setting | Value |
| --- | --- |
| Repository | `sciencenerd-des/sciencenerd-des.github.io` |
| Production branch | `main` |
| Framework preset | None |
| Root directory | Repository root (leave blank) |
| Build command | `python3 scripts/build_pages.py` |
| Output directory | `dist` |
| Environment variables or deployment credentials | None required; Cloudflare supplies `CF_PAGES_COMMIT_SHA` |
| Preview branches | Enable same-repository PR branches (for example `portfolio/*`); keep default public previews free of private data |

Wait for the production deployment to show successful, then use its public URL and check that `/deployment.json` reports the intended commit. Add the verified base URL as the non-secret GitHub Actions repository variable `PORTFOLIO_PRODUCTION_URL` for the optional release smoke job. Do not use a provisional or pending custom domain.

## Optional Vercel project

`vercel.json` tells Vercel to treat this repository as a static site: Framework Preset **Other** (`"framework": null`), no install step, build command `python3 scripts/build_pages.py`, output directory `dist`, and the same security headers as `_headers`. Without it, Vercel sees the `.py` build scripts, picks the **Python** preset and fails with `PYTHON_ENTRYPOINT_NOT_FOUND`, because the site has no Python server. The build reads `VERCEL_GIT_COMMIT_SHA` for `/deployment.json`. Vercel's Hobby plan is for personal, non-commercial use; check its terms before serving paid offers from it.

## Local development and release validation

Run from the repository root:

```sh
python3 -m http.server 8000
# In a separate terminal:
python3 scripts/build_pages.py
python3 -m http.server 8001 --directory dist
cd tests/portfolio
npm ci
npx playwright install chromium
PORTFOLIO_ROOT=../../dist npm test
```

Node and Playwright are only needed for verification. The simple Python server does not emulate Cloudflare's HTTP headers or routing; use a Pages preview for provider-specific verification. The build replaces only the generated `dist/` directory. Keep `dist/` out of Git.

Open a PR from a feature branch and wait for **Verify portfolio** to pass. Configure `main` to require a pull request and the observed quality job, if not already required. Preserve existing protections and use no bypasses. Once protection is active, approved merges trigger Cloudflare production; preview deployments must not change the production URL. After a merge, compare `/deployment.json` with the production commit and test both the old `.html` links and the final Pages URLs, including a deep link with query parameters. Pages [redirects HTML files to extensionless URLs](https://developers.cloudflare.com/pages/configuration/serving-pages/); a real root `404.html` keeps missing URLs from returning the homepage. Verify at 390×844, 768×1024, 1440×900, and 1920×1080. Check key figures, CSV downloads, keyboard navigation, browser console, security headers and mixed content.

## Optional developer domain

Use the upstream [registry](https://github.com/is-a-dev/register), [quickstart](https://docs.is-a.dev/quickstart/), and [Cloudflare Pages guide](https://docs.is-a.dev/guides/cloudflare-pages/). The registry asks applicants not to use AI to generate requests; the owner should prepare and submit the registration, supplying the working production preview and an authentic capture. Do not assume availability from an empty DNS answer; check the registry and any pending requests.

Associate the chosen custom hostname with the Pages project first using the supported procedure in the registry guide. If the Pages dashboard rejects an `.is-a.dev` subdomain, the guide uses the [Cloudflare Pages Domains API](https://developers.cloudflare.com/api/pages/domains/methods/create/) with narrowly scoped account-level Pages Write access. Create/use any short-lived token outside the repository and never post it in chat. Follow the current registry instructions for the CNAME target, which must be the tested production `pages.dev` hostname, not a preview.

After approval, inspect the CNAME using two public DNS resolvers and verify the certificate hostname and HTTPS:

```sh
dig @1.1.1.1 HOSTNAME CNAME +short
dig @8.8.8.8 HOSTNAME CNAME +short
curl --fail --show-error --silent --location --max-redirs 5 --head https://HOSTNAME/
openssl s_client -connect HOSTNAME:443 -servername HOSTNAME -verify_hostname HOSTNAME -verify_return_error </dev/null
```

Verify that Cloudflare shows the domain active and the certificate matches the hostname. Test every page and sample filter links over HTTPS, not just the homepage. Only then change canonical/OG URLs, structured data, robots sitemap pointer and sitemap locations together. Use the final canonical paths, including Pages' extensionless dashboard paths if applicable. Keep the default host online until the cutover is confirmed. If a redirect is wanted afterward, use Cloudflare's [custom-domain redirect guide](https://developers.cloudflare.com/pages/how-to/redirect-to-custom-domain/); preserve path and query and exclude deploy/branch preview subdomains.

## Rollback and troubleshooting

- **Bad production deploy:** In the project's Deployments panel, select a previous successful production deployment and [roll back](https://developers.cloudflare.com/pages/configuration/rollbacks/). Revert the bad code through a PR so the next native Git deployment does not repeat it. A preview is not a rollback target.
- **No preview or build:** Check that Cloudflare has access to just this repository, review branch settings and build logs, and confirm that the working directory and packaging command are correct.
- **Stale or mixed deployment:** Compare the public commit marker; verify headers with `curl -I`. This project uses `max-age=0, must-revalidate` because file names are stable across deploys. Do not add conflicting Cloudflare Cache Rules.
- **Assets or charts missing:** Inspect the network panel, confirm that the added asset was explicitly staged, and check for Content Security Policy violations. The site uses local JS and JSON; the SVG/HTML charts need inline style attributes but not inline scripts. Do not add third-party scripts without reviewing the policy and data exposure.
- **DNS/HTTPS pending:** Keep using the tested default host. Confirm the CNAME destination and Pages custom-domain registration; do not switch canonical URLs until certificate issuance and an HTTPS smoke test succeed.
- **Bad domain cutover:** Remove or pause any redirect to the broken host and restore the last verified canonical metadata through a PR.
- **Public preview security:** Do not publish credentials or sensitive screenshots. A clean scanner result is a snapshot, not a guarantee that a dataset is licensed or that no secret ever appeared in history.

Cloudflare's [Pages Free limits](https://developers.cloudflare.com/pages/platform/limits/) include 500 builds per month, one concurrent build, 20,000 files per site and 25 MiB per file. Preview builds count. No paid service is required for the static configuration. Do not upgrade to resolve a limit; reduce preview branches or builds instead.

For a future independently registered `.com`, `.in` or `.dev`, keep this project and deploy the same assets. Domain registration is a separate cost and is not part of this release. A custom apex on Pages needs a Cloudflare zone/nameservers; an external DNS subdomain can point a CNAME to the Pages hostname after association. Keep the old URLs available until the new DNS, certificate and browser tests pass, then update canonical metadata and redirect old production URLs if appropriate.

### Baseline audit

The existing public baseline was reviewed before packaging. Its internal routes
and fragment links resolved. A scan of the tracked snapshot found no common
credential patterns. An OCR and metadata spot check of the published images
found no restricted-work indicators. The small dependency set is test-only.
The historical Seattle extract still contains public-source per-listing
coordinates, although the dashboard groups displayed points by ZIP; do not add
listing identities or private address data. Upwork returned HTTP 403 to an
automated link check, so verify that external link manually if needed. These
checks do not replace full source-license, confidentiality, or Git-history
reviews.

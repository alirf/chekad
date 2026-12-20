# Regression tests for technical SEO

This suite audits raw server-rendered HTML and HTTP responses. It does not treat browser hydration as a substitute for SSR.

## Frontend

From the `frontend` directory:

```bash
npm install --no-audit --no-fund
npm run test:site-config
npm run test:routes
npm run test:taxonomy
npm run test:internal-links
npm run test:public-seo
npm run test:public-cache
npm run test:question-filters
npm run test:media
npm run test:accessibility
npm run lint
npm run typecheck
npm run build
npm run test:performance
RUN_LIGHTHOUSE=true npm run test:seo-http
```

`test:seo-http` starts the production Next.js build against local Content and People HTTP fixtures. It parses the actual generated Sitemap XML, validates each sitemap URL's HTTP status, canonical and robots policy, checks Persian language/direction, one H1, unique title, description, Open Graph metadata and image alt attributes, and verifies that internal HTML anchors do not lead to broken paths or off-site redirects. It also checks Draft/Preview isolation and JSON-LD privacy.

With `RUN_LIGHTHOUSE=true`, Lighthouse runs mobile and desktop cases. The same headless Chromium session also exercises actual media-bearing pages (CMS, article, exam, mentor, tutor, question and resource) at 320, 390, 768 and 1365 CSS pixels. It verifies successful image loading, intrinsic width/height, descriptive Alt text, the WebP `picture/srcSet/sizes` source, image containment and absence of horizontal overflow; viewport screenshots are uploaded with the Lighthouse reports. This is a responsive-media smoke test, not a pixel-by-pixel comparison against an approved screenshot baseline.

## Backend

Run from each service directory:

```bash
pip install -r requirements-dev.txt
alembic upgrade head
pytest -q
```

Content test fixtures use an isolated in-memory SQLite database. Media regression coverage verifies MIME/Signature rejection, size and pixel limits, EXIF orientation normalization, exact HTTPS host allowlisting, per-owner Alt/Caption isolation, private previews, responsive WebP dimensions and immutable variant caching. PDF attachments use a separate permission-gated file pipeline. The taxonomy regression verifies Draft-to-Publish behavior, public API metadata, canonical paths and Sitemap membership for Article, Exam, Question, QuestionSet and Resource across all five valid track/field pairs. No test fixture is written to Production or Docker volumes.

## CI workflows

- `.github/workflows/frontend-ci.yml`: Frontend contracts, SSR/HTTP checks, crawl, Lighthouse, lint, typecheck and production build.
- `.github/workflows/content-people.yml`: Content and People migrations and API tests.
- `.github/workflows/application.yml` and the Application/PostgreSQL jobs in the quality workflow: portal privacy, migrations and database workflow tests.

## Measurement boundaries

The internal fixture crawl proves that pages exposed through the test Sitemap are reachable and that discovered internal anchors resolve. It does not measure live Production Crawl Stats, real URL inventory or Google indexing. Those require the verified Production domain and Search Console and remain in phase 19.

The repository currently has no GitHub Rulesets. Reading classic branch protection is denied to the connected GitHub integration, so this workflow can fail on critical regressions but cannot itself enforce Required Status Checks against direct pushes. Repository owners must enable the relevant required checks in GitHub settings for server-side push/merge protection.

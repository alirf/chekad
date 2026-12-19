"""Public response cache policy and post-commit Next.js cache invalidation."""

import logging
import re

import httpx
from starlette.background import BackgroundTask

logger = logging.getLogger(__name__)

CONTENT_CACHE_TAGS = (
    "chekad:content:public",
    "chekad:content:articles",
    "chekad:content:exams",
    "chekad:content:questions",
    "chekad:content:question-sets",
    "chekad:content:resources",
    "chekad:content:cms-pages",
    "chekad:content:media",
)

_MEDIA_PATH = re.compile(r"^/media/[a-f0-9]{32}(?:-w[1-9][0-9]{1,4})?\.(?:jpg|png|webp)$")
_PUBLIC_PATHS = (
    re.compile(r"^/pages(?:/[a-z0-9]+(?:-[a-z0-9]+)*)?$"),
    re.compile(r"^/articles(?:/[a-z0-9]+(?:-[a-z0-9]+)*(?:/related)?)?$"),
    re.compile(r"^/exams(?:/[a-z0-9]+(?:-[a-z0-9]+)*)?$"),
    re.compile(r"^/questions(?:/[a-z0-9]+(?:-[a-z0-9]+)*)?$"),
    re.compile(r"^/question-sets(?:/[a-z0-9]+(?:-[a-z0-9]+)*)?$"),
    re.compile(r"^/resources$"),
    re.compile(r"^/resources/(?:olympiad|konkur)(?:/(?:physics|computer|humanities|mathematics|experimental_sciences))?(?:/items/[a-z0-9]+(?:-[a-z0-9]+)*)?$"),
)
_PUBLIC_EXACT_PATHS = {
    "/question-taxonomy",
    "/resource-categories",
    "/resource-topics",
    "/media/metadata",
    "/media/metadata/owners",
    "/redirects/resolve",
}
_VOLATILE_QUERY_KEYS = (
    "q", "author", "publisher", "exam_organization", "year", "stage",
    "topic", "topic_id", "level", "audience", "round", "language",
)


def _is_public_content_path(path: str) -> bool:
    if path in _PUBLIC_EXACT_PATHS:
        return True
    if path in {"/questions/sitemap", "/question-sets/sitemap", "/sitemap"}:
        return False
    return any(pattern.fullmatch(path) for pattern in _PUBLIC_PATHS)


def _has_high_cardinality_query(request) -> bool:
    if any(request.query_params.get(key, "").strip() for key in _VOLATILE_QUERY_KEYS):
        return True
    try:
        if int(request.query_params.get("page", "1")) > 1:
            return True
    except ValueError:
        return True
    try:
        if int(request.query_params.get("offset", "0")) > 0:
            return True
    except ValueError:
        return True
    return False


async def _notify_frontend(settings, tags: tuple[str, ...]) -> None:
    secret = settings.cache_revalidation_secret.strip()
    endpoint = settings.frontend_internal_url.strip().rstrip("/")
    if len(secret) < 32 or not endpoint:
        return
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(2.0)) as client:
            response = await client.post(
                endpoint + "/api/internal/revalidate",
                json={"tags": list(tags)},
                headers={"Authorization": f"Bearer {secret}", "Accept": "application/json"},
            )
            response.raise_for_status()
    except (httpx.HTTPError, ValueError) as exc:
        # The short data-cache TTL remains a bounded fallback if Next.js is down.
        logger.warning("Next.js cache revalidation failed after a content write: %s", exc)


def install_content_cache_middleware(app, settings) -> None:
    @app.middleware("http")
    async def public_cache_policy(request, call_next):
        response = await call_next(request)
        path = request.url.path
        if request.method in {"GET", "HEAD"} and response.status_code == 200 and _MEDIA_PATH.fullmatch(path):
            # Media access is revoked when its final public owner reference is removed.
            # Keep shared caching short rather than making permission-gated assets immutable.
            response.headers["Cache-Control"] = "public, max-age=0, s-maxage=60, stale-while-revalidate=30"
            response.headers["Vary"] = "Accept-Encoding"
        elif request.method in {"GET", "HEAD"} and response.status_code == 200 and _is_public_content_path(path) and not _has_high_cardinality_query(request):
            response.headers["Cache-Control"] = "public, max-age=0, s-maxage=60, stale-while-revalidate=30"
            response.headers["Vary"] = "Accept-Encoding"
        else:
            response.headers.setdefault("Cache-Control", "private, no-store, max-age=0")

        if request.method in {"POST", "PUT", "PATCH", "DELETE"} and path.startswith("/admin/") and response.status_code < 400:
            previous_background = response.background

            async def revalidate_after_response():
                if previous_background is not None:
                    await previous_background()
                await _notify_frontend(settings, CONTENT_CACHE_TAGS)

            response.background = BackgroundTask(revalidate_after_response)
        return response

"""Public profile response cache policy and post-commit Next.js invalidation."""

import logging
import re

import httpx
from starlette.background import BackgroundTask

logger = logging.getLogger(__name__)
PEOPLE_CACHE_TAGS = ("chekad:people:public",)
_PUBLIC_PROFILE_PATH = re.compile(r"^/(?:mentors|tutors)(?:/search|/[1-9][0-9]*)?$")


async def _notify_frontend(settings) -> None:
    secret = settings.cache_revalidation_secret.strip()
    endpoint = settings.frontend_internal_url.strip().rstrip("/")
    if len(secret) < 32 or not endpoint:
        return
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(2.0)) as client:
            response = await client.post(
                endpoint + "/api/internal/revalidate",
                json={"tags": list(PEOPLE_CACHE_TAGS)},
                headers={"Authorization": f"Bearer {secret}", "Accept": "application/json"},
            )
            response.raise_for_status()
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("Next.js profile cache revalidation failed after a people write: %s", exc)


def install_people_cache_middleware(app, settings) -> None:
    @app.middleware("http")
    async def public_cache_policy(request, call_next):
        response = await call_next(request)
        path = request.url.path
        try:
            high_cardinality_query = bool(request.query_params.get("q", "").strip()) or int(request.query_params.get("offset", "0")) > 0
        except ValueError:
            high_cardinality_query = True
        if request.method in {"GET", "HEAD"} and response.status_code == 200 and _PUBLIC_PROFILE_PATH.fullmatch(path) and not high_cardinality_query:
            response.headers["Cache-Control"] = "public, max-age=0, s-maxage=60, stale-while-revalidate=30"
            response.headers["Vary"] = "Accept-Encoding"
        else:
            response.headers.setdefault("Cache-Control", "private, no-store, max-age=0")

        if request.method in {"POST", "PUT", "PATCH", "DELETE"} and path.startswith("/admin/") and response.status_code < 400:
            previous_background = response.background

            async def revalidate_after_response():
                if previous_background is not None:
                    await previous_background()
                await _notify_frontend(settings)

            response.background = BackgroundTask(revalidate_after_response)
        return response

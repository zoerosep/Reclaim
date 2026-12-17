"""Local-only demo API. Never upload real intimate or identifying images."""
from __future__ import annotations

import asyncio
import base64
import binascii
import hashlib
import hmac
import html
import json
import os
import secrets
from urllib.parse import parse_qs
from pathlib import Path, PurePosixPath
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse, Response

from .embeddings import configured, embed_image
from .engine import process_image, unsplash_service
from .engine.metadata import reader_name as metadata_reader
from .features import InvalidImage, cosine_similarity, decode_and_extract, hamming
from .seed import seed_if_empty
from .store import initialize, references

MAX_BYTES = 8 * 1024 * 1024
# Illustrative demo cutoffs, NOT validated confidence or probability scores.
# Broad comparison surfaces more candidates (and may create false positives).
PHASH_CLOSE_THRESHOLD = 12
PHASH_EXPLORATORY_THRESHOLD = 20
CLIP_THRESHOLD = 0.88 # illustrative only, NOT identity confirmation


@asynccontextmanager
async def lifespan(app: FastAPI):
    initialize()
    seed_if_empty()  # first start with an empty catalog: load the bundled samples
    yield


app = FastAPI(
    title='Reclaim Discovery API (local demonstration only)',
    description='Non-production Python image-matching demo. No real intimate images.',
    lifespan=lifespan,
)


@app.middleware('http')
async def no_store(request: Request, call_next):
    response = await call_next(request)
    response.headers['Cache-Control'] = 'no-store'
    response.headers['X-Content-Type-Options'] = 'nosniff'
    return response


# Optional test-deployment lock. When RECLAIM_ACCESS_PASSWORD is set, every page shows a small
# "enter the password" page first. Unset = open to anyone with the link.
#
# This is a page of our own, not the browser's built-in password popup (HTTP Basic auth): Brave on
# phones and the browsers inside apps such as Messenger and Facebook never show that popup, so
# testers there only saw "needs a password" with nowhere to type it. After the right password, a
# cookie remembers that browser for 30 days. The cookie holds a keyed hash of the password, never
# the password, so changing the password signs everyone out. Basic auth headers still work, for
# scripts and curl (curl -u any:password).
#
# /api/health stays open so the hosting service can check the app is running; it reveals nothing.
# The tab icons stay open so the password page shows the Reclaim logo.
OPEN_PATHS = {'/api/health', '/favicon.ico', '/favicon-32.png', '/favicon-192.png', '/apple-touch-icon.png'}
UNLOCK_PATH = '/unlock'
ACCESS_COOKIE = 'reclaim_access'
ACCESS_COOKIE_DAYS = 30
EXIT_URL = 'https://www.google.com/search?q=new+amazon+prime+shows'  # same as "Leave quickly" in the app


def access_password() -> str:
    return os.getenv('RECLAIM_ACCESS_PASSWORD', '').strip()


def _password_matches(header: str, password: str) -> bool:
    scheme, _, encoded = header.partition(' ')
    if scheme.lower() != 'basic' or not encoded:
        return False
    try:
        decoded = base64.b64decode(encoded.strip(), validate=True).decode('utf-8')
    except (binascii.Error, UnicodeDecodeError):
        return False
    _, _, given = decoded.partition(':')
    return secrets.compare_digest(given.encode('utf-8'), password.encode('utf-8'))


def _access_token(password: str) -> str:
    return hmac.new(password.encode('utf-8'), b'reclaim-access-v1', hashlib.sha256).hexdigest()


def _cookie_matches(request: Request, password: str) -> bool:
    return secrets.compare_digest(request.cookies.get(ACCESS_COOKIE, '').encode('utf-8'), _access_token(password).encode('utf-8'))


def _safe_next(value: str) -> str:
    """Only return to a page on this site, never to another one."""
    if not value.startswith('/') or value.startswith('//') or '\\' in value or any(ord(c) < 32 for c in value):
        return '/'
    return value[:500]


def _is_https(request: Request) -> bool:
    return request.url.scheme == 'https' or request.headers.get('x-forwarded-proto', '').split(',')[0].strip() == 'https'


def _password_page(next_path: str, error: bool = False) -> Response:
    error_html = ('<p class="error" id="password-error" role="alert">That password didn’t work. Check it and try again.</p>'
                  if error else '')
    described = ' aria-invalid="true" aria-describedby="password-error"' if error else ''
    page = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>Password needed | Reclaim</title>
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 72px 18px 24px;
         background: #18191D; color: #F4F1EC; font: 1.0625rem/1.65 Georgia, "Times New Roman", serif; }}
  .leave {{ position: fixed; top: 14px; right: 14px; padding: 10px 16px; border-radius: 8px; background: #F4F1EC;
           color: #18181B; font-weight: 700; text-decoration: none; }}
  .leave:hover {{ background: #E8E0ED; }}
  main {{ width: min(420px, 100%); padding: 30px 28px; border: 1px solid #3A3D44; border-radius: 14px; background: #252A30; }}
  img {{ display: block; width: 64px; height: 64px; margin: 0 0 14px; }}
  h1 {{ margin: 0 0 8px; font-size: 1.6rem; line-height: 1.25; color: #C8A9D6; }}
  p {{ margin: 0 0 18px; color: #CDD1D7; }}
  label {{ display: block; margin-bottom: 6px; font-weight: 700; }}
  input {{ width: 100%; min-height: 48px; padding: 10px 12px; border: 1px solid #7E8896; border-radius: 8px;
          background: #1C1F24; color: #F4F1EC; font: inherit; }}
  input[aria-invalid="true"] {{ border-color: #F0A0AC; }}
  button {{ width: 100%; min-height: 48px; margin-top: 16px; border: 0; border-radius: 8px; background: #2F7A4D;
           color: #FFFFFF; font: inherit; font-weight: 700; cursor: pointer; }}
  button:hover {{ background: #24623E; }}
  :focus-visible {{ outline: 3px solid #C2A8D3; outline-offset: 3px; }}
  .error {{ margin: 12px 0 0; color: #F0A0AC; }}
</style>
</head>
<body>
<header><a class="leave" href="{EXIT_URL}" rel="noreferrer" onclick="document.body.style.visibility='hidden'; location.replace(this.href); return false;">Leave quickly</a></header>
<main>
  <img src="/favicon-192.png" alt="">
  <h1>Reclaim test site</h1>
  <p>This test version of Reclaim is password-protected. Enter the password the team gave you.</p>
  <form method="post" action="{UNLOCK_PATH}">
    <input type="hidden" name="next" value="{html.escape(next_path, quote=True)}">
    <label for="password">Password</label>
    <input id="password" name="password" type="password" autocomplete="current-password" required autofocus{described}>
    {error_html}
    <button type="submit">Open Reclaim</button>
  </form>
</main>
</body>
</html>"""
    return HTMLResponse(page, status_code=401, headers={'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'})


@app.middleware('http')
async def require_password(request: Request, call_next):
    password = access_password()
    path = request.url.path
    if not password or path in OPEN_PATHS:
        return await call_next(request)
    if path == UNLOCK_PATH and request.method == 'POST':
        body = (await request.body())[:4096].decode('utf-8', 'replace')
        form = parse_qs(body, keep_blank_values=True)
        given = (form.get('password') or [''])[0]
        next_path = _safe_next((form.get('next') or ['/'])[0])
        if not secrets.compare_digest(given.encode('utf-8'), password.encode('utf-8')):
            await asyncio.sleep(0.5)  # slows down guessing
            return _password_page(next_path, error=True)
        response = RedirectResponse(next_path, status_code=303)
        response.set_cookie(ACCESS_COOKIE, _access_token(password), max_age=ACCESS_COOKIE_DAYS * 24 * 3600,
                            httponly=True, samesite='lax', secure=_is_https(request), path='/')
        return response
    if _cookie_matches(request, password) or _password_matches(request.headers.get('authorization', ''), password):
        return await call_next(request)
    if path.startswith('/api/'):
        return JSONResponse({'detail': 'This Reclaim test site needs a password.'}, status_code=401,
                            headers={'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'})
    query = f'?{request.url.query}' if request.url.query else ''
    return _password_page(_safe_next(path + query))


IMAGE_CONTENT_TYPES = ('image/png', 'image/jpeg', 'image/webp', 'application/octet-stream')


def require_image_content_type(request: Request) -> None:
    if request.headers.get('content-type', '').split(';')[0].strip() not in IMAGE_CONTENT_TYPES:
        raise HTTPException(415, 'Image body required (PNG, JPEG or WebP).')


async def read_limited_body(request: Request) -> bytes:
    # Receive a RAW request body, not multipart/form-data. This avoids FastAPI's
    # temporary UploadFile spool for large uploads; the image is held in memory.
    chunks = bytearray()
    try:
        async for part in request.stream():
            chunks.extend(part)
            if len(chunks) > MAX_BYTES:
                raise HTTPException(413, 'The demo accepts files up to 8 MB.')
        return bytes(chunks)
    finally:
        # Does not guarantee low-level memory erasure; prevents retention in app state.
        chunks.clear()


def decode_upload(raw: bytes):
    try:
        return decode_and_extract(raw)
    except InvalidImage as exc:
        raise HTTPException(422, str(exc)) from exc


@app.get('/api/health')
def health():
    unsplash = unsplash_service.status()
    return {
        'status': 'demo',
        'reference_count': len(references()),
        'embedding_available': configured(),
        'methods': ['sha256', 'phash'] + (['openclip'] if configured() else []),
        'storage': 'SQLite stores only indexed demo fingerprints; query images are not saved',
        # Where a search can look. 'unsplash' needs UNSPLASH_ACCESS_KEY in a .env file.
        'sources': ['local_catalog'] + (['unsplash'] if unsplash['available'] else []),
        'unsplash': {**unsplash, 'categories': list(unsplash_service.ALLOWED_CATEGORIES)},
        'metadata_reader': metadata_reader(),
    }


@app.get('/api/catalog')
def catalog():
    return [{key: value for key, value in ref.items() if key in ('id', 'label', 'demo_url', 'kind')}
            for ref in references()]


@app.post('/api/search')
async def search(request: Request, methods: str = 'sha256,phash', phash_scope: str = 'exploratory'):
    require_image_content_type(request)
    enabled = {method.strip() for method in methods.split(',') if method.strip()}
    if not enabled or not enabled.issubset({'sha256', 'phash', 'openclip'}):
        raise HTTPException(400, 'Choose sha256, phash, and/or openclip.')
    if phash_scope not in ('close', 'exploratory'):
        raise HTTPException(400, 'Choose phash_scope=close or phash_scope=exploratory.')
    phash_limit = PHASH_CLOSE_THRESHOLD if phash_scope == 'close' else PHASH_EXPLORATORY_THRESHOLD
    if 'openclip' in enabled and not configured():
        raise HTTPException(400, 'OpenCLIP requires a local checkpoint and optional dependencies.')

    query = decode_upload(await read_limited_body(request))

    try:
        query_embedding = embed_image(query.image) if 'openclip' in enabled else None
    except (RuntimeError, OSError) as exc:
        raise HTTPException(503, 'Embedding model unavailable; try SHA-256 and pHash.') from exc

    output = []
    for reference in references():
        exact = query.sha256 == reference['sha256'] if 'sha256' in enabled else False
        distance = hamming(query.phash, reference['phash']) if 'phash' in enabled else None
        # Embedding similarity compares vectors only if the catalog was indexed
        # using the very same local checkpoint.
        similarity = None
        if query_embedding is not None and reference['embedding_json']:
            similarity = cosine_similarity(query_embedding, json.loads(reference['embedding_json']))
        hits = []
        if exact: hits.append('sha256')
        if distance is not None and distance <= phash_limit: hits.append('phash')
        phash_tier = (
            'close' if distance is not None and distance <= PHASH_CLOSE_THRESHOLD
            else 'exploratory' if distance is not None and distance <= PHASH_EXPLORATORY_THRESHOLD
            else None
        )
        if similarity is not None and similarity >= CLIP_THRESHOLD: hits.append('openclip')
        if not hits: continue
        output.append({
            'id': reference['id'], 'label': reference['label'], 'kind': reference['kind'],
            'demo_url': reference['demo_url'],
            'file_name': PurePosixPath(reference['demo_url']).name,
            'matching_methods': hits,
            'exact': exact, 'phash_distance': distance, 'phash_tier': phash_tier,
            'openclip_cosine': round(similarity, 4) if similarity is not None else None,
            'review_status': 'possible_match_unverified',
        })
    output.sort(key=lambda row: (
        0 if row['exact'] else 1,
        row['phash_distance'] if row['phash_distance'] is not None else 65,
        -(row['openclip_cosine'] or 0),
    ))
    # Do not return: query bytes, query hash, EXIF contents, file names, or GPS.
    return {
        'results': output,
        'checked_references': len(references()),
        'methods_used': sorted(enabled),
        'phash_scope': phash_scope,
        'phash_max_distance': phash_limit if 'phash' in enabled else None,
        'query_summary': {'width': query.width, 'height': query.height},
        'disclaimer': 'Only approved local demo references were searched. pHash distance measures visual difference, not a probability. Broad candidates may be false positives, and cropping can still evade matching. Similarity is not proof of identity or distribution.',
    }


@app.post('/api/analyze')
async def analyze(request: Request):
    """Run the image-processing engine on one upload and return what it found.

    Returns file facts, brightness/contrast, three perceptual fingerprints and the
    image's metadata. Nothing is stored. Unlike /api/search, this DOES send the
    upload's own fingerprints and metadata back, to the person who uploaded it.
    """
    require_image_content_type(request)
    raw = await read_limited_body(request)
    features = decode_upload(raw)
    return await run_in_threadpool(process_image, raw, features)


@app.post('/api/search/unsplash')
async def search_unsplash(request: Request, category: str = '', phash_scope: str = 'exploratory'):
    """Compare an upload with the top Unsplash photos in one category (pHash only).

    Only the category word is sent to Unsplash; the upload stays on this computer.
    This is a controlled test collection, not a search of the whole internet.
    """
    require_image_content_type(request)
    category = category.strip().lower()
    if category not in unsplash_service.ALLOWED_CATEGORIES:
        raise HTTPException(400, 'Choose a category: ' + ', '.join(unsplash_service.ALLOWED_CATEGORIES) + '.')
    if phash_scope not in ('close', 'exploratory'):
        raise HTTPException(400, 'Choose phash_scope=close or phash_scope=exploratory.')
    availability = unsplash_service.status()
    if not availability['available']:
        raise HTTPException(503, availability['reason'])
    phash_limit = PHASH_CLOSE_THRESHOLD if phash_scope == 'close' else PHASH_EXPLORATORY_THRESHOLD

    query = decode_upload(await read_limited_body(request))
    try:
        compared = await run_in_threadpool(unsplash_service.compare_with_category, query.phash, category)
    except unsplash_service.UnsplashError as exc:
        raise HTTPException(exc.status, str(exc)) from exc

    # Same result shape as /api/search, so the page can list both the same way.
    output = []
    for item in compared['candidates']:
        distance = item['phash_distance']
        if distance > phash_limit:
            continue
        output.append({
            'id': f"unsplash-{item['id']}", 'photo_id': item['id'],
            'label': item['description'][:1].upper() + item['description'][1:],
            'kind': 'Unsplash test photo', 'source': 'unsplash',
            'thumbnail_url': item['thumbnail_url'],
            'source_url': item['photo_page'],
            'photographer': item['photographer'],
            'file_name': f"unsplash-{item['id']}.jpg",
            'matching_methods': ['phash'],
            'exact': False, 'phash_distance': distance,
            'phash_tier': 'close' if distance <= PHASH_CLOSE_THRESHOLD else 'exploratory',
            'openclip_cosine': None,
            'review_status': 'possible_match_unverified',
        })
    return {
        'results': output,
        'source': 'unsplash',
        'category': category,
        'checked_references': compared['compared'],
        'methods_used': ['phash'],
        'phash_scope': phash_scope,
        'phash_max_distance': phash_limit,
        'query_summary': {'width': query.width, 'height': query.height},
        'from_cache': compared['from_cache'],
        'requests_remaining': compared['requests_remaining'],
        'disclaimer': 'Only the top Unsplash photos for this category were compared. This is a test collection, not a search of the internet. pHash distance measures visual difference, not a probability, and similarity is not proof of identity or distribution.',
    }


@app.get('/api/unsplash/thumbnail/{photo_id}')
async def unsplash_thumbnail(photo_id: str):
    """Small preview of a photo from a recent Unsplash search, for the local vault."""
    try:
        raw, mime = await run_in_threadpool(unsplash_service.fetch_thumbnail, photo_id)
    except unsplash_service.UnsplashError as exc:
        raise HTTPException(exc.status, str(exc)) from exc
    return Response(content=raw, media_type=mime)


# --- Website ---------------------------------------------------------------------------------
# In a deployment, the built React app (frontend/dist) is served by this same server, so the site
# and its /api routes share one address and no proxy or CORS setup is needed. Locally, Vite serves
# the site instead and this route only answers 404 (frontend/dist usually does not exist).
PROJECT_ROOT = Path(__file__).resolve().parents[2]


def frontend_dist() -> Path:
    return Path(os.getenv('RECLAIM_FRONTEND_DIST', str(PROJECT_ROOT / 'frontend' / 'dist'))).resolve()


@app.get('/{path:path}', include_in_schema=False)
async def website(path: str):
    if path == 'api' or path.startswith('api/'):
        raise HTTPException(404, 'Not found.')
    dist = frontend_dist()
    index = dist / 'index.html'
    if not index.is_file():
        raise HTTPException(404, 'Not found.')
    if path:
        candidate = (dist / path).resolve()
        # Real files (scripts, styles, sample images) are served as they are; never anything outside dist.
        if candidate.is_file() and dist in candidate.parents:
            return FileResponse(candidate)
    # Every other address is a page of the app (/why-it-matters, /get-help, /search-tips, or "Page not found").
    return FileResponse(index, media_type='text/html')

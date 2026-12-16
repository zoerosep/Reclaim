# Reclaim test deployment: one container serves the website and the Python API at one address.
# Used by render.yaml. To try it locally:
#   docker build -t reclaim .
#   docker run --rm -p 10000:10000 reclaim      then open http://localhost:10000
#
# The base images are the official Docker images, pulled from Amazon's public copy of them
# (public.ecr.aws/docker/library) rather than Docker Hub, which sometimes refuses or
# rate-limits downloads from GitHub's and Render's build servers.

# 1. Build the React website.
FROM public.ecr.aws/docker/library/node:22-slim AS website
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# 2. The Python server, which also serves the built website.
FROM public.ecr.aws/docker/library/python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=10000 \
    RECLAIM_DB_PATH=/tmp/reclaim/reference_catalog.sqlite3
# ExifTool gives fuller image metadata; the app still works without it.
RUN apt-get update \
 && apt-get install -y --no-install-recommends libimage-exiftool-perl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install -r backend/requirements.txt
COPY backend/ backend/
COPY --from=website /app/frontend/dist frontend/dist
# Run as an ordinary user, not root.
RUN useradd --create-home --uid 10001 reclaim
USER reclaim
EXPOSE 10000
# The sample catalog is rebuilt from backend/demo_reference_images on every start.
# --no-access-log: the server keeps no record of who visited or what they did.
CMD ["sh", "-c", "exec python -m uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT} --proxy-headers --forwarded-allow-ips='*' --no-access-log"]

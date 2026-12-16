# PostgreSQL 16 with the pgvector extension, built from the official image: CI runners pull official
# images reliably, while the unofficial pgvector/pgvector image hit Docker Hub's anonymous rate limit (429).
FROM postgres:16

# The official image already ships the PostgreSQL apt repository (apt.postgresql.org).
RUN apt-get update \
    && apt-get install -y --no-install-recommends postgresql-16-pgvector \
    && rm -rf /var/lib/apt/lists/*

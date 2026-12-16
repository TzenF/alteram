FROM python:3.12-slim
WORKDIR /app
COPY pyproject.toml .
RUN mkdir app && pip install --no-cache-dir ".[dev]" && rm -rf app
COPY app ./app
COPY tests ./tests

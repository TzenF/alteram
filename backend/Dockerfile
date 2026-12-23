FROM python:3.12-slim
WORKDIR /app
COPY pyproject.toml constraints.txt ./
RUN mkdir app && pip install --no-cache-dir -c constraints.txt ".[dev]" && rm -rf app
COPY app ./app
COPY tests ./tests

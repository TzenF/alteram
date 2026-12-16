// Dev server proxy: /api/* -> FastAPI (the API routes keep their /api prefix).
// In Docker Compose, API_URL=http://api:8000; outside Docker, http://localhost:8001.
export default {
  '/api': {
    target: process.env.API_URL ?? 'http://localhost:8001',
    changeOrigin: true,
  },
};

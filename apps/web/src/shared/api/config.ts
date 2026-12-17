/// <reference types="vite/client" />

// Same-origin API: /api/v1 locally, /app/api/v1 in the cPanel build.
export const API_BASE = `${import.meta.env.BASE_URL}api/v1`;

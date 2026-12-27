import { defineConfig } from 'astro/config';

// A BASE_URL variable in the environment would override import.meta.env.BASE_URL.
delete process.env['BASE_URL'];

// The deploy workflow sets both from the repository's GitHub Pages settings,
// so a project page (/repo) and a custom domain (/) need no code change.
export default defineConfig({
  site: process.env.SITE_URL || 'http://localhost:4321',
  base: process.env.BASE_PATH || '/',
  build: { format: 'directory' },
});

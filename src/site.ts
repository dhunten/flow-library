import { buildIndex, loadLibrary } from '../lib/index-builder.ts';
import config from '../project.config.json';

export const apps = loadLibrary(process.cwd());
export const entries = buildIndex(apps);

const { GITHUB_SERVER_URL, GITHUB_REPOSITORY } = process.env;
export const project = {
  ...config,
  repo: GITHUB_REPOSITORY ? `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}` : config.repo,
};

/** Prefix a site-relative path with the configured base path. */
export const withBase = (path = '') => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path}`;

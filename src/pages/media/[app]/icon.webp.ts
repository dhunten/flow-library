// Copies apps/*/icon.webp into the built site.
import { readFileSync } from 'node:fs';
import type { APIRoute } from 'astro';
import { apps } from '../../../site.ts';

export const getStaticPaths = () => apps.map((app) => ({ params: { app: app.slug } }));

export const GET: APIRoute = ({ params }) =>
  new Response(new Uint8Array(readFileSync(`apps/${params.app}/icon.webp`)), { headers: { 'Content-Type': 'image/webp' } });

// Copies apps/**/*.webp into the built site.
import { readFileSync } from 'node:fs';
import type { APIRoute } from 'astro';
import { apps } from '../../../../site.ts';

export const getStaticPaths = () =>
  apps.flatMap((app) =>
    app.flows.flatMap((flow) => flow.screens.map(({ file }) => ({ params: { app: app.slug, flow: flow.id, file } }))),
  );

export const GET: APIRoute = ({ params }) =>
  new Response(new Uint8Array(readFileSync(`apps/${params.app}/${params.flow}/${params.file}`)), {
    headers: { 'Content-Type': 'image/webp' },
  });

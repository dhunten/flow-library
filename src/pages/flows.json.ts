import { entries } from '../site.ts';

export const GET = () => Response.json(entries);

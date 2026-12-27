import { buildIndex } from '../../lib/index-builder.ts';
import { apps } from '../site.ts';

export const GET = () => Response.json(buildIndex(apps));

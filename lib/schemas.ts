import { Ajv2020, type ErrorObject } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import appSchema from '../schemas/app.schema.json' with { type: 'json' };
import flowSchema from '../schemas/flow.schema.json' with { type: 'json' };
import type { App, Flow } from './types.ts';

const ajv = new Ajv2020({ allErrors: true, verbose: true });
addFormats.default(ajv, ['date', 'uri']);

const validateApp = ajv.compile<App>(appSchema);
const validateFlow = ajv.compile<Flow>(flowSchema);

export const CATEGORIES: string[] = appSchema.properties.category.enum;
export const FLOW_TYPES: string[] = flowSchema.properties.flowType.enum;
export const PLATFORMS: string[] = flowSchema.properties.platform.enum;

/** "/screens/0/file" -> "screens[0].file" */
function fieldName(pointer: string): string {
  return pointer
    .slice(1)
    .replace(/\/(\d+)(?=\/|$)/g, '[$1]')
    .replaceAll('/', '.');
}

function explain(error: ErrorObject): string {
  const field = fieldName(error.instancePath);
  const where = field ? `"${field}"` : 'the file';
  const inside = field ? ` in "${field}"` : '';
  const value = JSON.stringify(error.data) ?? 'undefined';
  const shown = value.length > 80 ? `${value.slice(0, 80)}...` : value;
  const expected = (error.parentSchema as { description?: string } | undefined)?.description;

  switch (error.keyword) {
    case 'required':
      return `missing required field "${error.params.missingProperty}"${inside}`;
    case 'additionalProperties':
      return `unknown field "${error.params.additionalProperty}"${inside}; remove it or check the spelling`;
    case 'enum':
      return `${where} is ${shown}; it must be one of: ${error.params.allowedValues.join(', ')}`;
    case 'type':
      return `${where} must be of type ${error.params.type}`;
    case 'minLength':
      return `${where} must not be empty`;
    case 'maxLength':
      return `${where} is too long; the limit is ${error.params.limit} characters`;
    case 'minItems':
      return `${where} needs at least ${error.params.limit} entry`;
    case 'maxItems':
      return `${where} has too many entries; the limit is ${error.params.limit}`;
    case 'uniqueItems':
      return `${where} contains the same entry twice`;
    case 'pattern':
    case 'format':
      return `${where} is ${shown}; expected ${expected ?? `a valid ${error.params.format}`}`;
    default:
      return `${where} ${error.message}`;
  }
}

function messages(errors: ErrorObject[] | null | undefined): string[] {
  return [...new Set((errors ?? []).map(explain))];
}

/** Returns a list of readable problems. An empty list means the data is valid. */
export function checkApp(data: unknown): string[] {
  return validateApp(data) ? [] : messages(validateApp.errors);
}

export function checkFlow(data: unknown): string[] {
  return validateFlow(data) ? [] : messages(validateFlow.errors);
}

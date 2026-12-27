export type Platform = 'ios' | 'android' | 'web';

/** Contents of app.json. The rules live in schemas/app.schema.json. */
export interface App {
  name: string;
  slug: string;
  category: string;
  website: string;
}

export interface Screen {
  file: string;
  caption: string;
  alt: string;
}

/** Contents of flow.json. The rules live in schemas/flow.schema.json. */
export interface Flow {
  title: string;
  flowType: string;
  platform: Platform;
  appVersion?: string;
  capturedAt: string;
  contributor: string;
  tags: string[];
  screens: Screen[];
}

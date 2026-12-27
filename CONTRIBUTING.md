# Contributing

## Rules for screenshots

- **iOS and Android apps only.** Websites are not accepted.
- **Use a dummy account.** Do not capture your own.
- **No personal data.** Check names, emails, phone numbers, addresses, photos, notifications, and messages, including other people's.
- **No confidential or beta screens.** Only show what any user of the released app can see.
- **Take the screenshots yourself.** Do not copy them from other sites or galleries.

Everything you submit is public and stays in the Git history.

## Add a flow without code

[Open the "Add a flow" form](../../issues/new?template=add-flow.yml), fill it in, and drag your screenshots into it. After a maintainer approves it, a pull request is opened for you.

## Add a flow with the command line

You need Node.js 22.23.4 or newer.

1. Fork and clone the repository, then run `npm ci`.
2. Put the screenshots in a folder, named in order: `1-welcome.png`, `2-enter-email.png`.
3. Run `npm run add-flow -- --images path/to/folder` and answer the questions. For an app that is new to the library, you also need an image of its icon. The images are converted to WebP, shrunk to fit the limit, and stripped of metadata. `npm run add-flow -- --help` lists all options.
4. Open the new `flow.json`. Improve the captions and replace each `TODO` with a description of the image.
5. Run `npm run validate`, then `npm run dev` to look at the result.
6. Open a pull request.

## File format

```
apps/<app-slug>/app.json
apps/<app-slug>/icon.webp
apps/<app-slug>/<flow>-<platform>-<yyyy-mm>/flow.json
apps/<app-slug>/<flow>-<platform>-<yyyy-mm>/01-<screen>.webp
```

`app.json`

```json
{
  "name": "Sample Sprout",
  "slug": "sample-sprout",
  "category": "lifestyle",
  "website": "https://example.com/sprout"
}
```

`flow.json`

```json
{
  "title": "Sign up with email",
  "flowType": "sign-up",
  "platform": "ios",
  "appVersion": "3.2.0",
  "capturedAt": "2026-10-14",
  "contributor": "your-github-username",
  "tags": ["email"],
  "screens": [
    {
      "file": "01-welcome.webp",
      "caption": "Welcome",
      "alt": "Welcome screen with a Create account button."
    }
  ]
}
```

The full rules, with every category and flow type, are in [`schemas/`](schemas). The PR check also requires that:

- every app has an `icon.webp`, square and between 128 and 512 px
- names use lowercase letters, numbers, and single hyphens
- the platform and month in the folder name match `flow.json`
- images are numbered in order from `01`, with no gaps
- every image is listed in `flow.json`, and every listed image exists
- images are WebP, at most 200 KB, with no EXIF or XMP metadata

## Change the code

`npm test` runs the tests and `npm run check` checks the types. Both run on every pull request.

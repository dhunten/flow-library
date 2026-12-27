# Flow Library

A community-run library of app screenshots and user flows. Contributors add flows by pull request or issue form. The site is static and runs entirely on GitHub, with no backend, database, accounts, or tracking.

- [Add a flow](CONTRIBUTING.md)
- [Request a takedown](TAKEDOWN.md)

## Run it locally

You need Node.js 22.23.4 or newer.

```sh
npm ci
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run add-flow` | Creates a flow from a folder of images |
| `npm run validate` | Checks everything in `apps/` |
| `npm run build` | Builds the site into `dist/` |
| `npm test` | Runs the tests |
| `npm run check` | Checks the types |
| `npm run make-samples` | Recreates the two sample apps |

To build for a subpath, run `BASE_PATH=/repo npm run build`.

## Set up a new repository

These files have to be at the root of the repository, because GitHub only reads `.github/` there.

1. Set the name, description, and address in `project.config.json`. Change the name in this file and in `LICENSE` too.
2. In **Settings > Pages**, set the source to **GitHub Actions**. Set a custom domain there if you have one. The deploy workflow reads the address and base path from this setting.
3. In **Settings > Actions > General**, turn on **Allow GitHub Actions to create and approve pull requests**.
4. Create the two labels:

   ```sh
   gh label create flow-submission --description "Sent with the Add a flow form"
   gh label create approved --description "Convert this submission and open a pull request"
   ```

5. Protect `main` and require the `Content` and `Code` checks.
6. Add a private contact, such as an email address, to `TAKEDOWN.md`.

## How it works

`schemas/` holds the JSON Schemas. `lib/` holds the validator, index builder, and image conversion, which the site, the command line, and the workflows share.

| Workflow | Runs on | Access |
| --- | --- | --- |
| `pr-check.yml` | Every pull request | Read only, no secrets |
| `issue-to-pr.yml`, convert | The `approved` label | Read only. Handles the issue text and images |
| `issue-to-pr.yml`, publish | After convert | Can write. Runs only code from `main`, installs no packages, and re-checks every file name |
| `deploy.yml` | Push to `main` | Only the deploy job can write to Pages |

GitHub does not start other workflows normally for pull requests opened by an action. The convert job already runs the same content check, but if a required check stays pending on such a pull request, close and reopen it.

If a submission has a problem, the publish job posts it on the issue. After the issue is edited, remove the `approved` label and add it again.

## Defaults

These were not specified, so sensible values were chosen:

- **Name:** "Flow Library" is a working name. In GitHub Actions the repository address comes from the repository itself, so forks link to themselves.
- **Categories and flow types:** fixed lists in `schemas/`. If you change one, change the issue form too. A test compares them.
- **Platforms:** iOS and Android apps only, no websites.
- **Icons:** every app needs a square `icon.webp`. The form and `add-flow` crop and resize it to 256 px. An icon already in the library is kept.
- **Dates:** `capturedAt` is a full date, `YYYY-MM-DD`. "Newest" means most recently captured.
- **Contributor:** a GitHub username, linked to the profile.
- **Tags:** required but may be empty, up to 10.
- **Limits:** 99 screens per flow. Units are binary, so 200 KB is 204,800 bytes and 800 MB is 838,860,800 bytes.
- **Metadata:** XMP is refused as well as EXIF, because it can hold the same personal data.
- **Conversion:** images are at most 1080 px wide. Quality, then size, is lowered until they fit in 200 KB.
- **Issue uploads:** PNG, JPEG, or WebP uploaded to GitHub, up to 10 MB each.
- **Zip download:** made in the browser. Storing one zip per flow would double the size of the site.
- **Filters:** category, platform, and flow type, in the header of every page and kept in the address.
- **Home page:** shows 12 flows at a time, each as a row of all its screens that scrolls sideways. Without JavaScript only the newest 12 are listed.
- **Dark mode:** follows the system setting.
- **Takedowns:** by public issue, with a reply within 7 days as the aim.

## License

The code is under the [MIT license](LICENSE). Screenshots and app icons belong to their respective owners and are not covered by it. The two sample apps are fictional, and their images are generated placeholders.

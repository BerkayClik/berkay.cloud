## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)

## Design

UI work in this repo goes through the Impeccable design skill (`.claude/skills/impeccable/`, installed with `npx impeccable install --project`). This is required, not optional:

- Before changing anything a visitor sees, run `.claude/skills/impeccable/scripts/impeccable context --target <file>` and follow the playbook it points to.
- `PRODUCT.md` and `DESIGN.md` are the record. The landing page's direction contract is in `.impeccable/surfaces/`.
- Finish with the skill's own checks: `impeccable first-viewport`, `impeccable detect`, and the finish review. Record durable additions in `DESIGN.md`.
- The landing page's sky has one look per kind of weather (`src/sky/looks.ts`). Check every look, not just the default: `npm run worker`, then `node scripts/sky-shots.mjs`.

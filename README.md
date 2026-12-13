# m-d-v.app

The website for [mdv](https://github.com/gesslar/mdv), built with
[Astro](https://astro.build).

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # dist/
```

The version, download links, and themes come from mdv's latest
GitHub release when the site builds (`src/content.config.ts`). To pick up a new
release during development, restart the dev server.

`src/assets/shots/` holds mdv screenshots for each bundled theme, named
`<system>/<view>-<theme id>.png`. Windows visitors see the Windows set, and
everyone else sees the Linux one. The `retake-shots` skill in `.claude/skills/`
retakes them.

`src/content/history/` holds one file per mdv release for the History page. The
`update-history` skill writes the missing ones.

Pushing to `main` builds and deploys the site. It also redeploys daily, to
follow mdv's releases.

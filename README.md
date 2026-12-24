# Taffine

Taffine morphs one piece of UI into another. The React component measures its children. The headless API lets you supply the sizes and drive your own renderer.

- [Library and usage](packages/taffine) · `taffine` and `taffine/headless`
- [Playground](apps/playground) · text changes, an inline rename form, rapid reversals and a headless spring

## Development

Use Node.js 26 and the pnpm version pinned by Corepack.

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

The Playground imports the built package. Turbo builds it before Vite starts, then tsdown watches the library.

## Checks

```sh
pnpm fmt:check
pnpm typecheck
pnpm build
pnpm test
pnpm --filter taffine pack
```

The build checks package exports with publint and Are the Types Wrong. Tests run against the built entries. For local package checks, install the same tarball in a React 19 app and in a separate project without React. Check each supported Motion major independently.

## Releases

For changes that affect `taffine`, run `pnpm exec changeset` and commit the generated file in `.changeset/` with your changes. Use `patch` for fixes and `minor` for new features. The first release is `0.1.0`. Use a `major` changeset when ready for `1.0.0`.

On pushes to `main`, the [Release workflow](.github/workflows/release.yml) collects pending changesets into a **Version Packages** pull request. Review the version and changelog before merging. Merging triggers checks, packs the library and publishes it to npm under `latest` using trusted publishing. The workflow also creates a Git tag and a GitHub Release.

[MIT](LICENSE)

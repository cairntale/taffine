![Taffine stretches a control to fit its contents.](assets/readme-banner.svg)

# Taffine

**A little sugar, a lot of math.** Elastic UI transitions for React.

[Website](https://taffine.cairntale.com/) · [Playground](https://taffine.cairntale.com/playground) · [API reference](https://taffine.cairntale.com/references)

How wide is a button halfway between **Save** and **Saving changes…**?

With Taffine, you only write the two labels.

```tsx
import Taffine from 'taffine'

export function SaveLabel({ saving }: { saving: boolean }) {
  return <Taffine>{saving ? 'Saving changes…' : 'Save'}</Taffine>
}
```

Taffine measures the content, stretches the container to fit and brings the new label into focus. If the save finishes halfway through, the button springs back from wherever it is.

[Get started with React](packages/taffine/README.md#react) · [Use the headless API](packages/taffine/README.md#headless)

## Where the math comes in

Imagine stretching a tall, narrow shape into a short, wide one. Width and height share a spring. A bounce that looks just right for the width could squash the height to zero. Taffine checks how much room each dimension has to bounce and uses the tighter limit.

Taffine also predicts when a spring starting from rest will first reach its target. By default, that's when the new label finishes fading in. You can read it while the button is still bouncing.

In the [Playground](https://taffine.cairntale.com/playground), try different examples, experiment with the motion settings, or copy the JSX for a transition you like.

## Run the website

Use Node.js 26 and the pnpm version pinned in [package.json](package.json).

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

Open the URL printed by React Router. The [site](apps/site) has three pages: [Home](apps/site/app/home.tsx), [Playground](apps/site/app/playground.tsx) and [References](apps/site/app/references.tsx).

The site imports the built [Taffine package](packages/taffine). Turbo builds it before Vite starts, then tsdown watches for library changes.

## Checks

```sh
pnpm fmt:check
pnpm typecheck
pnpm build
pnpm test
pnpm --filter taffine pack
```

The build checks package exports with publint and Are the Types Wrong. Tests run against the built entries. To check the package as a consumer, install the same tarball in a React 19 app and a separate project without React. Test Motion 13, 14 and 15 independently.

## Releases

If a change warrants a release according to the [Changesets guide](https://github.com/changesets/changesets/blob/main/docs/intro-to-using-changesets.md#not-every-change-requires-a-changeset), run `pnpm exec changeset` and commit the generated file alongside your changes. Follow [SemVer](https://semver.org/) when choosing the version bump.

On pushes to `main`, the [release workflow](.github/workflows/release.yml) collects pending changesets into a **Version Packages** pull request. Review the version and changelog before merging. Once merged, the workflow runs the checks, packs the library and publishes it to npm under `latest` using trusted publishing. It also creates a Git tag and a GitHub Release.

## License

[MIT](LICENSE) © 2026 Cairntale LLC

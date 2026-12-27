![Taffine stretches a control to fit its contents.](https://github.com/cairntale/taffine/raw/refs/heads/main/assets/readme-banner.svg)

# Taffine

**A little sugar, a lot of math.** Elastic UI transitions for React.

[Website](https://taffine.cairntale.com/) · [Playground](https://taffine.cairntale.com/playground) · [API reference](https://taffine.cairntale.com/references)

A button stretches from **Save** to **Saving changes…** and springs back again. Taffine measures both labels, so you never have to guess how wide "Saving changes…" is in German.

```sh
npm install taffine motion
```

Both entry points support Motion 13, 14 and 15. In a React app, use React 19 and React DOM 19. For a custom renderer, skip straight to [Headless](#headless).

## React

Wrap the part that changes. The button stays mounted while its label morphs. No CSS import required.

```tsx
import Taffine from 'taffine'

export function SaveButton({ saving }: { saving: boolean }) {
  return (
    <button type="submit" disabled={saving}>
      <Taffine>{saving ? 'Saving changes…' : 'Save'}</Taffine>
    </button>
  )
}
```

### What triggers a morph?

Strings, numbers and booleans use their string value as the key. A single keyed React element uses its React key. Other children share one key, so changing text inside an unkeyed element won't trigger a morph.

Set `morphKey` to choose exactly when to animate. For example, morph when a form opens or closes, not on every keystroke:

```tsx
<Taffine as="div" morphKey={editing ? 'form' : 'button'}>
  {editing ? <RenameForm /> : <RenameButton />}
</Taffine>
```

If you use a React `key` instead of `morphKey`, put it on the child. Changing the `key` on `<Taffine>` itself remounts the component and loses the previous measurement.

### Tuning the motion

| Prop         | Default | Effect                                                                                                  |
| ------------ | ------- | ------------------------------------------------------------------------------------------------------- |
| `elasticity` | `0.15`  | Controls rebound relative to the target size, from `0` to `1`. Set to `0` for no bounce.                |
| `duration`   | `0.35`  | Base response time in seconds. Larger changes take longer. Zero or negative values restore the default. |
| `blur`       | `0.35`  | Scales blur relative to visual detail, not pixels. Set to `0` to skip both blur and pixel sampling.     |

Adjust the sliders in the [Playground](https://taffine.cairntale.com/playground), then copy the JSX into your component.

With blur enabled, Taffine pre-samples the current content if the browser supports `requestIdleCallback`. When the key changes, it reuses valid samples and collects any missing ones on demand. It waits up to 500 ms before starting the spring and fades together. If sampling fails or times out, both layers use an estimate for the entire transition.

### Interruptions and callbacks

If the label changes mid-stretch, Taffine starts from the current size and carries over as much velocity as the next transition allows.

- `onMorphStart(transition)` runs when an animation starts, with final blur values. If the key changes again while sampling, only the latest switch starts. There is no follow-up refinement promise.
- `onMorphingChange(morphing)` reports state changes. It emits `true` once, even if another switch interrupts the fade, then `false` when the active layer finishes fading in. The spring may still be moving.

Neither callback fires on initial mount. With reduced motion enabled, Taffine switches instantly and skips both callbacks. Outgoing layers are inert.

### Layout and styles

The container and its layers default to `span`. Use `as="div"` for block content. Apply `className` or `style` to the container. A CSS class can override the default `position: relative`. After measurement, Taffine controls `width` and `height`.

React shares one inline stylesheet across instances. A Content Security Policy such as `style-src 'self'` blocks it. Taffine does not accept a nonce.

## Headless

If you already know the sizes, you can use the same spring and fades in your own renderer.

`taffine/headless` requires Motion but no React, React DOM or stylesheet. `resolveMorphTransition` runs synchronously without a DOM.

```ts
import { resolveMorphTransition } from 'taffine/headless'

const transition = resolveMorphTransition({
  from: { width: 80, height: 36 },
  to: { width: 210, height: 48 },
  elasticity: 0.2,
})
```

Use `transition.spring` for both width and height. Animate the outgoing layer's opacity from `1` to `0` with `transition.exit.fade` and the incoming layer's opacity from `0` to `1` with `transition.enter.fade`.

### Carrying velocity across a switch

Use the current dimensions as `from`, not the previous target. Pass the new transition and the signed width and height velocities in CSS pixels per second to [`resolveMorphVelocityScale(transition, velocity)`](https://taffine.cairntale.com/references#velocity). Multiply both velocities by the returned factor before starting the next spring.

### Calculating blur

For each layer, the current blur radius in CSS pixels is `layer.maxBlurPx * (1 - opacity)`. The layer's `blurSource` tells you whether blur is disabled (`off`), estimated (`fallback`), based on a supplied detail size (`detailSize`) or a blend of the two sources (`mixed`).

Supply `detailSize` directly on `from` or `to`, or call `sampleDetailSize(element, size)` on a rendered element in the browser. Pass the two sample promises to `refineMorphBlur(transition, exitDetail, enterDetail)` to update blur without changing the spring or fade timing.

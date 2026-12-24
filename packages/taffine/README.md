# Taffine

Morph text, controls and other UI between sizes without choosing a fixed width or height.

## React

The default export requires React 19, React DOM 19 and Motion. No CSS import is needed.

```tsx
import Taffine from 'taffine'

export function SaveLabel({ saving }: { saving: boolean }) {
  return <Taffine>{saving ? 'Saving…' : 'Save'}</Taffine>
}
```

Text changes trigger a morph. For other content, change `morphKey` or the child's React key. Use `as="div"` for block content. The component respects reduced motion and makes outgoing layers inert.

- `duration` is the base response time in seconds. The actual time depends on the size change.
- `elasticity={0}` removes rebound.
- `blur={0}` disables blur and pixel sampling. Otherwise SnapDOM loads on demand and unavailable measurements fall back to an estimate.

`onMorphStart` receives the transition on each animated switch, including interruptions. `onMorphingChange` reports only state changes: `true` when the handoff begins and `false` when the incoming layer finishes fading in, even if the spring is still moving.

React hoists and shares the inline stylesheet across instances. A normal class can override the default relative positioning. The component takes over width and height after measurement. A strict policy such as `style-src 'self'` blocks the inline stylesheet. The component does not provide a nonce option.

## Headless

`taffine/headless` needs Motion but not React, React DOM or a stylesheet. Size calculations work without a DOM. Only call `sampleDetailSize` with a rendered element in a browser.

```ts
import { resolveMorphTransition } from 'taffine/headless'

const transition = resolveMorphTransition({
  from: { width: 80, height: 36 },
  to: { width: 210, height: 48 },
  elasticity: 0.2,
})
```

Use `transition.spring` for size and `transition.enter.fade` and `transition.exit.fade` for layer opacity. For interruptions, `resolveMorphVelocityScale` limits inherited velocity. `refineMorphBlur` updates blur from samples without changing timing.

`enter.maxBlurPx` and `exit.maxBlurPx` are maximum blur radii in CSS pixels. Multiply by `1 - opacity` for the current radius. Each layer's `blurSource` is `off`, `fallback`, `detailSize` or `mixed`. `detailSize` means a size was supplied, whether measured with `sampleDetailSize` or provided directly.

Both entries support Motion 13, 14 and 15, starting at 13.0.0, 14.0.0 and 15.0.0 respectively.

import { withHttps, withTrailingSlash } from 'ufo'

export function siteOrigin(url?: string) {
  return withTrailingSlash(withHttps(url || 'taffine.cairntale.com'))
}

export const pages = {
  '/': [
    'Elastic UI transitions for React',
    'A little sugar, a lot of math. Turn a swatch into a color picker or a button into a form. Taffine animates size and content together in React.',
  ],
  '/playground': [
    'Playground',
    'How much bounce is just right? Try it on a button, a form or a tracking card. Tune the motion, then copy the code.',
  ],
  '/references': [
    'References',
    'Start with the React component or build your own with the headless API. Explore props, callbacks and the math behind the motion.',
  ],
}

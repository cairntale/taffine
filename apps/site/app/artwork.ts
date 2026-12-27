import type { Img } from 'vite-imagetools'
import stripe from './assets/kinetic-stripe.png?w=100;165;200;330;473&format=webp&quality=90&as=img'
import wrap from './assets/kinetic-wrap.png?w=125;170;254;340;490&format=webp&quality=90&as=img'

function imageProps({ src, srcset, w, h }: Img) {
  return { src, srcSet: srcset, width: w, height: h }
}

export const kineticStripe = imageProps(stripe)
export const kineticWrap = imageProps(wrap)

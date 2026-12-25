import { easeOutExpo, easeOutQuint } from 'css-in-js-easing';
import type { TokenValues } from './types';

const easingValues: TokenValues<'easings'> = {
  easeOutExpo: { value: easeOutExpo },
  easeOutQuint: { value: easeOutQuint },
};

export default easingValues;

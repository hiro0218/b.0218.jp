import { defineKeyframes } from '@pandacss/dev';

export const keyframes = defineKeyframes({
  scrollProgress: {
    '0%': { transform: 'scaleX(0)' },
    '100%': { transform: 'scaleX(1)' },
  },
  floatingFade: {
    '0%': { transform: 'translateY(0)', opacity: '1' },
    '50%': { transform: 'translateY(-50%)', opacity: '0' },
    '50.1%': { transform: 'translateY(80%)', opacity: '0' },
    '100%': { transform: 'translateY(0)', opacity: '1' },
  },
});

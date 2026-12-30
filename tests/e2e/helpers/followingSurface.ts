import type { Locator, Page } from '@playwright/test';

type SurfaceSample = { left: number; top: number; isShown: boolean };
type SamplingWindow = Window & { surfaceSamples?: Promise<SurfaceSample[]> };

/** 追随の面（container の ::after）の位置と表示を、描画のたびに samplingMs の間だけ記録し始める */
export async function startRecordingSurface(container: Locator, samplingMs: number) {
  await container.evaluate((element, durationMs) => {
    (window as SamplingWindow).surfaceSamples = new Promise((resolve) => {
      const samples: SurfaceSample[] = [];
      const startedAt = performance.now();
      const sample = () => {
        const style = getComputedStyle(element, '::after');
        samples.push({
          left: Math.round(Number.parseFloat(style.left)),
          top: Math.round(Number.parseFloat(style.top)),
          isShown: style.display !== 'none',
        });
        if (performance.now() - startedAt > durationMs) {
          resolve(samples);
          return;
        }
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
  }, samplingMs);
}

export function readRecordedSamples(page: Page) {
  return page.evaluate(() => (window as SamplingWindow).surfaceSamples ?? Promise.resolve([]));
}

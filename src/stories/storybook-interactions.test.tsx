import { composeStories, setProjectAnnotations } from '@storybook/react';
import { cleanup, render } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, describe, it } from 'vitest';

import preview from '../../.storybook/preview';

setProjectAnnotations(preview);

type StoryFileModule = Parameters<typeof composeStories>[0];

type PlayableStory = ComponentType & {
  play?: (context: { canvasElement: HTMLElement }) => Promise<void> | void;
};

// Next.js の ImportMeta.glob 型定義はジェネリックを取らないため、型引数指定ではなくキャストで型を付ける。
const storyModules = import.meta.glob('../components/UI/**/*.stories.tsx', { eager: true }) as Record<
  string,
  StoryFileModule
>;

const STORY_PATH_PATTERN = /UI\/(.+)\.stories\.tsx$/;

afterEach(cleanup);

describe('story の play を jsdom で実行する', () => {
  for (const [filePath, storyModule] of Object.entries(storyModules)) {
    const match = filePath.match(STORY_PATH_PATTERN);
    if (!match?.[1]) {
      throw new Error(`Unexpected story path: ${filePath}`);
    }
    const label = match[1];
    const composed = composeStories(storyModule);

    for (const [storyName, StoryFn] of Object.entries(composed)) {
      const Story = StoryFn as PlayableStory;
      const { play } = Story;
      if (typeof play !== 'function') continue;

      // oxlint-disable-next-line vitest/expect-expect -- 検証は story の play の中にある。play を持つ story だけをテストにしている
      it(`${label}/${storyName}`, async () => {
        const { container } = render(<Story />);
        await play({ canvasElement: container });
      });
    }
  }
});

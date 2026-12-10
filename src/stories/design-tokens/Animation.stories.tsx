import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';

import { Cluster } from '@/components/UI/Layout/Cluster';
import { Stack } from '@/components/UI/Layout/Stack';
import { toKebab } from '@/stories/_internal/utils';
import { keyframes } from '@/ui/styled/theme/keyframes';
import durationValues from '@/ui/styled/theme/tokens/durations';
import easingValues from '@/ui/styled/theme/tokens/easings';

const meta: Meta = {
  title: 'Design Tokens/Animation',
  tags: ['!manifest'],
  parameters: {
    docs: {
      description: {
        component:
          'モーション関連トークン（easing / duration / keyframe）。UI トランジションを新規に決めるときに、既存トークンで意図に届くかをここで動かして判断する。',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

const EASINGS = Object.keys(easingValues).map((name) => ({
  name,
  variable: `--easings-${toKebab(name)}`,
}));

const DURATIONS = Object.entries(durationValues).map(([name, def]) => ({
  name,
  variable: `--durations-${name}`,
  value: def.value as string,
}));

const KEYFRAMES = Object.keys(keyframes);

const EasingDemo = ({ name, variable }: { name: string; variable: string }) => {
  const [active, setActive] = useState(false);

  return (
    <Stack gap={100}>
      <Stack align="center" direction="horizontal" gap={100}>
        <span>{name}</span>
        <code>{variable}</code>
        <button
          onClick={() => setActive((prev) => !prev)}
          style={{ padding: 'var(--spacing-100) var(--spacing-300)' }}
          type="button"
        >
          {active ? 'Reset' : 'Play'}
        </button>
      </Stack>
      <div
        style={{
          position: 'relative',
          height: '2.5rem',
          overflow: 'hidden',
          borderRadius: 'var(--radii-sm)',
          backgroundColor: 'var(--colors-gray-100)',
          containerType: 'inline-size',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: '4px',
            left: '4px',
            width: '2rem',
            height: '2rem',
            borderRadius: 'var(--radii-sm)',
            backgroundColor: 'var(--colors-blue-600)',
            transform: active ? 'translateX(calc(100cqi - 2.5rem - 4px))' : 'translateX(0)',
            transition: `transform 0.6s var(${variable})`,
            willChange: 'transform',
          }}
        />
      </div>
    </Stack>
  );
};

const DurationBar = ({ name, variable, value }: { name: string; variable: string; value: string }) => (
  <Stack align="center" direction="horizontal" gap={300}>
    <div style={{ width: '80px', textAlign: 'right', flexShrink: 0 }}>
      <div>{name}</div>
    </div>
    <div
      style={{
        height: '1.5rem',
        width: `${parseFloat(value) * 500}px`,
        backgroundColor: 'var(--colors-green-600)',
        borderRadius: 'var(--radii-sm)',
        minWidth: '20px',
      }}
    />
    <code>
      {variable} = {value}
    </code>
  </Stack>
);

const KeyframeDemo = ({ name }: { name: string }) => {
  const [playing, setPlaying] = useState(false);

  return (
    <Stack align="center" gap={100} style={{ minWidth: '120px' }}>
      <div
        onAnimationEnd={() => setPlaying(false)}
        style={{
          width: '3rem',
          height: '3rem',
          borderRadius: 'var(--radii-sm)',
          backgroundColor: 'var(--colors-accent-600)',
          animation: playing ? `${name} 0.8s ease forwards` : 'none',
        }}
      />
      <code>{name}</code>
      <button
        disabled={playing}
        onClick={() => setPlaying(true)}
        style={{ padding: 'var(--spacing-100) var(--spacing-300)' }}
        type="button"
      >
        Play
      </button>
    </Stack>
  );
};

/**
 * イージング曲線を実際の移動アニメーションで比較する標本。曲線の感触の違いを目で確認したい場面で使う。
 *
 * @summary Easings 比較
 */
export const Easings: Story = {
  name: 'イージング（Easings）',
  render: () => (
    <Stack gap={300}>
      {EASINGS.map((e) => (
        <EasingDemo key={e.name} name={e.name} variable={e.variable} />
      ))}
    </Stack>
  ),
};

/**
 * 各 duration トークンの長さを横バーの幅として並べた標本。連続した time scale での相対感を把握したい場面で使う。
 *
 * @summary Durations 比較
 */
export const Durations: Story = {
  name: '再生時間（Durations）',
  render: () => (
    <Stack gap={100}>
      {DURATIONS.map((d) => (
        <DurationBar key={d.name} name={d.name} value={d.value} variable={d.variable} />
      ))}
    </Stack>
  ),
};

/**
 * キーフレームを Play ボタンで実行する標本。トースト・モーダル・スピナーなど、既存アニメーション資産の挙動確認に使う。
 *
 * @summary Keyframes 一覧
 */
export const Keyframes: Story = {
  name: 'キーフレーム（Keyframes）',
  render: () => (
    <Cluster gap={400}>
      {KEYFRAMES.map((k) => (
        <KeyframeDemo key={k} name={k} />
      ))}
    </Cluster>
  ),
};

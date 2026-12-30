import type { CSSProperties, ReactNode } from 'react';

import { css } from '@/ui/styled';

type StorySurfaceLayout = 'centered' | 'fullscreen' | 'padded';

type SpecimenHeaderProps = {
  componentTitle: string;
  storyName: string;
  layout: StorySurfaceLayout;
  storyId?: string;
};

const KNOWN_LAYOUTS: readonly StorySurfaceLayout[] = ['centered', 'fullscreen', 'padded'];

export function normalizeLayout(value: unknown): StorySurfaceLayout {
  return KNOWN_LAYOUTS.find((known) => known === value) ?? 'padded';
}

export const storySurfaceClass = css`
  font-family: var(--fonts-family-sans-serif);
  /* stylelint-disable-next-line declaration-property-value-disallowed-list -- 未移行の gray-1000 の文字色（tokens.md の「色の運用」）。gray-900 にすると見た目が変わるので、移行するまで残す */
  color: var(--colors-gray-1000);
  background-color: var(--colors-body-background);

  & h2 {
    margin: 0;
    font-size: var(--font-sizes-h4);
    /* stylelint-disable-next-line declaration-property-value-disallowed-list -- Storybook の見本の枠の見出しで、サイトの Display ではない。900 の例外かは未判定 */
    font-weight: var(--font-weights-bolder);
    line-height: var(--line-heights-sm);
  }

  & h3 {
    margin: 0;
    font-size: var(--font-sizes-h6);
    font-weight: var(--font-weights-bold);
    line-height: var(--line-heights-sm);
  }
`;

const specimenMetaClass = css`
  font-family: var(--fonts-family-monospace);
  font-size: var(--font-sizes-xs);
  line-height: var(--line-heights-xs);
  color: var(--colors-gray-800);
  text-transform: lowercase;
  letter-spacing: var(--letter-spacings-sm);
`;

const specimenStoryNameStyle: CSSProperties = {
  margin: 0,
  fontSize: 'var(--font-sizes-md)',
  fontWeight: 'var(--font-weights-bolder)',
  letterSpacing: 'var(--letter-spacings-sm)',
  color: 'var(--colors-gray-1000)',
  textTransform: 'none',
};

const specimenComponentNameStyle: CSSProperties = {
  color: 'var(--colors-gray-1000)',
  textTransform: 'none',
};

const specimenMetaRowStyle: CSSProperties = {
  margin: 0,
  display: 'flex',
  gap: '0.75ch',
  alignItems: 'center',
  flexWrap: 'wrap',
};

export function getStorybookSurfaceStyle(layout: StorySurfaceLayout): CSSProperties {
  if (layout === 'fullscreen') {
    return { minBlockSize: '100vh', padding: 0 };
  }
  return {
    minBlockSize: '100vh',
    padding: 'var(--spacing-500)',
    display: 'grid',
    gridTemplateRows: 'auto 1fr auto',
  };
}

export function StoryCenteredFrame({ children }: { children: ReactNode }) {
  return <div style={{ display: 'grid', placeItems: 'center' }}>{children}</div>;
}

export function StorySpecimenHeader({ componentTitle, storyName, layout, storyId }: SpecimenHeaderProps) {
  if (layout === 'fullscreen') return null;

  const [scope, ...rest] = componentTitle.split('/');
  const component = rest.join(' / ');
  const storyExportId = storyId?.includes('--') ? storyId.split('--').at(-1) : undefined;

  return (
    <div
      style={{
        display: 'grid',
        gap: 'var(--spacing-100)',
        paddingBlockEnd: 'var(--spacing-300)',
        marginBlockEnd: 'var(--spacing-400)',
        borderBlockEnd: '1px solid var(--colors-gray-300)',
      }}
    >
      <p className={specimenMetaClass} style={specimenMetaRowStyle}>
        <span>{scope.toLowerCase()}</span>
        {component ? (
          <>
            <span aria-hidden="true">/</span>
            <span style={specimenComponentNameStyle}>{component}</span>
          </>
        ) : null}
        {storyExportId ? (
          <>
            <span aria-hidden="true">/</span>
            <span>{storyExportId}</span>
          </>
        ) : null}
      </p>
      <p style={specimenStoryNameStyle}>{storyName}</p>
    </div>
  );
}

export function StorySpecimenFooter({ layout }: { layout: StorySurfaceLayout }) {
  if (layout === 'fullscreen') return null;

  return (
    <p
      className={specimenMetaClass}
      style={{
        ...specimenMetaRowStyle,
        marginBlockStart: 'var(--spacing-500)',
        paddingBlockStart: 'var(--spacing-300)',
        borderBlockStart: '1px solid var(--colors-gray-200)',
      }}
    >
      <span>layout</span>
      <span aria-hidden="true">·</span>
      <span style={specimenComponentNameStyle}>{layout}</span>
    </p>
  );
}

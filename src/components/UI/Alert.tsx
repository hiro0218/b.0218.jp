import { InfoIcon } from '@phosphor-icons/react/dist/ssr/Info';
import { LightbulbIcon } from '@phosphor-icons/react/dist/ssr/Lightbulb';
import { WarningIcon } from '@phosphor-icons/react/dist/ssr/Warning';
import { WarningCircleIcon } from '@phosphor-icons/react/dist/ssr/WarningCircle';
import { WarningOctagonIcon } from '@phosphor-icons/react/dist/ssr/WarningOctagon';
import { css } from '@/ui/styled';

export type AlertType = 'note' | 'tip' | 'important' | 'warning' | 'caution';

type Props = {
  type: AlertType;
  html: string;
  hideLabel?: boolean;
};

const ALERTS = {
  note: { icon: <InfoIcon aria-hidden="true" />, label: 'Note', role: 'note' },
  tip: { icon: <LightbulbIcon aria-hidden="true" />, label: 'Tip', role: 'note' },
  important: { icon: <WarningCircleIcon aria-hidden="true" />, label: 'Important', role: 'note' },
  warning: { icon: <WarningIcon aria-hidden="true" />, label: 'Warning', role: 'alert' },
  caution: { icon: <WarningOctagonIcon aria-hidden="true" />, label: 'Caution', role: 'alert' },
} satisfies Record<AlertType, { icon: React.ReactNode; label: string; role: 'note' | 'alert' }>;

/**
 * 記事内で注意事項や補足情報を強調表示するアラートボックス。
 * GitHub Flavored Markdown の blockquote alert 構文に対応する。
 * @summary 注意事項・補足情報の強調表示ボックス
 */
export function Alert({ type, html, hideLabel }: Props) {
  const { icon, label, role } = ALERTS[type];
  const name = `${label} alert`;
  const body = (
    <>
      {icon}
      {!hideLabel && <span className={labelStyle}>{label}</span>}
      <div className={contentStyle} dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );

  // aside にしない。aside は role="alert" を許さない（ARIA in HTML）。
  // role を式（role={...}）で渡さない。markuplint が式を評価せず generic とみなし、aria-label を禁じるため
  if (role === 'alert') {
    return (
      <div aria-label={name} className={containerStyle} data-alert-type={type} role="alert">
        {body}
      </div>
    );
  }
  return (
    <div aria-label={name} className={containerStyle} data-alert-type={type} role="note">
      {body}
    </div>
  );
}

// 行の高さを記事本文の倍率（2 倍 = 28）から引き継がない。14px の文字には sm（縦グリッドで 24）が合うため
const containerStyle = css`
  display: grid;
  /* 1fr だけにしない。列の下限が中身の最小幅になり、overflow-wrap: break-word のリンクの長い URL が、列と画面の幅を押し広げるため */
  grid-template-columns: var(--sizes-icon-xs) minmax(0, 1fr);
  row-gap: var(--spacing-75);
  column-gap: var(--spacing-200);
  align-items: flex-start;
  padding: var(--spacing-300);
  font-size: var(--font-sizes-sm);
  line-height: var(--grid-line-height-sm);
  color: var(--alert-color);
  background-color: var(--alert-background);
  border-radius: var(--radii-md);
  /* stylelint-disable-next-line declaration-property-value-allowed-list -- 未移行の影・枠線（principles.md の「線と面」）。外すと見た目が変わるので、移行するまで残す */
  box-shadow: inset 0 0 0 var(--border-widths-thin) var(--alert-border);

  ::selection {
    background-color: hwb(from var(--alert-color) h w b / 0.1);
  }

  & > :where(*) {
    margin: 0;
  }

  & > svg {
    width: var(--sizes-icon-xs);
    height: var(--sizes-icon-xs);
    min-height: 1lh;
  }

  &[data-alert-type='note'] {
    --alert-border: var(--colors-blue-400);
    --alert-color: var(--colors-blue-900);
    --alert-background: var(--colors-blue-100);
  }

  &[data-alert-type='tip'] {
    --alert-border: var(--colors-green-400);
    --alert-color: var(--colors-green-900);
    --alert-background: var(--colors-green-100);
  }

  &[data-alert-type='important'] {
    --alert-border: var(--colors-purple-400);
    --alert-color: var(--colors-purple-900);
    --alert-background: var(--colors-purple-100);
  }

  &[data-alert-type='warning'] {
    --alert-border: var(--colors-yellow-400);
    --alert-color: var(--colors-yellow-1000);
    --alert-background: var(--colors-yellow-100);
  }

  &[data-alert-type='caution'] {
    --alert-border: var(--colors-red-400);
    --alert-color: var(--colors-red-900);
    --alert-background: var(--colors-red-100);
  }

  a {
    &:hover {
      text-decoration: underline;
    }
  }
`;

const labelStyle = css`
  font-weight: var(--font-weights-bold);
`;

const contentStyle = css`
  grid-column-start: 2;
`;

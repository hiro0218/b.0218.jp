import { InfoIcon, LightbulbIcon, WarningCircleIcon, WarningIcon, WarningOctagonIcon } from '@phosphor-icons/react/ssr';
import { css } from '@/ui/styled';

export type AlertType = 'note' | 'tip' | 'important' | 'warning' | 'caution';

type Props = {
  /** アラートの種類。重要度と視覚表現が変わる */
  type: AlertType;
  html: string;
  /** ラベル（Note, Warning 等）を非表示にする */
  hideLabel?: boolean;
};

const ALERT_ICONS: Record<AlertType, React.ReactNode> = {
  note: <InfoIcon aria-hidden="true" />,
  tip: <LightbulbIcon aria-hidden="true" />,
  important: <WarningCircleIcon aria-hidden="true" />,
  warning: <WarningIcon aria-hidden="true" />,
  caution: <WarningOctagonIcon aria-hidden="true" />,
};

const ALERT_LABELS: Record<AlertType, string> = {
  note: 'Note',
  tip: 'Tip',
  important: 'Important',
  warning: 'Warning',
  caution: 'Caution',
};

const ALERT_ROLES: Record<AlertType, 'note' | 'alert'> = {
  note: 'note',
  tip: 'note',
  important: 'note',
  warning: 'alert',
  caution: 'alert',
};

/**
 * 記事内で注意事項や補足情報を強調表示するアラートボックス。
 * GitHub Flavored Markdown の blockquote alert 構文に対応する。
 * @summary 注意事項・補足情報の強調表示ボックス
 */
export function Alert({ type, html, hideLabel = false }: Props) {
  const icon = ALERT_ICONS[type];
  const label = ALERT_LABELS[type];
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
  if (ALERT_ROLES[type] === 'alert') {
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
  grid-template-columns: var(--sizes-icon-xs) 1fr;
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

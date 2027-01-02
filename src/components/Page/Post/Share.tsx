'use client';

import { LinkIcon } from '@phosphor-icons/react/dist/csr/Link';
import { ShareNetworkIcon } from '@phosphor-icons/react/dist/csr/ShareNetwork';
import { XLogoIcon } from '@phosphor-icons/react/dist/csr/XLogo';

import { useId, useSyncExternalStore } from 'react';
import { CopyFeedbackIcon } from '@/components/UI/CopyFeedbackIcon';
import { IconButton } from '@/components/UI/IconButton';
import { IconLink } from '@/components/UI/IconLink';
import { Stack } from '@/components/UI/Layout/Stack';
import { Toast, useToast } from '@/components/UI/Toast';
import { X_ACCOUNT } from '@/constants';
import { useClipboardCopy } from '@/hooks/useClipboardCopy';
import { Hatenabookmark } from '@/ui/icons/Hatenabookmark';
import { ICON_SIZE_SM } from '@/ui/iconSizes';
import { css, styled } from '@/ui/styled';

interface Props {
  title: string;
  url: string;
}

// React Compiler との互換性のため、subscribe 関数を外部で定義
const emptySubscribe = () => () => {};
const getNavigatorShareSnapshot = () => typeof navigator !== 'undefined' && !!navigator.share;
// サーバーと、ハイドレーションの最初の描画では false（未対応）を返さない。対応か未対応かをまだ読めず、未対応として何も出さないと、対応ブラウザで後からボタンが増えるため
const getServerSnapshot = () => null;

export function PostShare({ title, url }: Props) {
  const labelledbyId = useId();
  const { showToast, hideToast, message, isVisible } = useToast('記事のURLをコピーしました');

  return (
    <aside aria-labelledby={labelledbyId}>
      <h2 className="sr-only" id={labelledbyId}>
        このページを共有する
      </h2>
      <Controls>
        <Stack className={insetStyle} direction="horizontal" gap={100}>
          <IconLink
            aria-label="Xでポスト"
            as="externalLink"
            href={`https://x.com/intent/tweet?url=${url}&text=${encodeURIComponent(title)}&via=${X_ACCOUNT}`}
            tooltip="Xでポスト"
          >
            <XLogoIcon height={ICON_SIZE_SM} width={ICON_SIZE_SM} />
          </IconLink>
          <IconLink
            aria-label="はてなブックマークでブックマーク"
            as="externalLink"
            href={`https://b.hatena.ne.jp/entry/panel/?url=${url}`}
            tooltip="はてなブックマークでブックマーク"
          >
            <Hatenabookmark height={ICON_SIZE_SM} width={ICON_SIZE_SM} />
          </IconLink>
          <CopyPermalinkButton onResult={showToast} url={url} />
          <WebShareButton title={title} url={url} />
        </Stack>
        {/* この空の要素を消さない。サイト全体で読み込む Google の publisher.js が、この要素をボタンに置き換えるため */}
        <div {...{ 'google-add-preferred-source-btn': '' }} className={googleButtonStyle} data-lang="ja"></div>
      </Controls>
      <Toast isVisible={isVisible} message={message} onHideToast={hideToast} />
    </aside>
  );
}

function WebShareButton({ title, url }: Props) {
  const isShareSupported = useSyncExternalStore<boolean | null>(
    emptySubscribe,
    getNavigatorShareSnapshot,
    getServerSnapshot,
  );
  const label = '共有メニューを開く';

  // 対応を読めるまで、何も出さずに待たない。後からボタンが増えると、幅によっては Google のボタンが次の行へ落ち、下の本文が押し下げられるため
  if (isShareSupported === null) {
    return <span aria-hidden="true" className={placeholderStyle} />;
  }

  // 未対応のブラウザで、無効のボタンを残さない。読み手には有効にする手段が無く、押せない理由も画面から分からないため
  if (!isShareSupported) {
    return null;
  }

  const onClick = () => {
    navigator.share({ title, url, text: title }).catch((error: unknown) => {
      if (error instanceof Error && error.name !== 'AbortError') {
        console.error('Error sharing:', error);
      }
    });
  };

  return (
    <IconButton aria-label={label} onClick={onClick} tooltip={label}>
      <ShareNetworkIcon height={ICON_SIZE_SM} width={ICON_SIZE_SM} />
    </IconButton>
  );
}

/** onResult は、トーストに出すメッセージで呼ぶ。undefined は useToast の初期のメッセージを指す */
function CopyPermalinkButton({ url, onResult }: { url: string; onResult: (message?: string) => void }) {
  const { state, label, copy } = useClipboardCopy('ページのURLをコピー');

  const onClick = async () => {
    const result = await copy(url);
    if (!result) return;

    switch (result.status) {
      case 'copied':
        onResult();
        break;
      case 'failed':
        console.error('[PostShare] Failed to copy text:', result.error);
        onResult(result.label);
        break;
      default:
        result satisfies never;
    }
  };

  return (
    <IconButton aria-label={label} disabled={state === 'unsupported'} onClick={onClick} tooltip={label}>
      <CopyFeedbackIcon idleIcon={<LinkIcon height={ICON_SIZE_SM} width={ICON_SIZE_SM} />} state={state} />
    </IconButton>
  );
}

const Controls = styled.div`
  display: flex;
  flex-wrap: wrap;
  row-gap: var(--spacing-100);
  column-gap: var(--spacing-300);
  align-items: center;
`;

// アイコンと文字の端をそろえるために、ボタンは縮めない。押せる大きさが足りなくなるため。
// insetStyle を Controls に付けない。面のある Google のボタンまで文字の端より左（10px）へ出て、前後の間隔も食うため
const insetStyle = css`
  margin: calc((var(--sizes-touch-target) - var(--sizes-icon-sm)) / -2);
`;

const placeholderStyle = css`
  width: var(--sizes-touch-target);
  height: var(--sizes-touch-target);
`;

// ボタンが入るまで空のままにしない。publisher.js が後から幅 253.5px・高さ 40px のボタンを入れると、折り返しと行の高さが変わり、下の本文が押し下げられるため
// 中のボタンを枠の中央に寄せない。枠より幅の狭いボタンだけが、本文と共有のアイコンの左端から外れるため。
// display は足さない。publisher.js が枠を flex にして中央へ寄せるので、寄せる向きだけを上書きするため
const googleButtonStyle = css`
  justify-content: flex-start;
  min-width: 254px;
  min-height: 40px;
`;

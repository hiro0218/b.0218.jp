import { css } from '@/ui/styled';

/**
 * 新しいタブで開くリンクの後ろに ↗ を付ける。記事本文のリンクには post-content/index.css が同じ印を付ける。
 * カード型の LinkPreview には付けない。枠で囲んだカードにリンク先のドメインを出していて、印が無くても外部リンクだと分かるため。
 * 間隔は `--external-link-mark-gap` で変える。使う側の `&::after` で margin-left を上書きすると、勝ち負けが CSS の出力順で決まるため。
 * line-height は持たない。flex の子の ::after は block になり、行の高さが部品の高さに効くので、使う側が決める。
 */
export const externalLinkMark = css`
  &::after {
    display: inline-block;
    margin-left: var(--external-link-mark-gap, 0.15em);
    vertical-align: middle;
    content: '↗';
  }
`;

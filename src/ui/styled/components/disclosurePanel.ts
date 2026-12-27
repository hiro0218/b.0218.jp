import { css } from '@/ui/styled';

/**
 * ボタンで開閉するパネル（useDisclosure）に付ける。開くときは薄く小さい姿から現れ、閉じるときはその姿へ戻ってから消える。
 * - 閉じている間は `inert` を付ける。付け忘れたパネルは閉じない
 * - 狭い画面幅だけで開閉するパネルは、サーバーで `inert` を付けられない。JavaScript が動くまでの間は、付ける側の CSS で隠す
 * - `data-expanded` に開閉の真偽を渡すと、開閉が動く。属性ごと外している間は、動かずに切り替わる（まだ開いていないときや、常に見せる画面幅のとき）
 * - 長さと緩急は、`transition` を書き直さず、`--disclosure-panel-transition: var(--transition-slow)` の形で変える。縮む基準点は `transform-origin` で変える
 */
export const disclosurePanel = css`
  /* keyframes で開閉しない。開く途中に閉じると、最初のフレームへ跳んでから閉じるため。
     Firefox は display の遷移に未対応で、閉じるときは動かずに消える */
  &[data-expanded='true'],
  &[data-expanded='false'] {
    --disclosure-panel-closed-scale: 0.95;

    transition:
      opacity var(--disclosure-panel-transition, var(--transition-normal)),
      scale var(--disclosure-panel-transition, var(--transition-normal)),
      display var(--disclosure-panel-transition, var(--transition-normal));
    transition-behavior: allow-discrete;

    @media (prefers-reduced-motion: reduce) {
      --disclosure-panel-closed-scale: 1;

      transition-property: opacity, display;
    }

    /* 開いた姿の opacity・scale・display を、これと並べて宣言しない。@starting-style や、付ける側の display（flex など）と同じ詳細度になり、
       どちらが勝つかが CSS の出力順で決まるため */
    @starting-style {
      opacity: 0;
      scale: var(--disclosure-panel-closed-scale);
    }
  }

  /* transform で縮めない。付ける側が位置の指定などに使う transform と、同じ property を取り合うため。
     [data-expanded='false'] で隠さない。inert を付け忘れたパネルも閉じて見え、閉じる動きの間に中の項目へ焦点が入ることに気づけないため。
     visibility で隠さない。Chrome はボックスが残る限り、position-try-fallbacks で選んだ向きを次に開くときまで覚えているため */
  &[inert] {
    display: none;
    opacity: 0;
    scale: var(--disclosure-panel-closed-scale);
  }
`;

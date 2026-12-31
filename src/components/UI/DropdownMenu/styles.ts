import { css, styled } from '@/ui/styled';

// @supports の条件を、Root・triggerAnchorStyle・Content の 3 か所のうち 1 つだけ変えない。3 つが同時に有効になる前提のため、
// 一部だけ有効なブラウザでは、アンカー名・有効範囲・配置が食い違う
export const Root = styled.div`
  position: relative;
  display: flex;

  /* 同じページに複数のドロップダウンがあっても、各パネルが自分のトリガーだけを基準にするようアンカー名の有効範囲を閉じる */
  @supports (anchor-scope: --dropdown-trigger) and (position-anchor: --dropdown-trigger) and (position-area: bottom) and
    (position-try-fallbacks: flip-inline) {
    anchor-scope: --dropdown-trigger;
  }
`;

export const triggerAnchorStyle = css`
  @supports (anchor-scope: --dropdown-trigger) and (position-anchor: --dropdown-trigger) and (position-area: bottom) and
    (position-try-fallbacks: flip-inline) {
    anchor-name: --dropdown-trigger;
  }
`;

export const Content = styled.div`
  position: absolute;
  top: 100%;
  right: 0;
  z-index: var(--z-index-base);

  /* 面・角・余白・項目の指定を、ヘッダーの開いたナビ（App/Header/Navigation.tsx の Nav）と片方だけ変えない。
     同じ見た目のパネルとしてそろえている（tests/e2e/specs/menuPanelParity.spec.ts が確かめる） */
  --dropdown-item-gap: var(--spacing-75);
  display: flex;
  flex-direction: column;
  gap: var(--dropdown-item-gap);
  min-width: max-content;
  height: fit-content;
  padding: var(--spacing-100);

  /* トリガーとの間隔を top で空けない。上下に反転したとき、下側にしか空かないため */
  margin-block: var(--spacing-200);
  background-color: var(--colors-gray-75);
  border-radius: var(--radii-md);

  /* transform-origin は指定しない。反転後の向きは CSS から判定できないため、向きに依存しない初期値（中央）を起点にする。 */

  &[data-align='start'] {
    right: auto;
    left: 0;
  }

  & > a {
    position: relative;
    display: flex;
    align-items: center;
    min-height: var(--control-min-size);
    padding-inline: var(--control-padding-inline);
    line-height: var(--line-heights-lg);
    border-radius: var(--radii-md);

    /* 項目の間の gap を、どの項目にも当たらない隙間のまま残さない。ポインターが通るたびに、追随の面（followingSurface）が消えて現れ直すため */
    &::before {
      position: absolute;
      inset: calc(var(--dropdown-item-gap) / -2) 0;
      content: '';
    }
  }

  /*
   * 対応ブラウザではトリガーに紐づけて viewport 基準で配置し、はみ出す場合は左右・上下を自動で反転する。
   * 未対応ブラウザは上の absolute 配置のまま。
   * position: fixed にするのは、はみ出し判定の基準（包含ブロック）を Root ではなく viewport にするため。
   */
  @supports (anchor-scope: --dropdown-trigger) and (position-anchor: --dropdown-trigger) and (position-area: bottom) and
    (position-try-fallbacks: flip-inline) {
    position: fixed;

    /* 基底の top: 100% と right: 0 より前に inset: auto を書かない。同じ詳細度のため、後ろに書いたものが勝つ */
    inset: auto;

    position-area: bottom span-left;
    position-anchor: --dropdown-trigger;
    position-try-fallbacks: flip-inline, flip-block, flip-block flip-inline;

    /* inset: auto を省かない。未対応ブラウザ向けの left: 0 が、同じ詳細度のまま残るため */
    &[data-align='start'] {
      inset: auto;
      position-area: bottom span-right;
    }
  }
`;

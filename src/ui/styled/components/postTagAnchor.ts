import { css } from '@/ui/styled';

// 既定の大きさ（min-height・padding・font-size・line-height・border-radius）をここに置かない。使う側が同じプロパティを上書きすると、勝ち負けは CSS の出力順で決まるため
export const postTagAnchor = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--colors-gray-700);
  text-align: center;

  /* リンクでないタグ（span）は、形をそろえて面だけを薄くする。面を外すとタグと分からず、リンクと同じ濃さにすると押せるタグと見分けられないため。
     文字色を gray-500 で弱めない。地の上で約 3:1 になり、4.5:1 に届かないため */
  &:is(span) {
    background-color: var(--colors-gray-a-75);
  }

  &:is(a) {
    gap: var(--spacing-100);
    background-color: var(--colors-gray-a-100);

    &:hover {
      background-image: var(--state-layer-hover);
    }

    &:active {
      background-image: var(--state-layer-active);
    }
  }
`;

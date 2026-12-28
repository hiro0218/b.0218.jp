import { css } from '@/ui/styled';

// 既定の大きさ（min-height・padding・font-size・line-height・border-radius）をここに置かない。使う側が同じプロパティを上書きすると、勝ち負けは CSS の出力順で決まるため
export const postTagAnchor = css`
  display: inline-flex;
  gap: var(--spacing-100);
  align-items: center;
  justify-content: center;
  color: var(--colors-gray-700);
  text-align: center;

  /* リンクでないタグの文字色を gray-500 で弱めない。地の上で約 3:1 になり、4.5:1 に届かないため */
  &:is(span) {
    /* 面を持たないので、左の padding を付けない。付けると、文字が上下の行の左端からずれるため。右は残し、隣のタグとの間を空ける。
       使う側の padding より詳細度が高いので、CSS の出力順に左右されない */
    padding-inline-start: 0;
  }

  /* 面はリンクにだけ付ける。リンクでないタグ（span）にも付けると、押せるタグと見分けられないため */
  &:is(a) {
    background-color: var(--colors-gray-a-100);

    /* 文字だけのタグが続くときは、右を空ける。空けないと、面の端から次の文字までが、文字だけのタグどうしの間隔より狭くなるため */
    &:has(+ span) {
      margin-inline-end: var(--spacing-100);
    }

    &:hover {
      background-color: var(--colors-gray-a-200);
    }

    &:active {
      background-color: var(--colors-gray-a-300);
    }
  }
`;

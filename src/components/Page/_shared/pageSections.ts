import { css } from '@/ui/styled';

// どちらも Stack にしない。Stack の gap は段の数値だけで、余白の役割 section（幅によって段が変わる）と title を渡せないため
export const pageSections = css`
  display: flex;
  flex-direction: column;
  gap: var(--spacing-section);
`;

export const titleSection = css`
  display: flex;
  flex-direction: column;
  gap: var(--spacing-title);
`;

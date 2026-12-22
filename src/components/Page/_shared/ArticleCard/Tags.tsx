import { styled } from '@/ui/styled';
import { postTagAnchor } from '@/ui/styled/components/postTagAnchor';

type Props = {
  tags: string[];
};

export function Tags({ tags }: Props) {
  return (
    <Root>
      {tags.map((tag) => (
        <TagItem className={postTagAnchor} key={tag}>
          {tag}
        </TagItem>
      ))}
    </Root>
  );
}

const Root = styled.div`
  display: flex;
  gap: var(--spacing-100);
  padding-top: var(--spacing-75);
  margin-top: auto;
  overflow: clip;
  mask-image: linear-gradient(to right, transparent, var(--colors-black) 0, var(--colors-black) calc(100% - 2em), transparent);

  @container (max-width: 480px) {
    display: none;
  }
`;

// 折り返しを許す postTagAnchor のままにしない。1 行に並べて端を切る列で、タグが縮んで 2 行になるため
const TagItem = styled.span`
  padding: var(--spacing-75) var(--spacing-100);
  font-size: var(--font-sizes-xs);
  line-height: var(--grid-line-height-sm);
  white-space: nowrap;
  border-radius: var(--radii-sm);

  @media not all and (--isDesktop) {
    min-height: var(--sizes-touch-target);
  }
`;

import type { Thing, WithContext } from 'schema-dts';

type StructuredDataProps = {
  data: WithContext<Thing> | WithContext<Thing>[];
};

export const StructuredData = ({ data }: StructuredDataProps) => (
  <script
    dangerouslySetInnerHTML={{
      // JSON-LD は実行スクリプトではないため native script で出し、script break-out を防ぐため < を escape する。
      __html: JSON.stringify(data).replace(/</g, '\\u003c'),
    }}
    type="application/ld+json"
  />
);

// @vitest-environment node
import { RuleTester } from 'oxlint/plugins-dev';
import plugin from './plugin.mjs';

const rule = plugin.rules['prefer-role-query'];
const filename = '/repo/src/Foo.test.tsx';
const allow = (selectors: string[], file = 'src/Foo.test.tsx') => [
  { allow: [{ file, selectors, reason: 'ロールを持たない要素' }] },
];

new RuleTester().run('local/prefer-role-query', rule, {
  valid: [
    { code: "screen.getByRole('button', { name: '送信' });", filename },
    { code: "container.querySelector('script');", filename, options: allow(['script']) },
    { code: 'document.querySelectorAll(`li`);', filename, options: allow(['li']) },
    { code: 'document.querySelector(selector);', filename, options: allow(['selector']) },
  ],
  invalid: [
    { code: "container.querySelector('img');", filename, errors: 1 },
    { code: "document.querySelectorAll('li');", filename, errors: 1 },
    { code: "screen.getByTestId('dialog');", filename, errors: 1 },
    { code: "const { queryByTestId } = render(ui); queryByTestId('alert');", filename, errors: 1 },
    { code: "await screen.findAllByTestId('item');", filename, errors: 1 },
    // 許可は file と selectors の両方が一致したときだけ効く
    { code: "container.querySelector('img');", filename, options: allow(['script']), errors: 2 },
    { code: "container.querySelector('script');", filename, options: allow(['script'], 'src/Bar.test.tsx'), errors: 1 },
    {
      code: "screen.getByRole('button');",
      filename,
      options: allow(['script']),
      errors: [{ message: 'DOM_QUERY_ALLOWANCES の "script" に当たる呼び出しが無い。oxlint.config.mts から外す' }],
    },
  ],
});

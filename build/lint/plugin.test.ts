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

const page = '/repo/src/components/Page/Foo.tsx';

new RuleTester().run('local/link-prefetch', plugin.rules['link-prefetch'], {
  valid: [
    { code: '<Link href="/archive" />', filename: page },
    { code: '<Link href="/archive" prefetch={false} />', filename: page },
    { code: '<Link href={link} prefetch={prefetch ? undefined : false} />', filename: page },
    { code: '<Link href={`#${id}`} prefetch={false} />', filename: page },
    { code: '<PostSection prefetch />', filename: page },
    { code: '<IconLink as="externalLink" href="#top" />', filename: page },
  ],
  invalid: [
    { code: '<Link href="/archive" prefetch />', filename: page, errors: 1 },
    { code: '<Link href="/archive" prefetch={true} />', filename: page, errors: 1 },
    { code: '<Link href={link} prefetch={prefetch} />', filename: page, errors: 1 },
    { code: '<Link href={link} prefetch={prefetch ? true : false} />', filename: page, errors: 1 },
    { code: '<Link href="#top" />', filename: page, errors: 1 },
    { code: '<Link href={`#${id}`} />', filename: page, errors: 1 },
    { code: '<IconLink as="link" href={`#${id}`} />', filename: page, errors: 1 },
  ],
});

new RuleTester().run('local/no-url-substring', plugin.rules['no-url-substring'], {
  valid: [
    { code: "URL.parse(url)?.hostname === 'codepen.io';", filename: page },
    { code: 'href.startsWith(`${SITE_URL}/`);', filename: page },
    { code: "href.startsWith('https://b.0218.jp/');", filename: page },
    { code: "href.startsWith('//');", filename: page },
    { code: "file.includes('posts.json');", filename: page },
    { code: 'hosts.includes(hostname);', filename: page },
  ],
  invalid: [
    { code: "src.includes('//codepen.io');", filename: page, errors: 1 },
    { code: "url.includes('webmention.io');", filename: page, errors: 1 },
    { code: "url.indexOf('https://b.0218.jp/') === 0;", filename: page, errors: 1 },
    { code: 'href.includes(SITE_URL);', filename: page, errors: 1 },
    { code: 'href.startsWith(SITE_URL);', filename: page, errors: 1 },
    { code: "href.startsWith('https://b.0218.jp');", filename: page, errors: 1 },
  ],
});

new RuleTester().run('local/tag-path', plugin.rules['tag-path'], {
  valid: [
    { code: 'const href = tagPath(name, page);', filename: page },
    { code: "const href = '/tags';", filename: page },
    { code: 'const href = `${tagPath(name)}#posts`;', filename: page },
    { code: "const isTagPage = pathname.startsWith('/tags/');", filename: page },
    { code: 'const file = `dist/tags-${name}.json`;', filename: page },
  ],
  invalid: [
    { code: 'const url = `${SITE_URL}/tags/${slug}`;', filename: page, errors: 1 },
    { code: 'const url = `/tags/${slug}/feed.xml`;', filename: page, errors: 1 },
    { code: 'const url = `${tagPermalink(name)}${pagePath}`;', filename: page, errors: 1 },
    { code: 'const url = `${tagPath(name)}/${page}`;', filename: page, errors: 1 },
    { code: "const url = '/tags/' + slug;", filename: page, errors: 1 },
    { code: "const url = SITE_URL + '/tags/' + slug;", filename: page, errors: 1 },
  ],
});

new RuleTester().run('local/post-naming', plugin.rules['post-naming'], {
  valid: [
    { code: 'const postSummary = 1;', filename: page },
    { code: 'function PostAd() {}', filename: page },
    { code: 'type PostSummary = { slug: string };', filename: page },
    { code: 'const articleRef = useRef(null);', filename: page, options: [{ allow: ['articleRef'] }] },
    // 宣言でない参照は対象にしない。schema-dts の Article のように、外部の名前を使う箇所があるため
    { code: "import type { Article } from 'schema-dts'; const data: Article = value;", filename: page },
  ],
  invalid: [
    { code: 'const articleSummary = 1;', filename: page, errors: 1 },
    { code: 'function ArticleAd() {}', filename: page, errors: 1 },
    { code: 'type ArticleSummary = { slug: string };', filename: page, errors: 1 },
    { code: 'interface ArticleProps { slug: string }', filename: page, errors: 1 },
    // 許可は名前の完全一致で効く
    { code: 'const articleRefs = [];', filename: page, options: [{ allow: ['articleRef'] }], errors: 1 },
  ],
});

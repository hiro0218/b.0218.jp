import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GFM_ALERT_CLASS_NAME,
  LINK_PREVIEW_CLASS_NAME,
  serializeAlertData,
  serializeLinkPreviewData,
} from '@/lib/domain/embeddedContent';

vi.mock('@/components/UI/Alert', () => ({
  Alert: ({ html, type }: { html: string; type: string }) => (
    <div data-alert-type={type} role="note">
      {html}
    </div>
  ),
}));

vi.mock('@/components/UI/LinkPreview', () => ({
  LinkPreview: (props: { link: string; title: string; domain: string }) => <a href={props.link}>{props.title}</a>,
}));

import { parser } from './HTMLParser';

const renderParser = (html: string) => render(<div>{parser(html)}</div>);

afterEach(() => {
  cleanup();
});

describe('parser', () => {
  it('table を div.c-table-scrollable で包む', () => {
    renderParser('<table><tbody><tr><td>cell</td></tr></tbody></table>');
    const box = screen.getByRole('region', { name: '表' });

    expect(box.classList.contains('c-table-scrollable')).toBe(true);
    expect(within(box).getByRole('table')).toBeDefined();
  });

  it('table を包む場合、箱をキーボードで焦点の入る名前つきの region にする', () => {
    renderParser('<table><tbody><tr><td>cell</td></tr></tbody></table>');
    const box = screen.getByRole('region', { name: '表' });

    expect(box.classList.contains('c-table-scrollable')).toBe(true);
    expect(box.getAttribute('tabindex')).toBe('0');
  });

  it('tabindex の無い pre（言語指定なしのコード）を変換する場合、tabindex=0 を付ける', () => {
    const { container } = renderParser('<pre><code>plain</code></pre>');

    expect(container.querySelector('pre')?.getAttribute('tabindex')).toBe('0');
  });

  it('サイト内のリンクは、href と、ネストした要素を含む子要素を保って描画する', () => {
    renderParser('<a href="/post.html"><strong>強調</strong>後</a>');
    const anchor = screen.getByRole('link', { name: '強調後' });
    expect(anchor.getAttribute('href')).toBe('/post.html');
    expect(within(anchor).getByRole('strong').textContent).toBe('強調');
  });

  it.each(['https://codepen.io/foo/embed/x', '//codepen.io/foo/embed/x'])(
    'iframe の src が CodePen(%s)の場合、代替テキストを CodePen に書き換える',
    (src) => {
      renderParser(`<iframe src="${src}" title="t">See the Pen &#x3C;a>title&#x3C;/a></iframe>`);

      expect(screen.getByTitle('t').textContent).toBe('CodePen');
    },
  );

  it.each(['https://codepen.io.example.com/embed/x', 'https://example.com/?url=//codepen.io/foo'])(
    'iframe の src が CodePen の URL を含むだけの別の URL(%s)の場合、代替テキストを書き換えない',
    (src) => {
      renderParser(`<iframe src="${src}" title="t">元の文</iframe>`);

      expect(screen.getByTitle('t').textContent).toBe('元の文');
    },
  );
});

describe('Alert ハンドラ', () => {
  it('rehypeGfmAlert が出力する <script class="gfm-alert"> から Alert を描画する', () => {
    const json = serializeAlertData({ type: 'note', text: 'note body' });
    const { container } = renderParser(
      `<script class="${GFM_ALERT_CLASS_NAME}" type="application/json">${json}</script>`,
    );

    const alert = screen.getByRole('note');
    expect(alert.dataset.alertType).toBe('note');
    expect(alert.textContent).toBe('note body');
    expect(container.querySelector('script.gfm-alert')).toBeNull();
  });

  it('class="gfm-alert" と有効な JSON で Alert を描画し元の div を消す', () => {
    const json = serializeAlertData({ type: 'warning', text: 'warn body' });
    const { container } = renderParser(`<div class="${GFM_ALERT_CLASS_NAME}">${json}</div>`);

    const alert = screen.getByRole('note');
    expect(alert.dataset.alertType).toBe('warning');
    expect(alert.textContent).toBe('warn body');
    expect(container.querySelector('.gfm-alert')).toBeNull();
  });

  it('JSON が壊れている場合は元の div を残さない', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = renderParser(`<div class="${GFM_ALERT_CLASS_NAME}">not-json</div>`);
    expect(screen.queryByRole('note')).toBeNull();
    expect(container.querySelector('.gfm-alert')).toBeNull();
  });
});

describe('LinkPreview ハンドラ', () => {
  it('rehype0218 が出力する <script class="link-preview"> から LinkPreview を描画する', () => {
    const json = serializeLinkPreviewData({
      link: 'https://example.com',
      card: 'summary',
      thumbnail: 'thumb.png',
      title: 'Script-form Example',
      description: 'desc',
      domain: 'example.com',
    });
    const { container } = renderParser(
      `<script class="${LINK_PREVIEW_CLASS_NAME}" type="application/json">${json}</script>`,
    );

    const preview = screen.getByRole('link', { name: 'Script-form Example' });
    expect(preview.getAttribute('href')).toBe('https://example.com');
    expect(container.querySelector('script.link-preview')).toBeNull();
  });

  it('class="link-preview" と有効な JSON で LinkPreview を描画し元の div を消す', () => {
    const json = serializeLinkPreviewData({
      link: 'https://example.com',
      card: 'card.png',
      thumbnail: 'thumb.png',
      title: 'Example',
      description: 'desc',
      domain: 'example.com',
    });
    const { container } = renderParser(`<div class="${LINK_PREVIEW_CLASS_NAME}">${json}</div>`);

    const preview = screen.getByRole('link', { name: 'Example' });
    expect(preview.getAttribute('href')).toBe('https://example.com');
    expect(container.querySelector('.link-preview')).toBeNull();
  });

  it('リンク先に OGP 画像が無い場合、リンクを本文に残す', () => {
    const json = serializeLinkPreviewData({
      link: 'https://example.com/no-image',
      card: 'summary',
      thumbnail: undefined,
      title: 'No Image',
      description: '',
      domain: 'example.com',
    });
    renderParser(`<script class="${LINK_PREVIEW_CLASS_NAME}" type="application/json">${json}</script>`);

    expect(screen.getByRole('link', { name: 'No Image' }).getAttribute('href')).toBe('https://example.com/no-image');
  });

  it('JSON が壊れている場合は元の div を残さない', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = renderParser(`<div class="${LINK_PREVIEW_CLASS_NAME}">not-json</div>`);
    expect(screen.queryByRole('link')).toBeNull();
    expect(container.querySelector('.link-preview')).toBeNull();
  });
});

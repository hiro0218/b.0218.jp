import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import matter from 'gray-matter';
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants';

import { isObject } from '@/lib/utils/isObject';
import { METRICS } from '../../scripts/cwv-summary';
import { listFiles, readRepoFile as read, ROOT } from './repoFiles';

const RULES_DIR = '.claude/rules';
const ALWAYS = `${RULES_DIR}/always.md`;
const INSTRUCTIONS = '.github/copilot-instructions.md';
const MD_LINK = /\]\(([^)\s]+)\)/g;

const pkg: unknown = JSON.parse(read('package.json'));

function packageField(name: string): Record<string, string> {
  const field = isObject(pkg) ? pkg[name] : undefined;
  if (!isObject(field)) return {};
  return Object.fromEntries(
    Object.entries(field).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
}

const docs = listFiles(['*.md']).filter((file) => !file.startsWith('_article'));
const rules = docs.filter((file) => path.dirname(file) === RULES_DIR);

function splitFrontmatter(text: string): { frontmatter: string; body: string } {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  return match ? { frontmatter: match[1], body: text.slice(match[0].length) } : { frontmatter: '', body: text };
}

const hasPaths = (file: string) => /^paths:/m.test(splitFrontmatter(read(file)).frontmatter);

// CLAUDE.md と AGENTS.md は実体へのシンボリックリンクなので、実体の中のリンクはリポジトリの根から読まれる
const linkBase = (doc: string) => (doc === INSTRUCTIONS ? '' : path.dirname(doc));

const withoutFences = (text: string) => text.replace(/^```[\s\S]*?^```/gm, '');

// GitHub のスラグ化の近似。記号を落とし、空白を - にする。同じ見出しの 2 つ目以降は -1・-2 を付ける
function anchorsOf(doc: string): Set<string> {
  const seen = new Map<string, number>();
  const anchors = new Set<string>();
  for (const [, heading] of withoutFences(read(doc)).matchAll(/^#{1,6}\s+(.+?)\s*$/gm)) {
    const base = heading
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '')
      .replace(/\s/g, '-');
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    anchors.add(count === 0 ? base : `${base}-${count}`);
  }
  return anchors;
}

describe('文書が指すもの', () => {
  test('文書の npm run <名前> は、package.json の scripts にある', () => {
    const scripts = new Set(Object.keys(packageField('scripts')));

    expect(scripts.size).toBeGreaterThan(0);
    const missing = docs.flatMap((doc) =>
      Array.from(read(doc).matchAll(/\bnpm run ([\w:.-]*\w)/g), ([, name]) => name)
        .filter((name) => !scripts.has(name))
        .map((name) => `${doc}: npm run ${name}`),
    );

    expect([...new Set(missing)]).toEqual([]);
  });

  test('文書のリンクの #見出し は、リンク先の文書の見出しにある', () => {
    const missing: string[] = [];
    for (const doc of docs) {
      for (const [, link] of read(doc).matchAll(MD_LINK)) {
        if (/^(https?:|mailto:)/.test(link) || !link.includes('#')) continue;
        const [target, anchor] = link.split('#');
        const targetDoc = target ? path.relative(ROOT, path.resolve(ROOT, linkBase(doc), target)) : doc;
        // 先の実在は docPaths.test.ts が見る。ここでは Markdown の見出しだけを照合する
        if (!targetDoc.endsWith('.md') || !existsSync(path.join(ROOT, targetDoc))) continue;
        if (!anchorsOf(targetDoc).has(decodeURIComponent(anchor))) missing.push(`${doc}: ${link}`);
      }
    }

    expect(missing).toEqual([]);
  });
});

describe('.claude/rules と docs の対応', () => {
  test('always.md 以外の規則は paths を持ち、always.md は持たない', () => {
    const wrong = rules.filter((file) => hasPaths(file) !== (file !== ALWAYS));

    expect(wrong).toEqual([]);
  });

  test('規則の frontmatter の項目は paths だけ(Claude Code が .claude/rules の規則から読む項目は paths だけで、ほかの項目は効かないため)', () => {
    const otherKeys = rules.flatMap((file) =>
      Array.from(splitFrontmatter(read(file)).frontmatter.matchAll(/^([\w-]+):/gm), ([, key]) => key)
        .filter((key) => key !== 'paths')
        .map((key) => `${file}: ${key}`),
    );

    expect(otherKeys).toEqual([]);
  });

  test('paths を持つ規則は、@ で文書を取り込まない(取り込み先は paths で絞れず、毎回読み込まれる)', () => {
    const importing = rules.filter((file) => hasPaths(file) && /^\s*-?\s*@\S/m.test(splitFrontmatter(read(file)).body));

    expect(importing).toEqual([]);
  });

  test('規則の本文は、見出し・案内の 1 段落・docs へのリンクの箇条書きだけで、規則を書かない', () => {
    const offending = rules.flatMap((file) => {
      const lines = splitFrontmatter(read(file))
        .body.split('\n')
        .filter((line) => line.trim());
      const guides = lines.filter((line) => line.endsWith('このファイルには規則を書かない。'));
      const others = lines.filter(
        (line) =>
          !guides.includes(line) &&
          !line.startsWith('# ') &&
          !/^- [^[]+: \[[^\]]+\]\(\.\.\/\.\.\/docs\//.test(line) &&
          !(file === ALWAYS && /^- @\.\.\/\.\.\/docs\/\S+\.md$/.test(line)),
      );
      return [
        ...(guides.length === 1 ? [] : [`${file}: 案内の段落が ${guides.length} 個`]),
        ...others.map((line) => `${file}: ${line}`),
      ];
    });

    expect(offending).toEqual([]);
  });

  test('docs の文書は paths を持たない(.claude/rules の外の paths は読まれない)', () => {
    const withPaths = docs.filter((file) => file.startsWith('docs/') && hasPaths(file));

    expect(withPaths).toEqual([]);
  });

  // 未追跡の文書は書きかけのことがあるので、コミットされた文書だけを見る
  test('コミットされた docs の文書は、.claude/rules のどれかからリンクされる(docs/README.md は除く)', () => {
    const linked = new Set(
      rules.flatMap((file) => {
        const text = read(file);
        const targets = [
          ...Array.from(text.matchAll(MD_LINK), ([, link]) => link.split('#')[0]),
          ...Array.from(text.matchAll(/^- @(\S+)$/gm), ([, target]) => target),
        ];
        return targets.map((target) => path.relative(ROOT, path.resolve(ROOT, RULES_DIR, target)));
      }),
    );
    const unlinked = listFiles(['docs/*.md', 'docs/**/*.md'], { untracked: false }).filter(
      (file) => file !== 'docs/README.md' && !linked.has(file),
    );

    expect(unlinked).toEqual([]);
  });

  test('毎回読み込む文書(copilot-instructions.md・always.md・その取り込み先)は、合わせて 200 行以内', () => {
    const imports = Array.from(read(ALWAYS).matchAll(/^- @(\S+)$/gm), ([, target]) =>
      path.relative(ROOT, path.resolve(ROOT, RULES_DIR, target)),
    );
    const lines = [INSTRUCTIONS, ALWAYS, ...imports].reduce((sum, file) => sum + read(file).split('\n').length - 1, 0);

    expect(imports.length).toBeGreaterThan(0);
    expect(lines).toBeLessThanOrEqual(200);
  });
});

describe('Web パフォーマンスの目標値', () => {
  test('docs の目標値は、PR の判定の good の値と同じ', () => {
    const documented = Object.fromEntries(
      Array.from(
        read('docs/conventions/performance.md').matchAll(
          new RegExp(`^\\| (${METRICS.map(({ label }) => label).join('|')})\\s*\\| < ([\\d.]+)(m?s)?\\s*\\|$`, 'gm'),
        ),
        ([, label, value, unit]) => [label, Number(value) * (unit === 's' ? 1000 : 1)],
      ),
    );

    expect(documented).toEqual(Object.fromEntries(METRICS.map(({ label, good }) => [label, good])));
  });
});

describe('package.json の版', () => {
  const versions = { ...packageField('dependencies'), ...packageField('devDependencies') };

  test('dependencies と devDependencies の版は、範囲でなく完全一致で書く', () => {
    const ranged = Object.entries(versions)
      .filter(([, version]) => !/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version))
      .map(([name, version]) => `${name}@${version}`);

    expect(ranged).toEqual([]);
  });

  test('@types/node のメジャーは、.node-version の Node とそろえる(動かす Node に無い API が、型検査を通るため)', () => {
    const [nodeMajor] = read('.node-version').trim().split('.');

    expect(versions['@types/node']).toMatch(new RegExp(`^${nodeMajor}\\.`));
  });

  // 組の一覧をここに書かない。Dependabot が同じ PR で上げる組と食い違うと、片方だけ上がる PR が毎回落ちるため。末尾が /* の名前は、その scope のパッケージすべてを指す
  const { data: dependabot } = matter(`---\n${read('.github/dependabot.yml')}\n---\n`);
  const npm = dependabot.updates.find((update: Record<string, unknown>) => update['package-ecosystem'] === 'npm');
  const groupNames = Object.keys(npm.groups);
  const sameVersionNames = groupNames.filter((name) => name.startsWith('same-version-'));
  const SAME_VERSION_GROUPS: string[][] = sameVersionNames.map((name) => npm.groups[name].patterns);

  test('dependabot.yml の same-version- のグループは、ほかのグループより先に書く(依存は最初に当たったグループに入るため)', () => {
    expect(sameVersionNames).not.toEqual([]);
    expect(groupNames.slice(0, sameVersionNames.length)).toEqual(sameVersionNames);
  });

  test('同じ版でそろえる組は、package.json で同じ版にそろっている', () => {
    const mismatched = SAME_VERSION_GROUPS.flatMap((group) => {
      const members = group.flatMap((name) =>
        name.endsWith('/*') ? Object.keys(versions).filter((pkgName) => pkgName.startsWith(name.slice(0, -1))) : [name],
      );
      const complete = members.every((name) => Object.hasOwn(versions, name));
      return complete && new Set(members.map((name) => versions[name])).size === 1
        ? []
        : [members.map((name) => `${name}@${versions[name]}`).join(' ')];
    });

    expect(mismatched).toEqual([]);
  });
});

describe('oxlint.config.mts の override', () => {
  type Override = { files: string[]; rules?: Record<string, unknown> };

  async function restrictedImportOverrides() {
    const { default: config } = await import(pathToFileURL(path.join(ROOT, 'oxlint.config.mts')).href);
    const overrides: Override[] = config.overrides;
    return overrides.flatMap((override, index) => {
      const rule = override.rules?.['no-restricted-imports'];
      const options: unknown = Array.isArray(rule) ? rule[1] : undefined;
      if (!isObject(options)) return [];
      const patterns = Array.isArray(options.patterns) ? options.patterns : [];
      const groups = patterns.flatMap((pattern) =>
        isObject(pattern) && Array.isArray(pattern.group) ? pattern.group : [],
      );
      return [{ index, files: override.files, groups }];
    });
  }

  test('no-restricted-imports を持つ override は、どれも index の import を禁止し、src の override は ~/build も禁止する', async () => {
    const overrides = await restrictedImportOverrides();
    const missing = overrides.flatMap(({ files, groups }) => [
      ...(groups.includes('**/index') ? [] : [`${files.join(',')}: **/index`]),
      ...(files.every((file) => file.startsWith('src/')) && !groups.includes('~/build/**')
        ? [`${files.join(',')}: ~/build/**`]
        : []),
    ]);

    expect(overrides.length).toBeGreaterThan(0);
    expect(missing).toEqual([]);
  });

  // 同じ rule の options は後ろの override が丸ごと置き換える。src 全体の override が後ろにあると、個別の禁止が消える
  test('src 全体の no-restricted-imports は、src の個別の override より前にある', async () => {
    const overrides = (await restrictedImportOverrides()).filter(({ files }) =>
      files.every((file) => file.startsWith('src/')),
    );
    const whole = overrides.find(({ files }) => files.length === 1 && files[0] === 'src/**/*.{ts,tsx}');

    expect(whole).toBeDefined();
    expect(overrides.filter(({ index }) => index < (whole?.index ?? -1)).map(({ files }) => files.join(','))).toEqual(
      [],
    );
  });
});

async function loadNextConfig(phase: string) {
  const { default: createNextConfig } = await import(pathToFileURL(path.join(ROOT, 'next.config.mjs')).href);

  return createNextConfig(phase);
}

test('next build の場合だけ、静的書き出しにする', async () => {
  expect((await loadNextConfig(PHASE_PRODUCTION_BUILD)).output).toBe('export');
  expect((await loadNextConfig(PHASE_DEVELOPMENT_SERVER)).output).toBeUndefined();
});

test('next build の型検査を省く場合、prebuild が型検査を実行する', async () => {
  const nextConfig = await loadNextConfig(PHASE_PRODUCTION_BUILD);

  expect(nextConfig.typescript.ignoreBuildErrors).toBe(true);
  expect(read('build/prebuild.sh')).toMatch(/^npm run build:typecheck$/m);
  expect(packageField('scripts')['build:typecheck']).toContain('tsrs --noEmit');
});

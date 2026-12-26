import { CopyIcon } from '@phosphor-icons/react/dist/csr/Copy';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { CopyFeedbackIcon } from '@/components/UI/CopyFeedbackIcon';
import { ICON_SIZE_SM } from '@/ui/iconSizes';

const meta = {
  title: 'UI/CopyFeedbackIcon',
  component: CopyFeedbackIcon,
  parameters: { layout: 'centered' },
  args: {
    state: 'idle',
    idleIcon: <CopyIcon height={ICON_SIZE_SM} width={ICON_SIZE_SM} />,
  },
} satisfies Meta<typeof CopyFeedbackIcon>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * コピーの前。ボタンが何をするかを、操作の前に伝えるアイコンを出す。
 * @summary コピー前
 */
export const Idle: Story = {
  name: 'コピー前',
};

/**
 * コピーに成功したとき。押したことが結果に結びついたと、文言を読まずに分かるようにする。
 * @summary 成功
 */
export const Copied: Story = {
  name: '成功',
  args: { state: 'copied' },
};

/**
 * クリップボードへの書き込みが拒まれたとき。成功と取り違えて貼り付けに進まないようにする。
 * @summary 失敗
 */
export const Failed: Story = {
  name: '失敗',
  args: { state: 'failed' },
};

/**
 * クリップボードの API が無い環境。押しても何も起きない理由を示す。
 * @summary 未対応
 */
export const Unsupported: Story = {
  name: '未対応',
  args: { state: 'unsupported' },
};

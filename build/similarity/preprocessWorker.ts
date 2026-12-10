import { parentPort } from 'node:worker_threads';
import { getTokenizer } from '../shared/morphology';
import { preprocessText } from './textProcessing';

// 失敗を握りつぶして空のトークンを返さない。例外は worker の error として呼び出し側の Promise を reject し、ビルドを止める
parentPort?.once('message', async (texts: string[]) => {
  const tokenizer = await getTokenizer();

  parentPort?.postMessage(texts.map((text) => preprocessText(text, tokenizer)));
  parentPort?.close();
});

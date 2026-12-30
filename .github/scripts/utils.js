/**
 * Copyright (c) HashiCorp, Inc.
 * SPDX-License-Identifier: MPL-2.0
 */

import path from 'path'
import fs from 'fs'
import { parseGraph } from './lib/graph.js'

export const BUILD_OUTPUT_DIRECTORY = '.next'

export const getOptions = () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'))
  return { ...pkg.nextBundleAnalysis, name: pkg.name }
}

export function safeReadJSON(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8')
    return JSON.parse(content)
  } catch (err) {
    if (err.code === 'ENOENT') {
      // File doesn't exist - this is expected for base bundle on first run
      return null
    }
    if (err instanceof SyntaxError) {
      console.warn(`Warning: Invalid JSON in file: ${filePath}`)
      return null
    }
    throw err
  }
}

export function readGraph() {
  const graphPath = path.join(process.cwd(), BUILD_OUTPUT_DIRECTORY, 'analyze/graph.jsonl')

  try {
    return parseGraph(fs.readFileSync(graphPath, 'utf8'))
  } catch (err) {
    // 例外にしない。原因を示すための補助なので、書き出しの失敗や Next.js の形式の変更で CI を落とさないため
    console.warn(`Warning: Module graph is not available: ${err.message}`)
    return parseGraph('')
  }
}

export function safeWriteFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, content, 'utf8')
}

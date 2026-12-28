/**
 * Copyright (c) HashiCorp, Inc.
 * SPDX-License-Identifier: MPL-2.0
 */

import path from 'path'
import fs from 'fs'
import { parseGraph } from './lib/graph.js'

export const BUILD_OUTPUT_DIRECTORY = '.next'

export const getOptions = () => {
  const pkgPath = path.join(process.cwd(), 'package.json')

  try {
    if (!fs.existsSync(pkgPath)) {
      throw new Error(`package.json not found at: ${pkgPath}`)
    }

    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))

    if (!pkg.name) {
      throw new Error('package.json must have a "name" field')
    }

    return { ...pkg.nextBundleAnalysis, name: pkg.name }
  } catch (err) {
    if (err instanceof SyntaxError) {
      throw new Error(`Invalid JSON in package.json: ${err.message}`)
    }
    throw err
  }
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

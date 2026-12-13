/**
 * Copyright (c) HashiCorp, Inc.
 * SPDX-License-Identifier: MPL-2.0
 */

import path from 'path'
import fs from 'fs'

export const getOptions = (pathPrefix = process.cwd()) => {
  const pkgPath = path.join(pathPrefix, 'package.json')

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
    if (err.code === 'ENOENT') {
      throw new Error(`package.json not found at: ${pkgPath}`)
    }
    if (err instanceof SyntaxError) {
      throw new Error(`Invalid JSON in package.json: ${err.message}`)
    }
    throw err
  }
}

export const getBuildOutputDirectory = (options) => {
  return options.buildOutputDirectory || '.next'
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

export function ensureDirectory(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true })
  }
}

export function safeWriteFile(filePath, content) {
  const dir = path.dirname(filePath)
  ensureDirectory(dir)
  fs.writeFileSync(filePath, content, 'utf8')
}

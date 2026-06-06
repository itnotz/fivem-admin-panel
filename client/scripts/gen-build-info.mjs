// Writes client/public/build-info.json so every `npm run build` stamps the
// output with the exact commit + time it was built from. Vite copies public/*
// into dist/, so the result is served statically at /build-info.json — no
// server restart needed to read it. Run automatically via the "prebuild" script.
//
// Resilient by design: if git isn't available (e.g. inside a Docker build where
// .git is excluded), it falls back to env vars, then to "unknown" — it must
// never break the build.

import { execSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const outFile = join(__dirname, '..', 'public', 'build-info.json')

function git(args, fallback) {
  try {
    return execSync(`git ${args}`, { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString().trim()
  } catch {
    return fallback
  }
}

const info = {
  commit: git('rev-parse --short HEAD', process.env.BUILD_COMMIT || 'unknown'),
  commitFull: git('rev-parse HEAD', process.env.BUILD_COMMIT || 'unknown'),
  branch: git('rev-parse --abbrev-ref HEAD', process.env.BUILD_BRANCH || 'unknown'),
  dirty: git('status --porcelain', '') !== '',
  builtAt: new Date().toISOString(),
}

mkdirSync(dirname(outFile), { recursive: true })
writeFileSync(outFile, JSON.stringify(info, null, 2) + '\n')
console.log(`[build-info] ${info.commit}${info.dirty ? '-dirty' : ''} (${info.branch}) @ ${info.builtAt}`)

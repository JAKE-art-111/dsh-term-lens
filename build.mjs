/**
 * 名词放大镜 — 构建脚本。
 *
 * 本插件刻意不引入打包器：Host 半边是一个普通 ESM 包，Client 半边是
 * `window.__ModuleLoader__` 形状的脚本，两者都只需「类型擦除」。
 * Node 22 自带 `module.stripTypeScriptTypes`，于是 `pnpm build` 是
 * 零依赖、可重复的：src/*.ts → lib/*.js。
 *
 * 用法：node build.mjs
 */
import { stripTypeScriptTypes } from 'node:module'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))

/** 编译单元：TypeScript 源 → 运行期产物。 */
const UNITS = [
  { from: 'src/config.ts', to: 'lib/config.js' },
  { from: 'src/schema.ts', to: 'lib/schema.js' },
  { from: 'src/guard.ts', to: 'lib/guard.js' },
  { from: 'src/engine.ts', to: 'lib/engine.js' },
  { from: 'src/host.ts', to: 'lib/index.js' },
  { from: 'src/client.ts', to: 'lib/client.js' },
]

const banner = (from) => `/* 由 ${from} 生成 — 请勿直接编辑；改动请写在 src/ 里并运行 pnpm build。 */\n`

let failed = false
for (const unit of UNITS) {
  const source = await readFile(join(root, unit.from), 'utf8')
  let output
  try {
    output = stripTypeScriptTypes(source, { mode: 'strip', sourceUrl: unit.from })
  } catch (error) {
    failed = true
    console.error(`build failed: ${unit.from}\n${error.message}`)
    continue
  }
  const target = join(root, unit.to)
  await mkdir(dirname(target), { recursive: true })
  await writeFile(target, banner(unit.from) + output, 'utf8')
  console.log(`built ${unit.from} -> ${unit.to} (${output.length} bytes)`)
}

if (failed) process.exitCode = 1

#!/usr/bin/env node
/**
 * Scans public/models/*.glb and auto-generates src/data/deviceModels.ts
 * so any Collaboration .glb you drop in (e.g. room-bar.glb, desk-pro-g2.glb)
 * immediately lights up in the 3D Showroom and Device Aisle.
 *
 * Usage: node scripts/sync-glb-models.mjs
 */
import { readdirSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const modelsDir = path.join(root, 'public', 'models')
const outFile = path.join(root, 'src', 'data', 'deviceModels.ts')

if (!existsSync(modelsDir)) mkdirSync(modelsDir, { recursive: true })

const files = readdirSync(modelsDir)
  .filter((f) => f.toLowerCase().endsWith('.glb'))
  .sort()

const entries = files.map((file) => {
  const id = file.replace(/\.glb$/i, '')
  return `  ${JSON.stringify(id)}: model(${JSON.stringify(file)}),`
})

const content = `/**
 * Auto-synced PBR 3D (.glb) model overrides for Collaboration Device Matrix.
 *
 * Drop any <device-id>.glb into public/models/ and run:
 *   node scripts/sync-glb-models.mjs && npm run build
 */

export interface DeviceModelSpec {
  url: string
  scale?: number
  rotationY?: number
  yOffset?: number
  credit?: string
}

const modelsBase = \`\${import.meta.env.BASE_URL ?? '/'}models/\`

export function model(
  file: string,
  opts: Omit<DeviceModelSpec, 'url'> = {},
): DeviceModelSpec {
  return {
    url: \`\${modelsBase}\${file}\`,
    ...opts,
  }
}

export const DEVICE_MODELS: Record<string, DeviceModelSpec> = {
${entries.join('\n')}
}

export function deviceModel(id: string): DeviceModelSpec | undefined {
  return DEVICE_MODELS[id]
}
`

writeFileSync(outFile, content, 'utf8')
console.log(`Synced ${files.length} .glb model(s) into src/data/deviceModels.ts:`, files)

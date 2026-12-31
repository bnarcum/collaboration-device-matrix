/**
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

const modelsBase = `${import.meta.env.BASE_URL ?? '/'}models/`

export function model(
  file: string,
  opts: Omit<DeviceModelSpec, 'url'> = {},
): DeviceModelSpec {
  return {
    url: `${modelsBase}${file}`,
    ...opts,
  }
}

export const DEVICE_MODELS: Record<string, DeviceModelSpec> = {

}

export function deviceModel(id: string): DeviceModelSpec | undefined {
  return DEVICE_MODELS[id]
}

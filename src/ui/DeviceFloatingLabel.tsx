import type { CSSProperties } from 'react'
import type { VendorId } from '../data/types'
import { vendorLabelTheme } from '../data/vendors'
import { resolveTronShowroom, TRON } from '../theme/tronShowroom'

/** Idle showroom pills stay compact while keeping brand/family context. */
export function shortShowroomName(name: string): string {
  const cleaned = name.replace(/\s+Series$/i, '').trim()
  if (cleaned.length <= 16) return cleaned
  const models = cleaned.match(/\d{3,5}[A-Za-z]?/g)
  if (!models || models.length === 0) {
    return cleaned.slice(0, 15).trimEnd() + '…'
  }
  const model = models[models.length - 1]
  if (/kem|key exp/i.test(cleaned)) return `${model} KEM`
  if (/dect/i.test(cleaned)) return `${model} DECT`
  if (/conference/i.test(cleaned)) return `${model} Conf`
  const prefix = cleaned.split(/\s+/)[0]
  if (prefix && !/\d/.test(prefix) && `${prefix} ${model}`.length <= 16) {
    return `${prefix} ${model}`
  }
  return model
}

/** Inline styles for 3D Html pills — same fill as active topbar vendor/mode pills. */
export function deviceLabelStyles(
  vendorId: VendorId,
  selected = false,
): CSSProperties {
  if (resolveTronShowroom()) {
    return {
      padding: selected ? '3px 8px' : '1px 5px',
      borderRadius: 2,
      background: 'rgba(0, 0, 0, 0.78)',
      border: `1px solid ${selected ? TRON.orange : TRON.cyan}`,
      fontSize: selected ? 10 : 8,
      fontWeight: 700,
      letterSpacing: selected ? '0.06em' : '0.02em',
      textTransform: 'uppercase',
      fontFamily:
        'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      color: selected ? TRON.orange : TRON.cyan,
      whiteSpace: 'nowrap',
      lineHeight: 1.2,
      boxShadow: selected
        ? `0 0 16px rgba(255, 102, 0, 0.55), inset 0 0 6px rgba(255, 102, 0, 0.15)`
        : `0 0 8px rgba(0, 255, 240, 0.28), inset 0 0 6px rgba(0, 255, 240, 0.08)`,
      textShadow: selected
        ? '0 0 8px rgba(255, 102, 0, 0.9)'
        : '0 0 4px rgba(0, 255, 240, 0.65)',
    }
  }

  const theme = vendorLabelTheme(vendorId, selected)

  return {
    padding: selected ? '3px 8px' : '1px 5px',
    borderRadius: 999,
    background: theme.background,
    border: `1px solid ${theme.border}`,
    fontSize: selected ? 11 : 8,
    fontWeight: 600,
    color: theme.color,
    whiteSpace: 'nowrap',
    lineHeight: 1.2,
    boxShadow:
      vendorId === 'neat' && !selected
        ? '0 2px 8px rgba(0, 0, 0, 0.4)'
        : selected
          ? '0 0 12px rgba(2, 200, 255, 0.4)'
          : '0 1px 5px rgba(0, 0, 0, 0.3)',
  }
}

interface Props {
  name: string
  vendorId: VendorId
  selected?: boolean
  style?: CSSProperties
}

export function DeviceFloatingLabel({
  name,
  vendorId,
  selected = false,
  style,
}: Props) {
  return (
    <div style={{ ...deviceLabelStyles(vendorId, selected), ...style }}>
      {name}
    </div>
  )
}

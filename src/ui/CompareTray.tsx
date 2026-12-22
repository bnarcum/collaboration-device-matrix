import type { Device } from '../data/types'
import { VENDOR_LABELS } from '../data/types'

interface Props {
  items: Device[]
  maxCompare?: number
  onRemove: (d: Device) => void
  onOpen: (d: Device) => void
  onCompareAll: () => void
}

export function CompareTray({
  items,
  maxCompare = 4,
  onRemove,
  onOpen,
  onCompareAll,
}: Props) {
  if (items.length === 0) return null
  return (
    <div className="compare-tray" role="region" aria-label="Compare tray">
      <h3>
        Compare ({items.length}/{maxCompare})
      </h3>
      {items.map((d) => (
        <div className="compare-row" key={d.id}>
          <button
            onClick={() => onOpen(d)}
            style={{
              padding: '0.2rem 0.55rem',
              fontSize: '0.78rem',
              maxWidth: 210,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
            title={`${VENDOR_LABELS[d.vendorId]} · ${d.name}`}
          >
            <span className="vendor-dot" data-vendor={d.vendorId} aria-hidden />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {d.name}
            </span>
          </button>
          <button onClick={() => onRemove(d)} aria-label={`Remove ${d.name}`}>
            ✕
          </button>
        </div>
      ))}
      {items.length >= 2 && (
        <button data-active="true" onClick={onCompareAll}>
          Compare {items.length} devices ↗
        </button>
      )}
    </div>
  )
}

import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  compareAudio,
  compareCamera,
  compareConnectivity,
  compareDisplay,
  compareSoftware,
} from '../data/compareSpecs'
import { deviceImage } from '../data/deviceImages'
import {
  MEETING_PLATFORM_LABELS,
  MEETING_PLATFORM_ORDER,
  meetingPlatformSupport,
} from '../data/platforms'
import type { Device } from '../data/types'
import {
  CATEGORY_LABELS,
  LIFECYCLE_LABELS,
  ROOM_SIZE_LABELS,
  VENDOR_LABELS,
} from '../data/types'

interface Props {
  items: Device[]
  open: boolean
  onClose: () => void
  onRemove?: (d: Device) => void
}

const ROWS: { key: string; label: string; get: (d: Device) => string }[] = [
  { key: 'vendor', label: 'Manufacturer', get: (d) => VENDOR_LABELS[d.vendorId] },
  {
    key: 'status',
    label: 'Status',
    get: (d) => LIFECYCLE_LABELS[d.lifecycle ?? 'current'],
  },
  { key: 'cat', label: 'Category', get: (d) => CATEGORY_LABELS[d.category] },
  { key: 'form', label: 'Form factor', get: (d) => d.formFactor },
  { key: 'tag', label: 'Summary', get: (d) => d.tagline },
  { key: 'ppl', label: 'Recommended for', get: (d) => d.recommendedPeople ?? '—' },
  {
    key: 'rooms',
    label: 'Room sizes',
    get: (d) => d.roomSizes.map((r) => ROOM_SIZE_LABELS[r]).join(', '),
  },
  { key: 'display', label: 'Display', get: compareDisplay },
  { key: 'camera', label: 'Camera', get: compareCamera },
  { key: 'audio', label: 'Audio', get: compareAudio },
  { key: 'conn', label: 'Connectivity', get: compareConnectivity },
  { key: 'sw', label: 'Software / OS', get: compareSoftware },
  ...MEETING_PLATFORM_ORDER.map((platformId) => ({
    key: `platform-${platformId}`,
    label: MEETING_PLATFORM_LABELS[platformId],
    get: (d: Device) => meetingPlatformSupport(d)[platformId],
  })),
  {
    key: 'colors',
    label: 'Colors',
    get: (d) =>
      d.colors
        .map((c) =>
          c === 'carbon'
            ? 'Carbon Black'
            : c === 'first-light'
              ? 'First Light'
              : c === 'silver'
                ? 'Silver'
                : 'White',
        )
        .join(', '),
  },
]

/** Case- and whitespace-insensitive equivalence used for diff dimming. */
function norm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, ' ').trim()
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'absolute'
    ta.style.left = '-9999px'
    document.body.appendChild(ta)
    ta.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      /* clipboard fallback unavailable */
    }
    document.body.removeChild(ta)
    return ok
  }
}

function escapeCsv(cell: string): string {
  if (/[",\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`
  return cell
}

function escapeMd(cell: string): string {
  return cell.replace(/\|/g, '\\|').replace(/\n/g, ' ')
}

export function CompareModal({ items, open, onClose, onRemove }: Props) {
  const [copiedLink, setCopiedLink] = useState(false)
  const [copiedMd, setCopiedMd] = useState(false)
  const [diffOnly, setDiffOnly] = useState(false)

  const computedRows = useMemo(() => {
    return ROWS.map((row) => {
      const values = items.map((d) => row.get(d))
      const normValues = values.map(norm)
      const allSame =
        normValues.length > 1 && normValues.every((v) => v === normValues[0])
      // Highlight cells whose value isn't shared by every item (fair across all columns).
      const counts = new Map<string, number>()
      for (const v of normValues) counts.set(v, (counts.get(v) ?? 0) + 1)
      const differs = normValues.map(
        (v) => !allSame && (counts.get(v) ?? 0) < normValues.length,
      )
      return { row, values, allSame, differs }
    }).filter((entry) => {
      if (entry.row.key === 'status' && entry.allSame && entry.values[0] === 'Current') {
        return false
      }
      if (diffOnly && entry.allSame) return false
      return true
    })
  }, [items, diffOnly])

  const handleCopyLink = async () => {
    if (await copyText(window.location.href)) {
      setCopiedLink(true)
      window.setTimeout(() => setCopiedLink(false), 1600)
    }
  }

  const handleCopyMarkdown = async () => {
    const header = `| Spec | ${items.map((d) => escapeMd(`${VENDOR_LABELS[d.vendorId]} ${d.name}`)).join(' | ')} |`
    const sep = `| --- | ${items.map(() => '---').join(' | ')} |`
    const body = computedRows.map(
      ({ row, values }) =>
        `| ${escapeMd(row.label)} | ${values.map(escapeMd).join(' | ')} |`,
    )
    if (await copyText([header, sep, ...body].join('\n'))) {
      setCopiedMd(true)
      window.setTimeout(() => setCopiedMd(false), 1600)
    }
  }

  const handleExportCsv = () => {
    const header = ['Spec', ...items.map((d) => `${VENDOR_LABELS[d.vendorId]} ${d.name}`)]
      .map(escapeCsv)
      .join(',')
    const lines = computedRows.map(({ row, values }) =>
      [row.label, ...values].map(escapeCsv).join(','),
    )
    const blob = new Blob([[header, ...lines].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `device-comparison-${items.map((d) => d.id).join('-vs-')}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            style={{ background: 'rgba(0,0,0,0.6)', zIndex: 30 }}
          />
          <motion.div
            className="compare-dialog"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', damping: 22, stiffness: 200 }}
            role="dialog"
            aria-label="Compare devices"
          >
            <div className="compare-header">
              <div className="compare-header-left">
                <h2>Compare ({items.length})</h2>
                <label className="compare-diff-toggle">
                  <input
                    type="checkbox"
                    role="switch"
                    className="mg-switch"
                    checked={diffOnly}
                    onChange={(e) => setDiffOnly(e.target.checked)}
                  />
                  <span>Differences only</span>
                </label>
              </div>
              <div className="compare-header-actions">
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="compare-copy-link"
                  data-copied={copiedMd ? 'true' : 'false'}
                  title="Copy comparison table as Markdown for docs or slides"
                >
                  {copiedMd ? '✓ Markdown copied' : '▤ Copy MD'}
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="compare-copy-link"
                  title="Download comparison table as CSV"
                >
                  ⤓ CSV
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="compare-copy-link"
                  data-copied={copiedLink ? 'true' : 'false'}
                  aria-live="polite"
                  title="Copy a shareable link with the current compare set and view"
                >
                  {copiedLink ? '✓ Copied!' : '⎘ Copy link'}
                </button>
                <button type="button" onClick={onClose} aria-label="Close compare">
                  ✕
                </button>
              </div>
            </div>

            {items.length === 0 ? (
              <p className="compare-empty">
                No devices selected. Add up to 4 devices from the showroom, aisle, or matrix to compare side by side.
              </p>
            ) : (
              <div className="compare-table-wrap">
                <table className="compare-table">
                  <thead>
                    <tr>
                      <th className="compare-corner-col" scope="col">
                        Specification
                      </th>
                      {items.map((d) => {
                        const img = deviceImage(d.id)
                        return (
                          <th key={d.id} className="compare-device-col" scope="col">
                            <div className="compare-col-head">
                              <div className="compare-col-top">
                                <span className="vendor-tag" data-vendor={d.vendorId}>
                                  {VENDOR_LABELS[d.vendorId]}
                                </span>
                                {d.lifecycle && d.lifecycle !== 'current' && (
                                  <span
                                    className="lifecycle-pill"
                                    data-lifecycle={d.lifecycle}
                                  >
                                    {LIFECYCLE_LABELS[d.lifecycle]}
                                  </span>
                                )}
                                {onRemove && (
                                  <button
                                    type="button"
                                    className="compare-col-remove"
                                    onClick={() => onRemove(d)}
                                    aria-label={`Remove ${d.name} from compare`}
                                    title={`Remove ${d.name}`}
                                  >
                                    ✕
                                  </button>
                                )}
                              </div>
                              {img && (
                                <div className="compare-col-thumb">
                                  <img src={img} alt={d.name} />
                                </div>
                              )}
                              <div className="compare-col-name">{d.name}</div>
                            </div>
                          </th>
                        )
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {computedRows.map(({ row, values, allSame, differs }) => (
                      <tr
                        key={row.key}
                        className={allSame ? 'compare-row--same' : 'compare-row--diff'}
                      >
                        <th scope="row" className="compare-label-col">
                          {row.label}
                        </th>
                        {items.map((d, i) => (
                          <td
                            key={d.id}
                            className={
                              differs[i]
                                ? 'compare-cell compare-cell--diff'
                                : 'compare-cell'
                            }
                          >
                            {values[i]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

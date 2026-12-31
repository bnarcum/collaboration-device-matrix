import { useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { Device } from '../data/types'
import {
  CATEGORY_LABELS,
  LIFECYCLE_LABELS,
  ROOM_SIZE_LABELS,
  VENDOR_LABELS,
} from '../data/types'
import { vendorConfig } from '../data/vendors'
import { deviceImage } from '../data/deviceImages'
import { deviceProductUrl } from '../data/deviceProductUrls'
import { deviceOfficial3DLinks } from '../data/device3dLinks'
import {
  similarDevices,
  type SimilarPeer,
} from '../data/similarDevices'
import {
  MEETING_PLATFORM_LABELS,
  MEETING_PLATFORM_ORDER,
  platformSupportLabel,
} from '../data/platforms'

const COLOR_LABELS: Record<Device['colors'][number], string> = {
  carbon: 'Carbon Black',
  'first-light': 'First Light',
  silver: 'Silver',
  white: 'White',
}

interface Props {
  device: Device | null
  catalog: Device[]
  onClose: () => void
  onSelect: (d: Device) => void
  inCompare: boolean
  compareIds: string[]
  canAddCompare: boolean
  onToggleCompare: (d: Device) => void
}

export function DeviceDrawer({
  device,
  catalog,
  onClose,
  onSelect,
  inCompare,
  compareIds,
  canAddCompare,
  onToggleCompare,
}: Props) {
  const productUrl = device ? deviceProductUrl(device.id) : undefined
  const official3DLinks = device ? deviceOfficial3DLinks(device) : []
  const vendor = device ? vendorConfig(device.vendorId) : null
  const peers = useMemo(
    () => (device ? similarDevices(device, catalog) : []),
    [device, catalog],
  )
  const verified = device?.lastVerified ?? vendor?.lastVerified

  return (
    <AnimatePresence>
      {device && vendor && (
        <>
          <motion.div
            className="drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            className="drawer"
            key={device.id}
            initial={{ x: 480, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 480, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            role="dialog"
            aria-label={`${device.name} details`}
          >
            <header className="drawer-header">
              <div>
                <div className="drawer-badges">
                  <span className="tag">{CATEGORY_LABELS[device.category]}</span>
                  <span className="vendor-tag" data-vendor={device.vendorId}>
                    {VENDOR_LABELS[device.vendorId]}
                  </span>
                  {device.lifecycle && device.lifecycle !== 'current' && (
                    <span
                      className="lifecycle-pill"
                      data-lifecycle={device.lifecycle}
                    >
                      {LIFECYCLE_LABELS[device.lifecycle]}
                    </span>
                  )}
                </div>
                <h2>{device.name}</h2>
              </div>
              <button onClick={onClose} aria-label="Close details">
                ✕
              </button>
            </header>
            <p className="tagline">{device.tagline}</p>

            {deviceImage(device.id) && (
              <div className="drawer-photo">
                <img src={deviceImage(device.id)} alt={device.name} />
              </div>
            )}

            <div className="drawer-sticky-actions">
              <button
                type="button"
                className="drawer-action-primary"
                onClick={() => onToggleCompare(device)}
                data-active={inCompare ? 'true' : 'false'}
                disabled={!inCompare && !canAddCompare}
                title={
                  !inCompare && !canAddCompare
                    ? 'Compare tray full — remove one to add'
                    : ''
                }
              >
                {inCompare ? '✓ In compare' : '＋ Add to compare'}
              </button>
              {productUrl && (
                <a
                  href={productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="drawer-action-link"
                  aria-label={`View official product page for ${device.name} (opens in a new tab)`}
                >
                  Product page ↗
                </a>
              )}
              {official3DLinks.map((lnk) => (
                <a
                  key={lnk.label}
                  href={lnk.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="drawer-action-link"
                  title={lnk.title}
                >
                  {lnk.label}
                </a>
              ))}
            </div>

            <h4>Form factor</h4>
            <p className="spec">{device.formFactor}</p>

            {device.recommendedPeople && (
              <>
                <h4>Recommended for</h4>
                <p className="spec">{device.recommendedPeople} people</p>
              </>
            )}

            <h4>Room sizes</h4>
            <p className="spec">
              {device.roomSizes.map((r) => ROOM_SIZE_LABELS[r]).join(' · ')}
            </p>

            {peers.length > 0 && (
              <ComparedWith
                peers={peers}
                compareIds={compareIds}
                canAddCompare={canAddCompare}
                onSelect={onSelect}
                onToggleCompare={onToggleCompare}
              />
            )}

            {device.highlights?.length > 0 && (
              <>
                <h4>Key features</h4>
                <ul>
                  {device.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </>
            )}

            {device.display && (
              <>
                <h4>Display</h4>
                <p className="spec">{device.display}</p>
              </>
            )}
            {device.camera && (
              <>
                <h4>Camera</h4>
                <p className="spec">{device.camera}</p>
              </>
            )}
            {device.audio && (
              <>
                <h4>Audio</h4>
                <p className="spec">{device.audio}</p>
              </>
            )}
            {device.connectivity && device.connectivity.length > 0 && (
              <>
                <h4>Connectivity</h4>
                <p className="spec">{device.connectivity.join(' · ')}</p>
              </>
            )}
            {device.software && device.software.length > 0 && (
              <>
                <h4>Software &amp; OS</h4>
                <p className="spec">{device.software.join(' · ')}</p>
              </>
            )}

            {MEETING_PLATFORM_ORDER.some(
              (id) => platformSupportLabel(device, id) !== '—',
            ) && (
              <>
                <h4>Meeting platforms</h4>
                <ul className="platform-list">
                  {MEETING_PLATFORM_ORDER.map((id) => {
                    const label = platformSupportLabel(device, id)
                    if (label === '—') return null
                    return (
                      <li key={id}>
                        <strong>{MEETING_PLATFORM_LABELS[id]}:</strong> {label}
                      </li>
                    )
                  })}
                </ul>
              </>
            )}

            <h4>Colors</h4>
            <p className="spec">
              {device.colors.map((c) => COLOR_LABELS[c]).join(' · ')}
            </p>

            <div className="drawer-resource-links">
              {vendor.resourceLinks.map((link) => (
                <a
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="drawer-external-link"
                  aria-label={`Open ${link.label} (opens in a new tab)`}
                >
                  <span aria-hidden>{link.icon ?? '↗'}</span>
                  <span>
                    {link.label}
                    {link.meta && (
                      <span className="drawer-external-link-note">
                        {link.meta}
                      </span>
                    )}
                  </span>
                </a>
              ))}
            </div>

            <p
              style={{
                marginTop: 18,
                fontSize: 11,
                color: 'var(--fg-3)',
                lineHeight: 1.5,
              }}
            >
              {vendor.disclaimer}{' '}
              <a
                href={vendor.website}
                target="_blank"
                rel="noreferrer noopener"
                style={{ color: 'var(--brand-primary)' }}
              >
                {vendor.name} website
              </a>
              .{verified ? ` Specs verified ${verified}.` : ''}
            </p>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

function ComparedWith({
  peers,
  compareIds,
  canAddCompare,
  onSelect,
  onToggleCompare,
}: {
  peers: SimilarPeer[]
  compareIds: string[]
  canAddCompare: boolean
  onSelect: (d: Device) => void
  onToggleCompare: (d: Device) => void
}) {
  return (
    <section className="compared" aria-label="Usually compared with">
      <h4>Usually compared with</h4>
      <p className="compared-note">
        Closest analogs across vendors — click to inspect or ＋ to compare.
      </p>
      <ul className="compared-list">
        {peers.map((peer) => {
          const img = deviceImage(peer.device.id)
          const peerInCompare = compareIds.includes(peer.device.id)
          return (
            <li key={peer.device.id} className="compared-row">
              <button
                type="button"
                className="compared-open"
                onClick={() => onSelect(peer.device)}
              >
                <span className="compared-thumb">
                  {img ? <img src={img} alt="" /> : <span aria-hidden>●</span>}
                </span>
                <span className="compared-copy">
                  <span
                    className="vendor-tag"
                    data-vendor={peer.device.vendorId}
                  >
                    {VENDOR_LABELS[peer.device.vendorId]}
                  </span>
                  <strong>{peer.device.name}</strong>
                  <span className="compared-reason">{peer.reason}</span>
                </span>
              </button>
              <button
                type="button"
                className="compared-add"
                onClick={() => onToggleCompare(peer.device)}
                data-active={peerInCompare ? 'true' : 'false'}
                disabled={!peerInCompare && !canAddCompare}
                aria-label={
                  peerInCompare
                    ? `${peer.device.name} is in compare`
                    : `Add ${peer.device.name} to compare`
                }
              >
                {peerInCompare ? '✓' : '＋'}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

import { useMemo, useState } from 'react'
import type { Device, RoomSize } from '../data/types'
import {
  CATEGORY_LABELS,
  LIFECYCLE_LABELS,
  ROOM_SIZE_LABELS,
  ROOM_SIZE_ORDER,
  VENDOR_LABELS,
} from '../data/types'
import { deviceImage } from '../data/deviceImages'
import {
  compareAudio,
  compareCamera,
  compareConnectivity,
  compareDisplay,
} from '../data/compareSpecs'
import {
  devicePlatforms,
  MEETING_PLATFORM_ORDER,
  MEETING_PLATFORM_SHORT_LABELS,
  platformLevelLabel,
} from '../data/platforms'

type SortKey = 'name' | 'vendor' | 'category' | 'rooms'

interface Props {
  devices: Device[]
  selected?: Device | null
  onSelect: (d: Device) => void
  compareIds: string[]
  canAddCompare: boolean
  onToggleCompare: (d: Device) => void
}

const ROOM_RANK: Record<RoomSize, number> = {
  personal: 0,
  mobile: 1,
  huddle: 2,
  small: 3,
  medium: 4,
  large: 5,
  auditorium: 6,
}

export function MatrixScene({
  devices,
  selected,
  onSelect,
  compareIds,
  canAddCompare,
  onToggleCompare,
}: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('vendor')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [roomFilter, setRoomFilter] = useState<RoomSize | 'all'>('all')

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  const rows = useMemo(() => {
    const filtered =
      roomFilter === 'all'
        ? devices
        : devices.filter((d) => d.roomSizes.includes(roomFilter))

    const mult = sortDir === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      if (sortKey === 'name') return a.name.localeCompare(b.name) * mult
      if (sortKey === 'vendor') {
        const v = a.vendorId.localeCompare(b.vendorId)
        return (v !== 0 ? v : a.name.localeCompare(b.name)) * mult
      }
      if (sortKey === 'category') {
        const c = a.category.localeCompare(b.category)
        return (c !== 0 ? c : a.name.localeCompare(b.name)) * mult
      }
      const ra = Math.max(...a.roomSizes.map((r) => ROOM_RANK[r]), 0)
      const rb = Math.max(...b.roomSizes.map((r) => ROOM_RANK[r]), 0)
      return (ra !== rb ? ra - rb : a.name.localeCompare(b.name)) * mult
    })
  }, [devices, roomFilter, sortKey, sortDir])

  const sortIndicator = (key: SortKey) =>
    sortKey === key ? (sortDir === 'asc' ? ' ↑' : ' ↓') : ''

  return (
    <div className="matrix-root">
      <div className="matrix-bar">
        <div className="matrix-room-chips" role="group" aria-label="Filter by room size">
          <button
            type="button"
            className="matrix-chip"
            data-active={roomFilter === 'all' ? 'true' : 'false'}
            onClick={() => setRoomFilter('all')}
          >
            All spaces
          </button>
          {ROOM_SIZE_ORDER.map((r) => (
            <button
              key={r}
              type="button"
              className="matrix-chip"
              data-active={roomFilter === r ? 'true' : 'false'}
              onClick={() => setRoomFilter(r)}
            >
              {ROOM_SIZE_LABELS[r]}
            </button>
          ))}
        </div>
        <div className="matrix-count" role="status" aria-live="polite">
          {rows.length} {rows.length === 1 ? 'device' : 'devices'}
        </div>
      </div>

      <div className="matrix-scroll">
        {rows.length === 0 ? (
          <div className="matrix-empty">No devices match the current filters.</div>
        ) : (
          <table className="matrix-table">
            <thead>
              <tr>
                <th className="matrix-col-cmp" scope="col">
                  Cmp
                </th>
                <th className="matrix-col-device" scope="col">
                  <button
                    type="button"
                    className="matrix-sort-btn"
                    onClick={() => toggleSort('name')}
                  >
                    Device{sortIndicator('name')}
                  </button>
                </th>
                <th scope="col">
                  <button
                    type="button"
                    className="matrix-sort-btn"
                    onClick={() => toggleSort('vendor')}
                  >
                    Vendor{sortIndicator('vendor')}
                  </button>
                </th>
                <th scope="col">
                  <button
                    type="button"
                    className="matrix-sort-btn"
                    onClick={() => toggleSort('category')}
                  >
                    Category{sortIndicator('category')}
                  </button>
                </th>
                <th scope="col">
                  <button
                    type="button"
                    className="matrix-sort-btn"
                    onClick={() => toggleSort('rooms')}
                  >
                    Spaces{sortIndicator('rooms')}
                  </button>
                </th>
                <th scope="col">Platforms</th>
                <th scope="col">Display / Camera</th>
                <th scope="col">Audio</th>
                <th scope="col">Connectivity</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => {
                const img = deviceImage(d.id)
                const inCompare = compareIds.includes(d.id)
                const platforms = devicePlatforms(d)
                const disp = compareDisplay(d)
                const cam = compareCamera(d)
                const visual = [
                  disp !== '—' && !disp.startsWith('N/A') ? disp : null,
                  cam !== '—' && !cam.startsWith('N/A') && cam !== 'No camera' ? cam : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
                return (
                  <tr
                    key={d.id}
                    className="matrix-row"
                    data-selected={selected?.id === d.id ? 'true' : 'false'}
                    data-lifecycle={d.lifecycle ?? 'current'}
                    onClick={() => onSelect(d)}
                  >
                    <td
                      className="matrix-col-cmp"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="matrix-cmp-btn"
                        data-active={inCompare ? 'true' : 'false'}
                        disabled={!inCompare && !canAddCompare}
                        onClick={() => onToggleCompare(d)}
                        aria-label={
                          inCompare
                            ? `Remove ${d.name} from compare`
                            : `Add ${d.name} to compare`
                        }
                        title={
                          !inCompare && !canAddCompare
                            ? 'Compare tray full'
                            : inCompare
                              ? 'In compare'
                              : 'Add to compare'
                        }
                      >
                        {inCompare ? '✓' : '＋'}
                      </button>
                    </td>
                    <td className="matrix-col-device">
                      <div className="matrix-device-cell">
                        <span className="matrix-thumb">
                          {img ? <img src={img} alt="" loading="lazy" /> : null}
                        </span>
                        <span className="matrix-device-text">
                          <span className="matrix-device-name">
                            {d.name}
                            {d.lifecycle && d.lifecycle !== 'current' && (
                              <span
                                className="lifecycle-pill"
                                data-lifecycle={d.lifecycle}
                              >
                                {LIFECYCLE_LABELS[d.lifecycle]}
                              </span>
                            )}
                          </span>
                          <span className="matrix-device-form">{d.formFactor}</span>
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="vendor-tag" data-vendor={d.vendorId}>
                        {VENDOR_LABELS[d.vendorId]}
                      </span>
                    </td>
                    <td className="matrix-muted">{CATEGORY_LABELS[d.category]}</td>
                    <td>
                      <div>{d.roomSizes.map((r) => ROOM_SIZE_LABELS[r]).join(', ')}</div>
                      {d.recommendedPeople && (
                        <div className="matrix-sub">{d.recommendedPeople} people</div>
                      )}
                    </td>
                    <td>
                      <div className="matrix-platforms">
                        {MEETING_PLATFORM_ORDER.map((pid) => {
                          const lvl = platforms[pid]
                          if (!lvl) return null
                          const isPrimary =
                            lvl === 'native' ||
                            lvl === 'mtr' ||
                            lvl === 'teams-panel' ||
                            lvl === 'teams-console' ||
                            lvl === 'zoom-native' ||
                            lvl === 'meet-native'
                          return (
                            <span
                              key={pid}
                              className="matrix-platform-pill"
                              data-platform={pid}
                              data-primary={isPrimary ? 'true' : 'false'}
                              title={`${MEETING_PLATFORM_SHORT_LABELS[pid]}: ${platformLevelLabel(lvl)}`}
                            >
                              {MEETING_PLATFORM_SHORT_LABELS[pid]}
                            </span>
                          )
                        })}
                      </div>
                    </td>
                    <td className="matrix-spec">{visual || '—'}</td>
                    <td className="matrix-spec">{compareAudio(d)}</td>
                    <td className="matrix-spec">{compareConnectivity(d)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

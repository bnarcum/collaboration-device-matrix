import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  DEVICES,
  devicesForVendors,
  normalizeVendorSelection,
} from './data/catalog'
import { ModeViewport, type ViewMode } from './components/ModeViewport'
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  ROOM_SIZE_ORDER,
  VENDOR_LABELS,
  VENDOR_ORDER,
} from './data/types'
import type { Category, Device, RoomSize, VendorId } from './data/types'
import { VENDORS } from './data/vendors'
import { DeviceDrawer } from './ui/DeviceDrawer'
import { CompareTray } from './ui/CompareTray'
import { CompareModal } from './ui/CompareModal'
import {
  filterDevicesByFinder,
  FINDER_NEED_ORDER,
  type FinderNeed,
} from './data/finder'
import type { FinderState } from './ui/FinderOverlay'
import { SearchBar } from './ui/SearchBar'
import { ResourcesMenu, type ResourceItem } from './ui/ResourcesMenu'
import { CelestialBackground } from './ui/CelestialBackground'
import { PlatformSwitch } from './ui/PlatformSwitch'
import {
  filterDevicesByPlatform,
  MEETING_PLATFORM_ORDER,
  type MeetingPlatformId,
} from './data/platforms'
import {
  enumCodec,
  enumArrayCodec,
  idArrayCodec,
  idCodec,
  useUrlState,
  vendorSelectionCodec,
  type UrlCodec,
} from './hooks/useUrlState'
import type { ShowroomFocusMode } from './three/ShowroomCameraFocus'
import { useTronShowroom } from './theme/TronShowroomContext'
import { playTronGridSting, primeTronAudio } from './ui/tronSting'

const FinderOverlay = lazy(() =>
  import('./ui/FinderOverlay').then((m) => ({ default: m.FinderOverlay })),
)

function embedDefaultShowroomFocus(): ShowroomFocusMode {
  if (typeof window === 'undefined') return 'ring'
  const params = new URLSearchParams(window.location.search)
  if (params.get('embed') !== 'cpn') return 'ring'
  if (params.get('camera') === 'hero') return 'hero'
  return 'ring'
}

const showroomFocusCodec: UrlCodec<ShowroomFocusMode> = {
  parse: (raw) => {
    if (raw === 'hero' || raw === 'ring') return raw
    return embedDefaultShowroomFocus()
  },
  serialize: (v) => (v === 'hero' ? null : v),
}

const MODES: readonly ViewMode[] = ['showroom', 'showcase', 'matrix']

const modeCodec: UrlCodec<ViewMode> = {
  parse: (raw) => {
    if (raw === 'finder') return 'showcase'
    if (raw && (MODES as readonly string[]).includes(raw)) return raw as ViewMode
    return 'showroom'
  },
  serialize: (v) => (v === 'showroom' ? null : v),
}

const DEFAULT_VENDORS: VendorId[] = ['cisco']

const MAX_COMPARE = 4

const DEVICES_BY_ID = new Map(DEVICES.map((d) => [d.id, d]))

const FILTER_VALUES: readonly (Category | 'all')[] = ['all', ...CATEGORY_ORDER]

const EMBED_MODE =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('embed') === 'cpn'

const HINT_STORAGE_KEY = 'cdm-showroom-hint-dismissed'

export default function App() {
  const { enabled: tronEnabled, toggle: toggleTron } = useTronShowroom()
  const [tronToast, setTronToast] = useState<string | null>(null)
  const [showroomHintOpen, setShowroomHintOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined' || EMBED_MODE) return false
    try {
      return window.localStorage.getItem(HINT_STORAGE_KEY) !== '1'
    } catch {
      return true
    }
  })
  const titleClickRef = useRef({ count: 0, timer: 0 as ReturnType<typeof setTimeout> | 0 })

  const dismissShowroomHint = useCallback(() => {
    setShowroomHintOpen(false)
    try {
      window.localStorage.setItem(HINT_STORAGE_KEY, '1')
    } catch {
      /* ignore storage errors */
    }
  }, [])

  const onTitleClick = useCallback(() => {
    primeTronAudio()
    const ref = titleClickRef.current
    ref.count += 1
    if (ref.timer) clearTimeout(ref.timer)
    ref.timer = setTimeout(() => {
      ref.count = 0
    }, 650)
    if (ref.count >= 3) {
      ref.count = 0
      const turningOn = !tronEnabled
      if (turningOn) playTronGridSting()
      setTronToast(turningOn ? 'Grid mode on' : 'Grid mode off')
      toggleTron()
      window.setTimeout(() => setTronToast(null), 2200)
    }
  }, [toggleTron, tronEnabled])

  const [selectedVendors, setSelectedVendors] = useUrlState<VendorId[]>(
    'vendor',
    DEFAULT_VENDORS,
    vendorSelectionCodec(VENDOR_ORDER, DEFAULT_VENDORS),
  )
  const [mode, setMode] = useUrlState<ViewMode>(
    'view',
    'showroom',
    modeCodec,
  )
  const [finderPanelOpen, setFinderPanelOpen] = useState(false)
  const [selectedId, setSelectedId] = useUrlState<string | null>(
    'device',
    null,
    idCodec,
  )
  const [filter, setFilter] = useUrlState<Category | 'all'>(
    'filter',
    'all',
    enumCodec(FILTER_VALUES, 'all'),
  )
  const [showroomFocus, setShowroomFocus] = useUrlState<ShowroomFocusMode>(
    'camera',
    embedDefaultShowroomFocus(),
    showroomFocusCodec,
  )
  const [roomSize, setRoomSize] = useUrlState<RoomSize | null>(
    'room',
    null,
    enumCodec(ROOM_SIZE_ORDER, null),
  )
  const [finderForRaw, setFinderForRaw] = useUrlState<string | null>(
    'for',
    null,
    enumCodec(['any', ...CATEGORY_ORDER], null),
  )
  const [finderNeedRaw, setFinderNeedRaw] = useUrlState<FinderNeed | null>(
    'need',
    null,
    enumCodec(FINDER_NEED_ORDER, null),
  )
  const [compareIds, setCompareIds] = useUrlState<string[]>(
    'compare',
    [],
    idArrayCodec,
  )
  const [compareOpen, setCompareOpenRaw] = useUrlState<boolean>(
    'compareOpen',
    false,
    {
      parse: (raw) => raw === '1',
      serialize: (v) => (v ? '1' : null),
    },
  )
  const [selectedPlatforms, setSelectedPlatforms] = useUrlState<
    MeetingPlatformId[]
  >('platform', [], enumArrayCodec(MEETING_PLATFORM_ORDER))
  const [platformInterop, setPlatformInterop] = useUrlState<boolean>(
    'platformInterop',
    false,
    {
      parse: (raw) => raw === '1',
      serialize: (v) => (v ? '1' : null),
    },
  )
  const [hideLegacy, setHideLegacy] = useUrlState<boolean>(
    'currentOnly',
    false,
    {
      parse: (raw) => raw === '1',
      serialize: (v) => (v ? '1' : null),
    },
  )

  const catalog = useMemo(
    () => devicesForVendors(selectedVendors),
    [selectedVendors],
  )

  const allVendorsSelected = useMemo(
    () =>
      VENDOR_ORDER.every((v) => selectedVendors.includes(v)) &&
      selectedVendors.length === VENDOR_ORDER.length,
    [selectedVendors],
  )

  const toggleVendor = useCallback(
    (v: VendorId) => {
      setSelectedVendors((prev) => {
        const norm = normalizeVendorSelection(prev, VENDOR_ORDER)
        if (norm.includes(v)) {
          const next = norm.filter((id) => id !== v)
          return next.length === 0 ? norm : next
        }
        return normalizeVendorSelection([...norm, v], VENDOR_ORDER)
      })
    },
    [setSelectedVendors],
  )

  const toggleAllVendors = useCallback(() => {
    setSelectedVendors((prev) => {
      const norm = normalizeVendorSelection(prev, VENDOR_ORDER)
      if (norm.length === VENDOR_ORDER.length) return [...DEFAULT_VENDORS]
      return [...VENDOR_ORDER]
    })
  }, [setSelectedVendors])

  const resetVendors = useCallback(() => {
    setSelectedVendors([...DEFAULT_VENDORS])
  }, [setSelectedVendors])

  const togglePlatform = useCallback(
    (p: MeetingPlatformId) => {
      setSelectedPlatforms((prev) => {
        if (prev.includes(p)) return prev.filter((id) => id !== p)
        return [...prev, p]
      })
    },
    [setSelectedPlatforms],
  )

  const toggleAllPlatforms = useCallback(() => {
    setSelectedPlatforms((prev) =>
      prev.length === MEETING_PLATFORM_ORDER.length
        ? []
        : [...MEETING_PLATFORM_ORDER],
    )
  }, [setSelectedPlatforms])

  useEffect(() => {
    if (selectedId !== null && !DEVICES_BY_ID.has(selectedId)) {
      setSelectedId(null)
    }
    setCompareIds((prev) => {
      const cleaned: string[] = []
      const seen = new Set<string>()
      for (const id of prev) {
        if (!DEVICES_BY_ID.has(id)) continue
        if (seen.has(id)) continue
        seen.add(id)
        cleaned.push(id)
        if (cleaned.length >= MAX_COMPARE) break
      }
      const same =
        cleaned.length === prev.length && cleaned.every((v, i) => prev[i] === v)
      return same ? prev : cleaned
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const enterEmbedRing = useCallback(() => {
    setShowroomFocus('ring')
    setFilter('all')
  }, [setShowroomFocus, setFilter])

  const enterEmbedHero = useCallback(() => {
    setShowroomFocus('hero')
    if (!selectedId) return
    const device = DEVICES_BY_ID.get(selectedId)
    if (device) setFilter(device.category)
  }, [setShowroomFocus, setFilter, selectedId])

  /** Embed deep-link: narrow to category only in hero (product) camera. */
  useEffect(() => {
    if (!EMBED_MODE || !selectedId || showroomFocus !== 'hero') return
    const device = DEVICES_BY_ID.get(selectedId)
    if (device) setFilter(device.category)
  }, [selectedId, setFilter, showroomFocus])

  /** Portfolio overlay "Showroom" → full ring view while keeping selection. */
  useEffect(() => {
    if (!EMBED_MODE) return
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; mode?: string } | null
      if (!data || data.type !== 'cpn-matrix-camera') return
      if (data.mode === 'ring') {
        enterEmbedRing()
        try {
          window.parent.postMessage(
            { type: 'cpn-matrix-camera-ack', mode: 'ring' },
            '*',
          )
        } catch {
          /* cross-origin parent may block; Portfolio falls back via timeout */
        }
      } else if (data.mode === 'hero') {
        enterEmbedHero()
        try {
          window.parent.postMessage(
            { type: 'cpn-matrix-camera-ack', mode: 'hero' },
            '*',
          )
        } catch {
          /* ignore */
        }
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [enterEmbedRing, enterEmbedHero])

  useEffect(() => {
    const on = tronEnabled && mode === 'showroom'
    document.body.classList.toggle('tron-showroom', on)
    return () => document.body.classList.remove('tron-showroom')
  }, [mode, tronEnabled])

  useEffect(() => {
    document.body.classList.toggle('showroom-mode', mode === 'showroom')
    return () => document.body.classList.remove('showroom-mode')
  }, [mode])

  const selected: Device | null = useMemo(
    () => (selectedId ? DEVICES_BY_ID.get(selectedId) ?? null : null),
    [selectedId],
  )

  const compare: Device[] = useMemo(
    () =>
      compareIds
        .map((id) => DEVICES_BY_ID.get(id))
        .filter((d): d is Device => !!d),
    [compareIds],
  )

  const finderState: FinderState = useMemo(() => {
    if (!roomSize) return { step: 0 }
    if (finderForRaw === null) return { step: 1, roomSize }
    if (finderNeedRaw === null) {
      return {
        step: 2,
        roomSize,
        category:
          finderForRaw === 'any' ? undefined : (finderForRaw as Category),
      }
    }
    return {
      step: 3,
      roomSize,
      category:
        finderForRaw === 'any' ? undefined : (finderForRaw as Category),
      need: finderNeedRaw,
    }
  }, [roomSize, finderForRaw, finderNeedRaw])

  const setFinderState = useCallback(
    (s: FinderState) => {
      if (s.step === 0) {
        setRoomSize(null)
        setFinderForRaw(null)
        setFinderNeedRaw(null)
        setFinderPanelOpen(true)
      } else if (s.step === 1) {
        setRoomSize(s.roomSize ?? null)
        setFinderForRaw(null)
        setFinderNeedRaw(null)
        setFinderPanelOpen(true)
      } else if (s.step === 2) {
        setRoomSize(s.roomSize ?? null)
        setFinderForRaw(s.category ?? 'any')
        setFinderNeedRaw(null)
        setFinderPanelOpen(true)
      } else {
        setRoomSize(s.roomSize ?? null)
        setFinderForRaw(s.category ?? 'any')
        setFinderNeedRaw(s.need ?? 'any')
        setFinderPanelOpen(false)
      }
    },
    [setRoomSize, setFinderForRaw, setFinderNeedRaw],
  )

  const openFinder = useCallback(() => {
    setMode('showcase')
    setFinderState({ step: 0 })
  }, [setMode, setFinderState])

  const clearFinder = useCallback(() => {
    setRoomSize(null)
    setFinderForRaw(null)
    setFinderNeedRaw(null)
    setFinderPanelOpen(false)
  }, [setRoomSize, setFinderForRaw, setFinderNeedRaw])

  const finderComplete = finderState.step >= 3

  useEffect(() => {
    if (roomSize && (finderForRaw === null || finderNeedRaw === null)) {
      setFinderPanelOpen(true)
    }
  }, [roomSize, finderForRaw, finderNeedRaw])

  /** Filtered by vendor, lifecycle, and meeting platforms (before category chip). */
  const preCategoryDevices = useMemo(() => {
    const byLifecycle = hideLegacy
      ? catalog.filter(
          (d) => d.lifecycle !== 'superseded' && d.lifecycle !== 'eos',
        )
      : catalog
    if (selectedPlatforms.length === 0) return byLifecycle
    return filterDevicesByPlatform(
      byLifecycle,
      selectedPlatforms,
      platformInterop,
    )
  }, [catalog, hideLegacy, selectedPlatforms, platformInterop])

  const categoryCounts = useMemo(() => {
    const counts: Record<Category | 'all', number> = {
      all: preCategoryDevices.length,
      room: 0,
      desk: 0,
      phone: 0,
      headset: 0,
      peripheral: 0,
      camera: 0,
    }
    for (const d of preCategoryDevices) {
      counts[d.category] += 1
    }
    return counts
  }, [preCategoryDevices])

  const hasLegacyInCatalog = useMemo(
    () =>
      catalog.some(
        (d) => d.lifecycle === 'superseded' || d.lifecycle === 'eos',
      ),
    [catalog],
  )

  const visibleDevices = useMemo(() => {
    if (filter === 'all') return preCategoryDevices
    return preCategoryDevices.filter((d) => d.category === filter)
  }, [preCategoryDevices, filter])

  const aisleDevices = useMemo(() => {
    if (!finderComplete || !finderState.roomSize) return visibleDevices
    return filterDevicesByFinder(
      visibleDevices,
      finderState.roomSize,
      finderState.category,
      finderState.need,
    )
  }, [
    visibleDevices,
    finderComplete,
    finderState.roomSize,
    finderState.category,
    finderState.need,
  ])

  const selectDevice = useCallback(
    (d: Device | null) => {
      if (d) {
        // Auto-enable the device's vendor if selected via cross-vendor search or drawer peer.
        setSelectedVendors((prev) =>
          prev.includes(d.vendorId)
            ? prev
            : normalizeVendorSelection([...prev, d.vendorId], VENDOR_ORDER),
        )
      }
      setSelectedId(d?.id ?? null)
    },
    [setSelectedId, setSelectedVendors],
  )

  const toggleCompare = useCallback(
    (d: Device) => {
      setCompareIds((prev) => {
        const exists = prev.includes(d.id)
        if (exists) return prev.filter((id) => id !== d.id)
        if (prev.length >= MAX_COMPARE) return prev
        return [...prev, d.id]
      })
    },
    [setCompareIds],
  )

  const setCompareOpen = useCallback(
    (open: boolean) => setCompareOpenRaw(open),
    [setCompareOpenRaw],
  )

  const solePartnerVendor = useMemo((): VendorId | null => {
    if (selectedVendors.length !== 1) return null
    const only = selectedVendors[0]
    return only === 'logitech' || only === 'poly' || only === 'neat'
      ? only
      : null
  }, [selectedVendors])

  const activeVendorTheme = solePartnerVendor
    ? VENDORS[solePartnerVendor]
    : null

  const partnerVendors = useMemo(
    () =>
      selectedVendors.filter(
        (v): v is 'logitech' | 'poly' | 'neat' =>
          v === 'logitech' || v === 'poly' || v === 'neat',
      ),
    [selectedVendors],
  )

  const resourceItems = useMemo<ResourceItem[]>(
    () => [
      {
        label: 'Source Document',
        meta: `Cisco · verified ${VENDORS.cisco.lastVerified} · PDF`,
        url: 'https://www.webex.com/content/dam/wbx/us/documents/pdf/Collaboration_Device_Product_Matrix_Brochure.pdf',
        icon: '⤓',
      },
      {
        label: 'Cisco Device Brochure',
        meta: 'Cisco · PDF',
        url: 'https://www.webex.com/content/dam/www/us/en/documents/pdf/cisco-device-brochure_cm-6028.pdf',
        icon: '⤓',
      },
      {
        label: 'Cisco RoomOS',
        meta: 'Device documentation',
        url: 'https://roomos.cisco.com/doc/Welcome/Welcome',
        icon: '⊞',
      },
      {
        label: 'Cisco Workspace Designer',
        meta: 'Plan a room',
        url: 'https://designer.webex.com/',
        icon: '⌗',
      },
      ...partnerVendors.flatMap((v) => {
        const link = VENDORS[v].resourceLinks[0]
        return link
          ? [
              {
                label: link.label.replace(/\s*↗$/, ''),
                meta: `${VENDORS[v].name} · verified ${VENDORS[v].lastVerified}`,
                url: link.url,
                icon: link.icon,
              },
            ]
          : []
      }),
    ],
    [partnerVendors],
  )

  useEffect(() => {
    const base =
      'Collaboration Device Matrix · Cisco · Logitech · Poly · Neat'
    document.title = selected ? `${selected.name} · ${base}` : base
  }, [selected])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = document.activeElement as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      const editable =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable === true
      if (e.key === 'Escape') {
        if (finderPanelOpen && finderState.step < 3) {
          clearFinder()
          e.preventDefault()
          return
        }
        if (compareOpen) {
          setCompareOpen(false)
          e.preventDefault()
          return
        }
        if (selected) {
          selectDevice(null)
          e.preventDefault()
          return
        }
      }
      if (editable) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      if (!selected) return
      const peers = preCategoryDevices.filter((d) => d.category === selected.category)
      if (peers.length === 0) return
      const idx = peers.findIndex((d) => d.id === selected.id)
      if (idx < 0) return
      const dir = e.key === 'ArrowRight' ? 1 : -1
      const next = peers[(idx + dir + peers.length) % peers.length]
      selectDevice(next)
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [
    selected,
    selectDevice,
    compareOpen,
    setCompareOpen,
    preCategoryDevices,
    finderPanelOpen,
    finderState.step,
    clearFinder,
  ])

  return (
    <>
      <CelestialBackground tron={tronEnabled} />
      <div
        className="app"
        data-theme="magnetic-blue-dark"
        data-vendors={selectedVendors.join(',')}
        data-embed={EMBED_MODE ? 'cpn' : undefined}
        style={
          activeVendorTheme
            ? ({
                '--brand-primary': activeVendorTheme.primary,
                '--brand-secondary': activeVendorTheme.secondary,
              } as CSSProperties)
            : undefined
        }
      >
        <header className="topbar">
          <div className="topbar-primary">
            <div className="brand">
              <div className="brand-logo" aria-hidden>
                ⩕
              </div>
              <div>
                <div
                  className="brand-title brand-title--easter"
                  role="button"
                  tabIndex={0}
                  title="Collaboration Device Matrix"
                  onClick={onTitleClick}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onTitleClick()
                  }}
                >
                  Collaboration Device Matrix
                </div>
                <div className="brand-sub">
                  Cisco · compare Logitech, Poly &amp; Neat
                </div>
              </div>
            </div>
            <SearchBar
              devices={DEVICES}
              activeVendors={selectedVendors}
              onSelect={(d) => selectDevice(d)}
            />
            <nav className="mode-switch mg-segmented" aria-label="View mode">
              <button
                type="button"
                data-active={mode === 'showroom' ? 'true' : 'false'}
                onClick={() => {
                  if (selected) setFilter(selected.category)
                  setMode('showroom')
                }}
              >
                Showroom
              </button>
              <button
                type="button"
                data-active={mode === 'showcase' ? 'true' : 'false'}
                onClick={() => setMode('showcase')}
              >
                Aisle
              </button>
              <button
                type="button"
                data-active={mode === 'matrix' ? 'true' : 'false'}
                onClick={() => setMode('matrix')}
              >
                Matrix
              </button>
            </nav>
            <ResourcesMenu items={resourceItems} />
          </div>
          <div className="topbar-toolbar">
            <nav
              className="vendor-switch mg-segmented"
              role="group"
              aria-label="Manufacturers"
            >
              {VENDOR_ORDER.map((v) => {
                const on = selectedVendors.includes(v)
                return (
                  <button
                    key={v}
                    type="button"
                    data-active={on ? 'true' : 'false'}
                    aria-pressed={on}
                    onClick={() => toggleVendor(v)}
                  >
                    {VENDOR_LABELS[v]}
                  </button>
                )
              })}
              <button
                type="button"
                className="vendor-switch-all"
                data-active={allVendorsSelected ? 'true' : 'false'}
                aria-pressed={allVendorsSelected}
                title={
                  allVendorsSelected
                    ? 'Show Cisco only'
                    : 'Select all manufacturers'
                }
                onClick={toggleAllVendors}
              >
                All
              </button>
              <button
                type="button"
                className="vendor-switch-reset"
                title="Reset to Cisco only"
                onClick={resetVendors}
              >
                Reset
              </button>
            </nav>
            <PlatformSwitch
              selected={selectedPlatforms}
              includeInterop={platformInterop}
              onToggle={togglePlatform}
              onToggleAll={toggleAllPlatforms}
              onIncludeInteropChange={setPlatformInterop}
            />
            {hasLegacyInCatalog && (
              <label
                className="lifecycle-toggle"
                title="Hide superseded and End-of-Sale devices"
              >
                <input
                  type="checkbox"
                  role="switch"
                  className="mg-switch"
                  checked={hideLegacy}
                  onChange={(e) => setHideLegacy(e.target.checked)}
                />
                <span>Current only</span>
              </label>
            )}
          </div>
        </header>

        <div className="canvas-wrap">
          <ModeViewport
            key={tronEnabled ? 'showroom-tron' : 'showroom-celestial'}
            mode={mode}
            visibleDevices={mode === 'showcase' ? aisleDevices : visibleDevices}
            selected={selected}
            onSelect={(d) => selectDevice(d)}
            filter={filter}
            showroomFocus={showroomFocus}
            compareIds={compareIds}
            canAddCompare={compare.length < MAX_COMPARE}
            onToggleCompare={toggleCompare}
          />

          <div className="overlay">
            {(mode === 'showroom' || mode === 'matrix') && (
              <Filters
                value={filter}
                counts={categoryCounts}
                onChange={setFilter}
              />
            )}
            {mode === 'showroom' && showroomHintOpen && (
              <div className="showroom-hint" role="note">
                <span>Drag to orbit · Scroll to zoom · ←/→ switch device</span>
                <button
                  type="button"
                  className="showroom-hint-close"
                  aria-label="Dismiss navigation hint"
                  onClick={dismissShowroomHint}
                >
                  ✕
                </button>
              </div>
            )}
            {EMBED_MODE &&
              mode === 'showroom' &&
              showroomFocus === 'hero' &&
              selected && (
                <button
                  type="button"
                  className="embed-showroom-expand"
                  onClick={enterEmbedRing}
                >
                  Explore full showroom
                </button>
              )}
            {mode === 'showcase' && (
              <AisleToolbar
                filter={filter}
                counts={categoryCounts}
                onFilterChange={setFilter}
                onFindDevices={openFinder}
                finderActive={finderComplete}
                onClearFinder={clearFinder}
              />
            )}
            {mode === 'showcase' &&
            ((finderPanelOpen && finderState.step < 3) || finderComplete) ? (
              <Suspense fallback={null}>
                <FinderOverlay state={finderState} setState={setFinderState} />
              </Suspense>
            ) : null}
            <CompareTray
              items={compare}
              maxCompare={MAX_COMPARE}
              onRemove={(d) => toggleCompare(d)}
              onOpen={(d) => selectDevice(d)}
              onCompareAll={() => setCompareOpen(true)}
            />
          </div>

          <DeviceDrawer
            device={selected}
            catalog={DEVICES}
            onClose={() => selectDevice(null)}
            onSelect={(d) => selectDevice(d)}
            inCompare={!!selected && compare.some((c) => c.id === selected.id)}
            compareIds={compareIds}
            canAddCompare={compare.length < MAX_COMPARE}
            onToggleCompare={toggleCompare}
          />

          <CompareModal
            items={compare}
            open={compareOpen}
            onClose={() => setCompareOpen(false)}
            onRemove={(d) => toggleCompare(d)}
          />
        </div>
      </div>
      {tronToast && (
        <div className="tron-toast" role="status" aria-live="polite">
          {tronToast}
        </div>
      )}
    </>
  )
}

function AisleToolbar({
  filter,
  counts,
  onFilterChange,
  onFindDevices,
  finderActive,
  onClearFinder,
}: {
  filter: Category | 'all'
  counts: Record<Category | 'all', number>
  onFilterChange: (c: Category | 'all') => void
  onFindDevices: () => void
  finderActive: boolean
  onClearFinder: () => void
}) {
  return (
    <div className="aisle-toolbar" role="toolbar" aria-label="Aisle filters">
      <button type="button" className="find-devices-btn" onClick={onFindDevices}>
        Find devices
      </button>
      {finderActive && (
        <button
          type="button"
          className="find-devices-clear"
          onClick={onClearFinder}
          title="Clear guided filter and show all devices"
        >
          Clear finder
        </button>
      )}
      <span className="aisle-toolbar-divider" aria-hidden="true" />
      <Filters value={filter} counts={counts} onChange={onFilterChange} inline />
    </div>
  )
}

function Filters({
  value,
  counts,
  onChange,
  inline = false,
}: {
  value: Category | 'all'
  counts: Record<Category | 'all', number>
  onChange: (c: Category | 'all') => void
  inline?: boolean
}) {
  return (
    <div
      className={inline ? 'filters filters--inline' : 'filters'}
      role={inline ? undefined : 'toolbar'}
      aria-label={inline ? undefined : 'Category filter'}
    >
      <button
        type="button"
        data-active={value === 'all' ? 'true' : 'false'}
        onClick={() => onChange('all')}
      >
        All
        <span className="filter-count">{counts.all}</span>
      </button>
      {CATEGORY_ORDER.map((c) => (
        <button
          key={c}
          type="button"
          data-active={value === c ? 'true' : 'false'}
          onClick={() => onChange(c)}
        >
          {CATEGORY_LABELS[c]}
          <span className="filter-count">{counts[c]}</span>
        </button>
      ))}
    </div>
  )
}

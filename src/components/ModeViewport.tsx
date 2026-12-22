import { lazy, Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import type { Category, Device } from '../data/types'
import type { ShowroomFocusMode } from '../three/ShowroomCameraFocus'
import { resolveTronShowroom, TRON } from '../theme/tronShowroom'
import { useNarrowViewport } from '../hooks/useNarrowViewport'

const ShowroomScene = lazy(() =>
  import('../scenes/ShowroomScene').then((m) => ({ default: m.ShowroomScene })),
)
const AisleScene = lazy(() =>
  import('../scenes/AisleScene').then((m) => ({ default: m.AisleScene })),
)
const MatrixScene = lazy(() =>
  import('../scenes/MatrixScene').then((m) => ({ default: m.MatrixScene })),
)

export type ViewMode = 'showroom' | 'showcase' | 'matrix'

function SceneFallback() {
  return (
    <div className="scene-loading" role="status" aria-live="polite">
      Loading view…
    </div>
  )
}

interface Props {
  mode: ViewMode
  visibleDevices: Device[]
  selected: Device | null
  onSelect: (d: Device) => void
  filter: Category | 'all'
  showroomFocus?: ShowroomFocusMode
  compareIds: string[]
  canAddCompare: boolean
  onToggleCompare: (d: Device) => void
}

export function ModeViewport({
  mode,
  visibleDevices,
  selected,
  onSelect,
  filter,
  showroomFocus = 'ring',
  compareIds,
  canAddCompare,
  onToggleCompare,
}: Props) {
  const narrow = useNarrowViewport()

  if (mode === 'matrix') {
    return (
      <Suspense fallback={<SceneFallback />}>
        <MatrixScene
          devices={visibleDevices}
          selected={selected}
          onSelect={onSelect}
          compareIds={compareIds}
          canAddCompare={canAddCompare}
          onToggleCompare={onToggleCompare}
        />
      </Suspense>
    )
  }

  if (mode === 'showcase') {
    return (
      <Suspense fallback={<SceneFallback />}>
        <AisleScene
          devices={visibleDevices}
          selected={selected}
          onSelect={onSelect}
          filter={filter}
        />
      </Suspense>
    )
  }

  const tron = resolveTronShowroom()

  return (
    <Canvas
      camera={{
        position: narrow ? [11.2, 8.8, 11.2] : [9, 6, 9],
        fov: narrow ? 52 : 45,
      }}
      dpr={narrow ? [1, 1.5] : [1, 2]}
      gl={{
        antialias: true,
        alpha: !tron,
        powerPreference: 'high-performance',
      }}
      style={{ background: tron ? TRON.void : 'transparent' }}
    >
      <Suspense fallback={null}>
        <ShowroomScene
          devices={visibleDevices}
          filter={filter}
          selected={selected}
          onSelect={onSelect}
          focusMode={showroomFocus}
        />
      </Suspense>
    </Canvas>
  )
}

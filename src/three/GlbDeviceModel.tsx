import { Component, type ReactNode, useEffect, useMemo, useState } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { DeviceModelSpec } from '../data/deviceModels'

const sharedLoader = new GLTFLoader()
sharedLoader.setMeshoptDecoder(MeshoptDecoder)

const gltfCache = new Map<string, Promise<THREE.Group>>()

function loadCachedGltf(url: string): Promise<THREE.Group> {
  let pending = gltfCache.get(url)
  if (!pending) {
    pending = sharedLoader.loadAsync(url).then((gltf) => gltf.scene)
    gltfCache.set(url, pending)
  }
  return pending
}

interface GlbProps {
  spec: DeviceModelSpec
  /** Target [width, height, depth] envelope from Device.size */
  targetSize: [number, number, number]
  pedestalScale?: number
  fallback?: ReactNode
}

/**
 * Renders a real PBR .glb model normalized to sit cleanly atop a TronPlatform pedestal.
 * Uses a single shared GLTFLoader + MeshoptDecoder and caches parsed scenes per URL.
 */
export function GlbDeviceModel({
  spec,
  targetSize,
  pedestalScale = 1,
  fallback = null,
}: GlbProps) {
  const { gl } = useThree()
  const [loaded, setLoaded] = useState<{ url: string; scene: THREE.Group | null } | null>(null)

  useEffect(() => {
    let alive = true
    loadCachedGltf(spec.url)
      .then((scene) => {
        if (alive) setLoaded({ url: spec.url, scene })
      })
      .catch(() => {
        if (alive) setLoaded({ url: spec.url, scene: null })
      })
    return () => {
      alive = false
    }
  }, [spec.url])

  const source = loaded && loaded.url === spec.url ? loaded.scene : null

  const fitted = useMemo(() => {
    if (!source) return null
    const clone = source.clone(true)
    const box = new THREE.Box3().setFromObject(clone)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)

    const maxSrc = Math.max(size.x, size.y, size.z) || 1
    const maxDst = Math.max(targetSize[0], targetSize[1], targetSize[2]) * pedestalScale
    const fitScale = (maxDst / maxSrc) * (spec.scale ?? 1)

    clone.scale.setScalar(fitScale)
    clone.position.set(
      -center.x * fitScale,
      -box.min.y * fitScale + 0.03 + (spec.yOffset ?? 0),
      -center.z * fitScale,
    )
    if (spec.rotationY) clone.rotation.y = spec.rotationY

    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy())
    clone.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        const mesh = node as THREE.Mesh
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        mats.forEach((mat) => {
          const std = mat as THREE.MeshStandardMaterial
          if (std.map) std.map.anisotropy = maxAniso
          if (std.normalMap) std.normalMap.anisotropy = maxAniso
          if (std.roughnessMap) std.roughnessMap.anisotropy = maxAniso
          if (std.metalnessMap) std.metalnessMap.anisotropy = maxAniso
        })
      }
    })
    return clone
  }, [source, targetSize, pedestalScale, spec.scale, spec.yOffset, spec.rotationY, gl])

  if (!fitted) return <>{fallback}</>
  return <primitive object={fitted} />
}

interface BoundaryProps {
  fallback: ReactNode
  children: ReactNode
}

export class GlbErrorBoundary extends Component<BoundaryProps, { hasError: boolean }> {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children
  }
}

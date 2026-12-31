import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { ShowroomBackdrop } from './ShowroomBackdrop'
import { resolveTronShowroom, TRON } from '../theme/tronShowroom'

interface SceneEnvProps {
  /** World radius that must stay visible (stacked orbits grow past the default fog). */
  extent?: number
}

/** Shared lighting + studio IBL + ground used across the 3D scenes. */
export function SceneEnv({ extent = 18 }: SceneEnvProps = {}) {
  const { gl, scene } = useThree()
  const tron = resolveTronShowroom()
  const fogFar = Math.max(tron ? 26 : 32, extent * 2.1)
  const fogNear = tron ? Math.min(8, fogFar * 0.22) : Math.min(12, fogFar * 0.28)

  // Offline studio softbox IBL so PBR .glb models reflect light photorealistically
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04)
    const prevEnv = scene.environment
    scene.environment = envTarget.texture
    scene.environmentIntensity = tron ? 0.65 : 0.78
    return () => {
      scene.environment = prevEnv
      envTarget.dispose()
      pmrem.dispose()
    }
  }, [gl, scene, tron])

  return (
    <>
      <fog
        attach="fog"
        args={[tron ? TRON.void : '#051222', fogNear, fogFar]}
      />
      <ShowroomBackdrop radius={Math.max(22, extent * 1.45)} />
      <ambientLight intensity={tron ? 0.28 : 0.32} color={tron ? '#eef6ff' : '#d8e8ff'} />
      <directionalLight
        position={[8, 12, 6]}
        intensity={tron ? 0.42 : 0.48}
        castShadow={false}
      />
      <directionalLight
        position={[-6, 8, -5]}
        intensity={tron ? 0.12 : 0.18}
        color={TRON.cyanDim}
      />
    </>
  )
}

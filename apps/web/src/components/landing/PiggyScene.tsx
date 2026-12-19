import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const PINK = '#ffb3c4';
const PINK_DEEP = '#ff9fb2';
const PINK_DARK = '#ef7f97';
const NAVY = '#0b1a3d';
const GOLD = '#ffc93c';
const GOLD_DEEP = '#f2a81b';

function Coin({ scale = 1, position = [0, 0, 0] as [number, number, number] }): JSX.Element {
  return (
    <group position={position} scale={scale}>
      <mesh castShadow rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.34, 0.34, 0.075, 44]} />
        <meshStandardMaterial color={GOLD} metalness={0.55} roughness={0.28} emissive={GOLD_DEEP} emissiveIntensity={0.28} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.335, 0.028, 12, 48]} />
        <meshStandardMaterial color="#ffe08a" metalness={0.6} roughness={0.22} emissive={GOLD_DEEP} emissiveIntensity={0.22} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.095, 32]} />
        <meshStandardMaterial color="#ffd766" metalness={0.5} roughness={0.3} emissive={GOLD_DEEP} emissiveIntensity={0.2} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.075, 0.075, 0.11, 24]} />
        <meshStandardMaterial color={GOLD_DEEP} metalness={0.4} roughness={0.35} />
      </mesh>
    </group>
  );
}

interface FloatingCoinProps {
  position: [number, number, number];
  scale: number;
  speed: number;
  phase: number;
}

function FloatingCoin({ position, scale, speed, phase }: FloatingCoinProps): JSX.Element {
  const ref = useRef<THREE.Group>(null!);
  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    ref.current.position.y = position[1] + Math.sin(t * speed + phase) * 0.16;
    ref.current.position.x = position[0] + Math.cos(t * speed * 0.6 + phase) * 0.08;
    ref.current.rotation.y += delta * (0.5 + speed * 0.2);
    ref.current.rotation.z = Math.sin(t * speed * 0.8 + phase) * 0.35;
  });
  return (
    <group ref={ref} position={position} scale={scale}>
      <Coin />
    </group>
  );
}

function PiggyBank(): JSX.Element {
  const group = useRef<THREE.Group>(null!);
  const mainCoin = useRef<THREE.Group>(null!);

  const legPositions = useMemo<Array<[number, number, number]>>(
    () => [
      [-0.56, -0.78, 0.45],
      [0.56, -0.78, 0.45],
      [-0.56, -0.78, -0.45],
      [0.56, -0.78, -0.45],
    ],
    [],
  );

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const pointer = state.pointer;
    const targetRotY = Math.sin(t * 0.4) * 0.14 + pointer.x * 0.22;
    const targetRotX = -pointer.y * 0.05;
    group.current.rotation.y = THREE.MathUtils.lerp(group.current.rotation.y, targetRotY, 1 - Math.exp(-delta * 3));
    group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, targetRotX, 1 - Math.exp(-delta * 3));
    group.current.position.y = Math.sin(t * 0.9) * 0.07 - pointer.y * 0.05;
    group.current.position.x = THREE.MathUtils.lerp(group.current.position.x, pointer.x * 0.1, 1 - Math.exp(-delta * 2.5));

    if (mainCoin.current) {
      mainCoin.current.position.y = 1.52 + Math.sin(t * 1.5) * 0.07;
      mainCoin.current.rotation.y = Math.sin(t * 0.9) * 0.75;
      mainCoin.current.rotation.z = Math.sin(t * 0.7) * 0.12;
    }
  });

  return (
    <>
      <group ref={group} position={[0, 0.1, 0]} scale={0.94}>
        {/* Body */}
        <mesh castShadow receiveShadow position={[0, 0.05, 0]} scale={[1.16, 0.92, 1]}>
          <sphereGeometry args={[1, 56, 44]} />
          <meshStandardMaterial color={PINK} roughness={0.36} metalness={0.04} />
        </mesh>

        {/* Snout */}
        <mesh castShadow position={[0, -0.04, 1.01]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.3, 0.36, 0.34, 36]} />
          <meshStandardMaterial color={PINK_DEEP} roughness={0.38} />
        </mesh>
        <mesh position={[-0.11, -0.03, 1.185]}>
          <sphereGeometry args={[0.055, 18, 14]} />
          <meshStandardMaterial color="#a64a63" roughness={0.5} />
        </mesh>
        <mesh position={[0.11, -0.03, 1.185]}>
          <sphereGeometry args={[0.055, 18, 14]} />
          <meshStandardMaterial color="#a64a63" roughness={0.5} />
        </mesh>

        {/* Ears */}
        <mesh castShadow position={[-0.5, 0.78, 0.1]} rotation={[-0.15, 0, 0.34]}>
          <coneGeometry args={[0.24, 0.44, 28]} />
          <meshStandardMaterial color={PINK_DEEP} roughness={0.4} />
        </mesh>
        <mesh castShadow position={[0.5, 0.78, 0.1]} rotation={[-0.15, 0, -0.34]}>
          <coneGeometry args={[0.24, 0.44, 28]} />
          <meshStandardMaterial color={PINK_DEEP} roughness={0.4} />
        </mesh>

        {/* Legs */}
        {legPositions.map((position, index) => (
          <mesh key={index} castShadow position={position}>
            <cylinderGeometry args={[0.19, 0.21, 0.46, 24]} />
            <meshStandardMaterial color={PINK_DEEP} roughness={0.42} />
          </mesh>
        ))}

        {/* Eyes */}
        <mesh position={[-0.37, 0.28, 0.9]}>
          <sphereGeometry args={[0.095, 22, 18]} />
          <meshStandardMaterial color={NAVY} roughness={0.25} />
        </mesh>
        <mesh position={[0.37, 0.28, 0.9]}>
          <sphereGeometry args={[0.095, 22, 18]} />
          <meshStandardMaterial color={NAVY} roughness={0.25} />
        </mesh>
        <mesh position={[-0.34, 0.32, 0.985]}>
          <sphereGeometry args={[0.03, 12, 10]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0.4, 0.32, 0.985]}>
          <sphereGeometry args={[0.03, 12, 10]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>

        {/* Cheeks */}
        <mesh position={[-0.66, 0.02, 0.78]} rotation={[0, -0.6, 0]}>
          <sphereGeometry args={[0.14, 20, 16]} />
          <meshStandardMaterial color={PINK_DARK} roughness={0.6} transparent opacity={0.55} />
        </mesh>
        <mesh position={[0.66, 0.02, 0.78]} rotation={[0, 0.6, 0]}>
          <sphereGeometry args={[0.14, 20, 16]} />
          <meshStandardMaterial color={PINK_DARK} roughness={0.6} transparent opacity={0.55} />
        </mesh>

        {/* Coin slot with gold rim */}
        <mesh position={[0, 0.955, 0.06]} rotation={[0.1, 0, 0]}>
          <boxGeometry args={[0.56, 0.085, 0.16]} />
          <meshStandardMaterial color={GOLD_DEEP} metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.985, 0.06]} rotation={[0.1, 0, 0]}>
          <boxGeometry args={[0.42, 0.05, 0.095]} />
          <meshStandardMaterial color={NAVY} roughness={0.4} />
        </mesh>

        {/* Tail */}
        <mesh position={[-1.1, 0.12, -0.12]} rotation={[0.3, 0.35, 0.7]}>
          <torusGeometry args={[0.15, 0.045, 12, 28, Math.PI * 1.45]} />
          <meshStandardMaterial color={PINK_DEEP} roughness={0.4} />
        </mesh>
      </group>

      {/* Hero coin hovering above the slot */}
      <group ref={mainCoin} position={[0, 1.52, 0.05]} scale={1.08}>
        <Coin />
      </group>
    </>
  );
}

function SceneContents(): JSX.Element {
  return (
    <>
      <ambientLight intensity={0.7} />
      <hemisphereLight intensity={0.5} color="#ffffff" groundColor="#c6d3ff" />
      <directionalLight
        castShadow
        position={[4, 6, 5]}
        intensity={1.7}
        color="#fff7e6"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={20}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-bias={-0.0004}
      />
      <pointLight position={[-4, 2.5, 2]} intensity={28} color="#7d93fa" distance={14} decay={2} />
      <pointLight position={[3, -1.5, 3]} intensity={10} color="#ffd166" distance={10} decay={2} />

      <PiggyBank />

      <FloatingCoin position={[2.15, 0.95, 0.25]} scale={0.42} speed={1.1} phase={0.4} />
      <FloatingCoin position={[-2.05, 0.78, 0.35]} scale={0.52} speed={0.9} phase={2.1} />
      <FloatingCoin position={[1.85, -0.78, 0.75]} scale={0.34} speed={1.3} phase={4.2} />
      <FloatingCoin position={[-1.8, -0.62, 0.6]} scale={0.4} speed={1.05} phase={1.2} />
      <FloatingCoin position={[0.65, 1.55, -0.5]} scale={0.3} speed={1.2} phase={3.3} />
      <FloatingCoin position={[-0.95, -1.02, 0.85]} scale={0.28} speed={1.45} phase={5.1} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.18, 0]} receiveShadow>
        <circleGeometry args={[3, 64]} />
        <shadowMaterial transparent opacity={0.17} color="#0b1a3d" />
      </mesh>
    </>
  );
}

export default function PiggyScene(): JSX.Element {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [0, 0.28, 6], fov: 34 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      style={{ width: '100%', height: '100%' }}
      aria-hidden="true"
      data-testid="hero-canvas"
    >
      <SceneContents />
    </Canvas>
  );
}

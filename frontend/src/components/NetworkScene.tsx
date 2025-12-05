import { useRef, useMemo, useState, useCallback } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Stars, Text, Html, Float } from "@react-three/drei";
import * as THREE from "three";

// Types for network data
interface PortInfo {
    number: number;
    service?: string;
    state: string;
}

interface VulnerabilityInfo {
    id: string;
    severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
    title: string;
}

export interface NodeData {
    id: string;
    ip: string;
    hostname?: string;
    type: "router" | "device" | "server" | "vulnerable";
    position: [number, number, number];
    connections: string[];
    ports?: PortInfo[];
    vulnerabilities?: VulnerabilityInfo[];
    status?: 'up' | 'down' | 'unknown';
}

interface NetworkSceneProps {
    nodes: NodeData[];
    scaleFactor: number;
    primaryColor: string;
    onNodeSelect?: (node: NodeData | null) => void;
    selectedNodeId?: string | null;
    rotationDelta?: { x: number; y: number };
    zoomDelta?: number;
}

// Severity color mapping
const SEVERITY_COLORS = {
    critical: '#ff0040',
    high: '#ff4400',
    medium: '#ffaa00',
    low: '#ffff00',
    info: '#00aaff',
};


// Vulnerability indicator ring
const VulnerabilityRing = ({
    severity,
    radius = 1.2
}: {
    severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
    radius?: number;
}) => {
    const ringRef = useRef<THREE.Mesh>(null);
    const color = SEVERITY_COLORS[severity];

    useFrame((state) => {
        if (ringRef.current) {
            ringRef.current.rotation.z += 0.02;
            const pulse = Math.sin(state.clock.getElapsedTime() * 3) * 0.1;
            ringRef.current.scale.setScalar(1 + pulse);
        }
    });

    return (
        <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[radius, 0.05, 8, 32]} />
            <meshBasicMaterial color={color} transparent opacity={0.8} />
        </mesh>
    );
};

// Port visualization around node
const PortIndicators = ({ ports, radius = 1 }: { ports: PortInfo[]; radius?: number }) => {
    const groupRef = useRef<THREE.Group>(null);

    useFrame(() => {
        if (groupRef.current) {
            groupRef.current.rotation.y += 0.005;
        }
    });

    return (
        <group ref={groupRef}>
            {ports.slice(0, 8).map((port, i) => {
                const angle = (i / Math.min(ports.length, 8)) * Math.PI * 2;
                const x = Math.cos(angle) * radius;
                const z = Math.sin(angle) * radius;
                const isOpen = port.state === 'open';

                return (
                    <mesh key={port.number} position={[x, 0, z]}>
                        <boxGeometry args={[0.1, 0.1, 0.1]} />
                        <meshBasicMaterial
                            color={isOpen ? '#00ff41' : '#ff4444'}
                            transparent
                            opacity={0.8}
                        />
                    </mesh>
                );
            })}
        </group>
    );
};

// Enhanced Network Node
const NetworkNode = ({
    data,
    scaleFactor,
    color,
    isSelected,
    onSelect
}: {
    data: NodeData;
    scaleFactor: number;
    color: string;
    isSelected: boolean;
    onSelect: (node: NodeData) => void;
}) => {
    const meshRef = useRef<THREE.Mesh>(null);
    const [hovered, setHover] = useState(false);
    const hasVulns = data.vulnerabilities && data.vulnerabilities.length > 0;
    const maxSeverity = hasVulns
        ? data.vulnerabilities!.reduce((max, v) => {
            const order = ['info', 'low', 'medium', 'high', 'critical'];
            return order.indexOf(v.severity) > order.indexOf(max) ? v.severity : max;
        }, 'info' as 'critical' | 'high' | 'medium' | 'low' | 'info')
        : null;

    // Animation
    useFrame((state) => {
        if (meshRef.current) {
            const t = state.clock.getElapsedTime();
            const baseScale = data.type === 'router' ? 1.5 : 1;
            const pulse = Math.sin(t * 2 + parseInt(data.ip.split('.').pop() || '0')) * 0.1;
            const selectedBoost = isSelected ? 0.3 : 0;
            const targetScale = (baseScale + pulse + selectedBoost) * scaleFactor;

            meshRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.1);

            if (data.type === 'router') {
                meshRef.current.rotation.y += 0.01;
            }
        }
    });

    const handleClick = (e: any) => {
        e.stopPropagation();
        console.log('Node clicked:', data.id);
        onSelect(data);
    };

    const nodeColor = hasVulns
        ? SEVERITY_COLORS[maxSeverity!]
        : (data.type === 'router' ? '#ff4081' : color);

    return (
        <Float
            speed={isSelected ? 2 : 1}
            rotationIntensity={isSelected ? 0.5 : 0.1}
            floatIntensity={isSelected ? 0.5 : 0.2}
        >
            <group position={data.position}>
                {/* Vulnerability ring */}
                {hasVulns && maxSeverity && (
                    <VulnerabilityRing severity={maxSeverity} radius={1.5 * scaleFactor} />
                )}

                {/* Port indicators */}
                {data.ports && data.ports.length > 0 && (
                    <PortIndicators ports={data.ports} radius={1.2 * scaleFactor} />
                )}

                {/* Main node mesh */}
                <mesh
                    ref={meshRef}
                    onPointerOver={(e) => { e.stopPropagation(); setHover(true); }}
                    onPointerOut={() => setHover(false)}
                    onClick={handleClick}
                >
                    {data.type === 'router' ? (
                        <icosahedronGeometry args={[1, 1]} />
                    ) : (
                        <sphereGeometry args={[0.6, 32, 32]} />
                    )}
                    <meshStandardMaterial
                        color={hovered || isSelected ? "#ffffff" : nodeColor}
                        emissive={nodeColor}
                        emissiveIntensity={hovered || isSelected ? 2 : 0.5}
                        wireframe={data.type === 'router'}
                    />
                </mesh>

                {/* Selection ring */}
                {isSelected && (
                    <mesh rotation={[Math.PI / 2, 0, 0]}>
                        <ringGeometry args={[1.8 * scaleFactor, 2 * scaleFactor, 32]} />
                        <meshBasicMaterial color={color} transparent opacity={0.5} side={THREE.DoubleSide} />
                    </mesh>
                )}

                {/* IP Label */}
                <Text
                    position={[0, 1.8 * scaleFactor, 0]}
                    fontSize={0.4}
                    color="white"
                    anchorX="center"
                    anchorY="middle"
                    visible={hovered || isSelected || scaleFactor > 1.2}
                >
                    {data.hostname || data.ip}
                </Text>

                {/* Vulnerability count badge */}
                {hasVulns && (
                    <Html position={[1, 1, 0]} center>
                        <div className="bg-red-600 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center animate-pulse">
                            {data.vulnerabilities!.length}
                        </div>
                    </Html>
                )}

                {/* Detail panel on hover/select */}
                {(hovered || isSelected) && (
                    <Html position={[2, 0, 0]} center>
                        <div className="bg-black/90 backdrop-blur border border-white/20 rounded-lg p-3 min-w-[150px] text-xs pointer-events-none">
                            <div className="text-cyan-400 font-bold mb-1">{data.ip}</div>
                            {data.hostname && (
                                <div className="text-gray-400">{data.hostname}</div>
                            )}
                            <div className="text-gray-500 mt-1 capitalize">{data.type}</div>
                            {data.ports && data.ports.length > 0 && (
                                <div className="mt-2 text-green-400">
                                    {data.ports.filter(p => p.state === 'open').length} open ports
                                </div>
                            )}
                            {hasVulns && (
                                <div className="mt-1 text-red-400">
                                    ⚠️ {data.vulnerabilities!.length} vulnerabilities
                                </div>
                            )}
                        </div>
                    </Html>
                )}
            </group>
        </Float>
    );
};

// Connection Lines with animation
const Connection = ({
    start,
    end,
    color
}: {
    start: [number, number, number];
    end: [number, number, number];
    color: string;
}) => {
    const points = useMemo(() => [new THREE.Vector3(...start), new THREE.Vector3(...end)], [start, end]);

    const lineGeometry = useMemo(() => {
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        return geometry;
    }, [points]);

    return (
        <primitive object={new THREE.Line(
            lineGeometry,
            new THREE.LineBasicMaterial({ color, opacity: 0.4, transparent: true })
        )} />
    );
};

const DataParticles = ({ color }: { color: string }) => {
    const particlesCount = 150;
    const mesh = useRef<THREE.InstancedMesh>(null);
    const dummy = useMemo(() => new THREE.Object3D(), []);

    useFrame((state) => {
        if (!mesh.current) return;
        const t = state.clock.getElapsedTime();

        for (let i = 0; i < particlesCount; i++) {
            const angle = (i / particlesCount) * Math.PI * 2 + t * 0.3;
            const radius = 6 + Math.sin(t * 0.5 + i * 0.1) * 3;
            const height = Math.sin(angle * 3 + t) * 3;

            dummy.position.set(
                Math.cos(angle) * radius,
                height,
                Math.sin(angle) * radius
            );
            dummy.scale.setScalar(0.03 + Math.sin(t * 2 + i) * 0.02);
            dummy.updateMatrix();
            mesh.current.setMatrixAt(i, dummy.matrix);
        }
        mesh.current.instanceMatrix.needsUpdate = true;
    });

    return (
        <instancedMesh ref={mesh} args={[undefined, undefined, particlesCount]}>
            <sphereGeometry args={[1, 6, 6]} />
            <meshBasicMaterial color={color} transparent opacity={0.6} />
        </instancedMesh>
    );
};

// Camera controller that responds to external input
const CameraController = ({
    rotationDelta,
    zoomDelta
}: {
    rotationDelta?: { x: number; y: number };
    zoomDelta?: number;
}) => {
    const { camera } = useThree();

    useFrame(() => {

        // Handle Rotation
        if (rotationDelta && (Math.abs(rotationDelta.x) > 0.01 || Math.abs(rotationDelta.y) > 0.01)) {
            // Orbit around the center (0,0,0) instead of just rotating camera in place
            // Move camera relative to target
            const radius = camera.position.length();
            const theta = Math.atan2(camera.position.x, camera.position.z);
            const phi = Math.acos(camera.position.y / radius);
            
            // Apply rotation delta
            const newTheta = theta - rotationDelta.x * 0.05;
            // Constrain phi to avoid flipping
            const newPhi = Math.max(0.1, Math.min(Math.PI - 0.1, phi - rotationDelta.y * 0.05));

            camera.position.set(
                radius * Math.sin(newPhi) * Math.sin(newTheta),
                radius * Math.cos(newPhi),
                radius * Math.sin(newPhi) * Math.cos(newTheta)
            );
            camera.lookAt(0, 0, 0);
        }

        // Handle Zoom
        if (zoomDelta && Math.abs(zoomDelta) > 0.01) {
            // Move camera along view vector
            const direction = new THREE.Vector3();
            camera.getWorldDirection(direction);
            
            // Scale zoom speed
            const speed = 2.0;
            const movement = direction.multiplyScalar(zoomDelta * speed);
            
            const newPos = camera.position.clone().add(movement);
            
            // Clamp zoom distance
            if (newPos.length() > 5 && newPos.length() < 50) {
                camera.position.copy(newPos);
            }
        }
    });

    return null;
};

export const NetworkScene = ({
    nodes,
    scaleFactor,
    primaryColor,
    onNodeSelect,
    selectedNodeId,
    rotationDelta,
    zoomDelta
}: NetworkSceneProps) => {
    const [localSelectedId, setLocalSelectedId] = useState<string | null>(null);
    const effectiveSelectedId = selectedNodeId ?? localSelectedId;

    const handleNodeSelect = useCallback((node: NodeData) => {
        setLocalSelectedId(node.id);
        onNodeSelect?.(node);
    }, [onNodeSelect]);

    const handleCanvasClick = useCallback((e: any) => {
        if (e.target?.type === 'Scene') {
            setLocalSelectedId(null);
            onNodeSelect?.(null);
        }
    }, [onNodeSelect]);

    const controlsRef = useRef<any>(null);

    return (
        <Canvas camera={{ position: [0, 8, 15], fov: 60 }} onClick={handleCanvasClick}>
            <ambientLight intensity={0.4} />
            <pointLight position={[10, 10, 10]} intensity={1.5} color="#ffffff" />
            <pointLight position={[-10, -10, -10]} intensity={0.5} color={primaryColor} />
            <Stars radius={100} depth={50} count={7000} factor={4} saturation={0} fade speed={1} />

            <CameraController rotationDelta={rotationDelta} zoomDelta={zoomDelta} />

            <group>
                {/* Render nodes */}
                {nodes.map(node => (
                    <NetworkNode
                        key={node.id}
                        data={node}
                        scaleFactor={scaleFactor}
                        color={primaryColor}
                        isSelected={node.id === effectiveSelectedId}
                        onSelect={handleNodeSelect}
                    />
                ))}

                {/* Render connections */}
                {nodes.slice(1).map((node, i) => {
                    const sourceNode = nodes.find(n => node.connections.includes(n.id)) || nodes[0];
                    return (
                        <Connection
                            key={`conn-${i}`}
                            start={sourceNode.position}
                            end={node.position}
                            color={primaryColor}
                        />
                    );
                })}

                {/* Data particles */}
                <DataParticles color={primaryColor} />

                {/* Grid helper */}
                <gridHelper args={[20, 20, '#333333', '#222222']} position={[0, -3, 0]} />
            </group>

            <OrbitControls
                ref={controlsRef}
                enableZoom={true}
                enablePan={true}
                minDistance={5}
                maxDistance={50}
                // Allow external camera updates
                makeDefault
            />
        </Canvas>
    );
};

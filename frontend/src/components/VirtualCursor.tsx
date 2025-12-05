import { useGesture } from '../context/GestureContext';

// ============================================================================
// HAND SKELETON VISUALIZATION - Vision Pro Style
// ============================================================================

interface HandSkeletonProps {
    landmarks: any[] | null;
    hand: 'left' | 'right';
    color?: string;
    isPrimary?: boolean;
}

// Finger segments with colors for gradient effect
const FINGER_SEGMENTS = {
    thumb: { indices: [[0, 1], [1, 2], [2, 3], [3, 4]], tipIndex: 4 },
    index: { indices: [[5, 6], [6, 7], [7, 8]], tipIndex: 8 },
    middle: { indices: [[9, 10], [10, 11], [11, 12]], tipIndex: 12 },
    ring: { indices: [[13, 14], [14, 15], [15, 16]], tipIndex: 16 },
    pinky: { indices: [[17, 18], [18, 19], [19, 20]], tipIndex: 20 },
};

const PALM_CONNECTIONS = [
    [0, 5], [0, 9], [0, 13], [0, 17],
    [5, 9], [9, 13], [13, 17],
];

export const HandSkeleton = ({ landmarks, hand, isPrimary = false }: HandSkeletonProps) => {
    const { settings, gestureMode, leftHand, rightHand, activeGesture } = useGesture();

    // Get hand state for activity-based styling
    const handState = hand === 'left' ? leftHand : rightHand;
    const isActive = handState.detected && handState.gesture !== 'none';
    const isPinching = handState.isPinching || activeGesture === 'pinch';

    if (!gestureMode || !settings.showHandSkeleton || !landmarks || landmarks.length === 0) {
        return null;
    }

    // Determine colors based on state
    const baseColor = hand === 'left' ? '#00f3ff' : '#ff00ff';
    const activeColor = isPinching ? '#ffd700' : (isActive ? '#00ff41' : baseColor);
    const glowIntensity = isPrimary ? 4 : 2;

    // Calculate pinch distance for thumb-index connection
    const thumbTip = landmarks[4];
    const indexTip = landmarks[8];
    const pinchDistance = thumbTip && indexTip ? Math.sqrt(
        Math.pow(thumbTip.x - indexTip.x, 2) +
        Math.pow(thumbTip.y - indexTip.y, 2)
    ) : 1;

    const isNearPinch = pinchDistance < 0.1;

    return (
        <div className="pointer-events-none fixed inset-0 z-[9000]">
            <svg width="100%" height="100%">
                <defs>
                    <filter id={`glow-${hand}`}>
                        <feGaussianBlur stdDeviation={glowIntensity} result="coloredBlur" />
                        <feMerge>
                            <feMergeNode in="coloredBlur" />
                            <feMergeNode in="SourceGraphic" />
                        </feMerge>
                    </filter>
                    <radialGradient id={`grad-${hand}`} cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor={activeColor} stopOpacity="0.9" />
                        <stop offset="100%" stopColor={baseColor} stopOpacity="0.2" />
                    </radialGradient>
                </defs>

                <g filter={`url(#glow-${hand})`}>
                    {/* Palm Connections */}
                    {PALM_CONNECTIONS.map(([start, end], i) => {
                        const p1 = landmarks[start];
                        const p2 = landmarks[end];
                        return (
                            <line
                                key={`palm-${i}`}
                                x1={p1.x * 100 + '%'}
                                y1={p1.y * 100 + '%'}
                                x2={p2.x * 100 + '%'}
                                y2={p2.y * 100 + '%'}
                                stroke={baseColor}
                                strokeWidth="2"
                                strokeOpacity="0.4"
                            />
                        );
                    })}

                    {/* Fingers */}
                    {Object.entries(FINGER_SEGMENTS).map(([finger, { indices, tipIndex }]) => (
                        <g key={finger}>
                            {indices.map(([start, end], i) => {
                                const p1 = landmarks[start];
                                const p2 = landmarks[end];
                                return (
                                    <line
                                        key={`${finger}-${i}`}
                                        x1={p1.x * 100 + '%'}
                                        y1={p1.y * 100 + '%'}
                                        x2={p2.x * 100 + '%'}
                                        y2={p2.y * 100 + '%'}
                                        stroke={`url(#grad-${hand})`}
                                        strokeWidth={isPrimary ? 3 : 2}
                                        strokeOpacity={0.8}
                                    />
                                );
                            })}
                            
                            {/* Fingertip dots */}
                            <circle
                                cx={landmarks[tipIndex].x * 100 + '%'}
                                cy={landmarks[tipIndex].y * 100 + '%'}
                                r={isPrimary && (finger === 'index' || finger === 'thumb') ? 4 : 2}
                                fill={activeColor}
                            />
                        </g>
                    ))}

                    {/* Pinch Connector (Vision Pro style visual feedback) */}
                    {isNearPinch && thumbTip && indexTip && (
                        <line
                            x1={thumbTip.x * 100 + '%'}
                            y1={thumbTip.y * 100 + '%'}
                            x2={indexTip.x * 100 + '%'}
                            y2={indexTip.y * 100 + '%'}
                            stroke="#ffd700"
                            strokeWidth={Math.max(1, (0.1 - pinchDistance) * 50)}
                            strokeOpacity={(0.1 - pinchDistance) * 10}
                            strokeDasharray="4 2"
                        />
                    )}

                    {hand === 'left' && isPinching && indexTip && (
                        <circle
                            cx={indexTip.x * 100 + '%'}
                            cy={indexTip.y * 100 + '%'}
                            r={Math.max(6, (handState.pinchStrength || 0) * 12)}
                            fill="none"
                            stroke={`url(#grad-${hand})`}
                            strokeWidth={isPrimary ? 3 : 2}
                            strokeOpacity="0.9"
                        />
                    )}

                    
                </g>
            </svg>
        </div>
    );
};

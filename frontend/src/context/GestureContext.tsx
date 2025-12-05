import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { ReactNode } from 'react';

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export type GestureType =
    | 'none'
    | 'pinch'          // Tap / Click
    | 'pinch_drag'     // Hold & Move
    | 'two_pinch'      // Two-hand scale/rotate
    | 'point'
    | 'open'
    | 'closed'
    | 'peace'
    | 'thumbs_up'
    | 'thumbs_down'
    | 'palm_down'
    | 'grab_drag';

export type GestureAction =
    | 'idle'
    | 'select'          // Tap / Click
    | 'grab'            // Start dragging
    | 'drag'            // Moving while grabbed
    | 'release'         // Stop dragging
    | 'zoom_in'         // Two-hand expand
    | 'zoom_out'        // Two-hand compress
    | 'rotate_scene'    // Drag background
    | 'activate'
    | 'confirm'
    | 'cancel'
    | 'dismiss'
    | 'context_menu'
    | 'scroll_up'
    | 'scroll_down';

export type HitTargetType = 'node' | 'button' | 'input' | 'panel' | 'scene' | 'none';

// Control mode types for Vision Pro-style interaction
export type ControlMode = 'auto' | 'single-left' | 'single-right' | 'dual';
export type HandActivity = 'inactive' | 'resting' | 'pointing' | 'active' | 'selecting';

export interface HitTarget {
    type: HitTargetType;
    elementId?: string;
    element?: HTMLElement;
    nodeData?: any;
    position: { x: number; y: number; z?: number };
}

export interface HandState {
    detected: boolean;
    gesture: GestureType;
    position: { x: number; y: number; z: number };
    palmRotation: { pitch: number; yaw: number; roll: number };
    confidence: number;
    landmarks: any[] | null;
    // Enhanced Vision Pro-style properties
    activity: HandActivity;
    pinchStrength: number; // 0-1, how close thumb and index are
    isPinching: boolean;
    pinchStartTime: number;
    velocity: { x: number; y: number; z: number };
}

export interface DwellState {
    active: boolean;
    progress: number; // 0 to 1
    startTime: number;
}

export interface GestureSettings {
    showHandSkeleton: boolean;
    sensitivity: number;
    // Vision Pro-style settings
    pinchThreshold: number; // Distance threshold for pinch detection
    pinchHoldTime: number; // Time to hold pinch for drag mode
    smoothingFactor: number; // Skeleton movement smoothing
    
    // Additional settings
    dwellTimeMs: number;
    audioFeedback: boolean;
}

export interface GestureContextState {
    // Hand states
    leftHand: HandState;
    rightHand: HandState;
    dominantHand: 'left' | 'right';

    // Control mode (Vision Pro-style)
    controlMode: ControlMode;
    primaryHand: 'left' | 'right';

    // Gesture state
    activeGesture: GestureType;
    currentAction: GestureAction;
    previousGesture: GestureType;
    
    // Dwell state
    dwellState: DwellState;

    // Targeting
    currentTarget: HitTarget;

    // Grab/drag state
    isGrabbing: boolean;
    grabbedTarget: HitTarget | null;
    dragOffset: { x: number; y: number };

    // Two-hand state
    twoHandActive: boolean;
    twoHandDistance: number;
    twoHandRotation: number;
    initialTwoHandDistance: number;

    // Tracking state
    isTracking: boolean;
    cameraActive: boolean;
    gestureMode: boolean; // true = gesture control, false = mouse control

    // Settings
    settings: GestureSettings;

    // Actions
    setLeftHand: (hand: HandState) => void;
    setRightHand: (hand: HandState) => void;
    setCurrentTarget: (target: HitTarget) => void;
    setActiveGesture: (gesture: GestureType) => void;
    setCurrentAction: (action: GestureAction) => void;
    setIsGrabbing: (grabbing: boolean) => void;
    setGrabbedTarget: (target: HitTarget | null) => void;
    setIsTracking: (tracking: boolean) => void;
    setCameraActive: (active: boolean) => void;
    setGestureMode: (mode: boolean) => void;
    setControlMode: (mode: ControlMode) => void;
    setPrimaryHand: (hand: 'left' | 'right') => void;
    updateSettings: (settings: Partial<GestureSettings>) => void;
    triggerAction: (action: GestureAction, target?: HitTarget) => void;
}

// ============================================================================
// DEFAULT VALUES
// ============================================================================

const defaultHandState: HandState = {
    detected: false,
    gesture: 'none',
    position: { x: 0.5, y: 0.5, z: 0 },
    palmRotation: { pitch: 0, yaw: 0, roll: 0 },
    confidence: 0,
    landmarks: null,
    // Vision Pro-style properties
    activity: 'inactive',
    pinchStrength: 0,
    isPinching: false,
    pinchStartTime: 0,
    velocity: { x: 0, y: 0, z: 0 },
};

const defaultSettings: GestureSettings = {
    showHandSkeleton: true, // Enable by default for Vision Pro experience
    sensitivity: 1.0,
    // Vision Pro-style settings
    pinchThreshold: 0.05,
    pinchHoldTime: 300,
    smoothingFactor: 0.3,
    
    // Default additional settings
    dwellTimeMs: 1000,
    audioFeedback: true,
};

const defaultHitTarget: HitTarget = {
    type: 'none',
    position: { x: 0.5, y: 0.5 },
};

const defaultDwellState: DwellState = {
    active: false,
    progress: 0,
    startTime: 0,
};



// ============================================================================
// CONTEXT
// ============================================================================

const GestureContext = createContext<GestureContextState | null>(null);

export const useGesture = () => {
    const context = useContext(GestureContext);
    if (!context) {
        throw new Error('useGesture must be used within a GestureProvider');
    }
    return context;
};

// ============================================================================
// PROVIDER
// ============================================================================

interface GestureProviderProps {
    children: ReactNode;
    onAction?: (action: GestureAction, target?: HitTarget) => void;
}

export const GestureProvider = ({ children, onAction }: GestureProviderProps) => {
    // Hand states
    const [leftHand, setLeftHand] = useState<HandState>(defaultHandState);
    const [rightHand, setRightHand] = useState<HandState>(defaultHandState);
    const [dominantHand] = useState<'left' | 'right'>('right');

    // Control mode (Vision Pro-style)
    const [controlMode, setControlMode] = useState<ControlMode>('auto');
    const [primaryHand, setPrimaryHand] = useState<'left' | 'right'>('right');

    // Gesture state
    const [activeGesture, setActiveGesture] = useState<GestureType>('none');
    const [currentAction, setCurrentAction] = useState<GestureAction>('idle');
    const [previousGesture, setPreviousGesture] = useState<GestureType>('none');
    
    // Dwell state
    const [dwellState] = useState<DwellState>(defaultDwellState);

    // Targeting
    const [currentTarget, setCurrentTarget] = useState<HitTarget>(defaultHitTarget);

    // Grab/drag state
    const [isGrabbing, setIsGrabbing] = useState(false);
    const [grabbedTarget, setGrabbedTarget] = useState<HitTarget | null>(null);
    const dragOffset = { x: 0, y: 0 }; // Keep as static for now

    // Two-hand state
    const [twoHandActive, setTwoHandActive] = useState(false);
    const [twoHandDistance, setTwoHandDistance] = useState(0);
    const [twoHandRotation, setTwoHandRotation] = useState(0);
    const [initialTwoHandDistance, setInitialTwoHandDistance] = useState(0);
    const [initialTwoHandRotation, setInitialTwoHandRotation] = useState(0);

    // Tracking state
    const [isTracking, setIsTracking] = useState(false);
    const [cameraActive, setCameraActive] = useState(false);
    const [gestureMode, setGestureMode] = useState(false);

    // Settings
    const [settings, setSettings] = useState<GestureSettings>(defaultSettings);

    // Refs for dwell timing


    // Update previous gesture when active gesture changes
    useEffect(() => {
        if (activeGesture !== previousGesture) {
            setPreviousGesture(activeGesture);
        }
    }, [activeGesture]);

    // Auto control mode detection
    useEffect(() => {
        if (controlMode !== 'auto') return;

        // Auto-determine primary hand based on detection
        if (leftHand.detected && !rightHand.detected) {
            setPrimaryHand('left');
        } else if (rightHand.detected && !leftHand.detected) {
            setPrimaryHand('right');
        } else if (leftHand.detected && rightHand.detected) {
            // Both hands detected - keep existing primary or default to right
            // Primary hand will be used for cursor control
        }
    }, [leftHand.detected, rightHand.detected, controlMode]);

    // Two-hand detection with initial distance tracking for gestures
    useEffect(() => {
        if (leftHand.detected && rightHand.detected) {
            // Calculate distance between hands
            const dx = leftHand.position.x - rightHand.position.x;
            const dy = leftHand.position.y - rightHand.position.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (!twoHandActive) {
                // Just activated two-hand mode, record initial distance
                setInitialTwoHandDistance(distance);
                setTwoHandActive(true);
            }

            setTwoHandDistance(distance);
            // Calculate rotation angle
            const angle = Math.atan2(dy, dx) * (180 / Math.PI);
            setTwoHandRotation(angle);

            // Trigger Zoom Actions based on distance change
            if (initialTwoHandDistance > 0) {
                const delta = distance - initialTwoHandDistance;
                const threshold = 0.05; // 5% change

                if (delta > threshold) {
                    triggerAction('zoom_in');
                    // Update initial distance to create continuous steps
                    setInitialTwoHandDistance(distance);
                } else if (delta < -threshold) {
                    triggerAction('zoom_out');
                    setInitialTwoHandDistance(distance);
                }
            }

            // Trigger Rotate Actions based on angle change
            if (twoHandActive) {
                if (initialTwoHandRotation === 0) {
                    setInitialTwoHandRotation(angle);
                } else {
                    const angleDelta = angle - initialTwoHandRotation;
                    const angleThreshold = 8; // degrees
                    if (Math.abs(angleDelta) > angleThreshold) {
                        const norm = Math.max(-1, Math.min(1, angleDelta / 45));
                        triggerAction('rotate_scene', { type: 'scene', position: { x: norm, y: 0 } });
                        setInitialTwoHandRotation(angle);
                    }
                }
            }
        } else {
            setTwoHandActive(false);
            setInitialTwoHandDistance(0);
            setInitialTwoHandRotation(0);
        }
    }, [leftHand, rightHand, twoHandActive, initialTwoHandDistance, initialTwoHandRotation]);



    // Action trigger
    // Action trigger
    const triggerAction = useCallback((action: GestureAction, target?: HitTarget) => {
        setCurrentAction(action);

        // Always play sound for now, or add back setting separately if needed
        playActionSound(action);

        // Call external handler
        onAction?.(action, target);

        // Reset action after short delay
        setTimeout(() => setCurrentAction('idle'), 100);
    }, [onAction]);



    // Update settings
    const updateSettings = useCallback((newSettings: Partial<GestureSettings>) => {
        setSettings(prev => ({ ...prev, ...newSettings }));
    }, []);

    const contextValue: GestureContextState = {
        leftHand,
        rightHand,
        dominantHand,
        controlMode,
        primaryHand,
        activeGesture,
        currentAction,
        previousGesture,
        dwellState,
        currentTarget,
        isGrabbing,
        grabbedTarget,
        dragOffset,
        twoHandActive,
        twoHandDistance,
        twoHandRotation,
        initialTwoHandDistance,
        isTracking,
        cameraActive,
        gestureMode,
        settings,
        setLeftHand,
        setRightHand,
        setCurrentTarget,
        setActiveGesture,
        setCurrentAction,
        setIsGrabbing,
        setGrabbedTarget,
        setIsTracking,
        setCameraActive,
        setGestureMode,
        setControlMode,
        setPrimaryHand,
        updateSettings,
        triggerAction,
    };

    return (
        <GestureContext.Provider value={contextValue}>
            {children}
        </GestureContext.Provider>
    );
};

// ============================================================================
// HELPERS
// ============================================================================

const playActionSound = (action: GestureAction) => {
    // Create simple audio feedback using Web Audio API
    try {
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        // Different sounds for different actions
        // Different sounds for different actions
        switch (action) {
            case 'select':
                oscillator.frequency.value = 880; // A5
                oscillator.type = 'sine';
                gainNode.gain.value = 0.1;
                break;
            case 'grab':
                oscillator.frequency.value = 440; // A4
                oscillator.type = 'square';
                gainNode.gain.value = 0.05;
                break;
            default:
                oscillator.frequency.value = 660; // E5
                oscillator.type = 'sine';
                gainNode.gain.value = 0.05;
        }

        oscillator.start();
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.1);
        oscillator.stop(audioContext.currentTime + 0.1);
    } catch (e) {
        // Audio not available, ignore
    }
};

export default GestureContext;

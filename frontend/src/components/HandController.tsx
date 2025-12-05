import { useEffect, useRef, useState, useCallback } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { useGesture, type GestureType, type HitTarget, type GestureAction } from '../context/GestureContext';
import { HandSkeleton } from './VirtualCursor';
import { GestureOverlay, GestureTutorial } from './GestureOverlay';

// ============================================================================
// TYPES
// ============================================================================

interface HandControllerProps {
    onAction?: (action: GestureAction, target?: HitTarget) => void;
    showTutorialOnFirstUse?: boolean;
}

interface LandmarkPoint {
    x: number;
    y: number;
    z?: number;
}

// ============================================================================
// LANDMARK INDICES
// ============================================================================

const LANDMARKS = {
    WRIST: 0,
    THUMB_CMC: 1,
    THUMB_MCP: 2,
    THUMB_IP: 3,
    THUMB_TIP: 4,
    INDEX_MCP: 5,
    INDEX_PIP: 6,
    INDEX_DIP: 7,
    INDEX_TIP: 8,
    MIDDLE_MCP: 9,
    MIDDLE_PIP: 10,
    MIDDLE_DIP: 11,
    MIDDLE_TIP: 12,
    RING_MCP: 13,
    RING_PIP: 14,
    RING_DIP: 15,
    RING_TIP: 16,
    PINKY_MCP: 17,
    PINKY_PIP: 18,
    PINKY_DIP: 19,
    PINKY_TIP: 20,
} as const;

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const HandController = ({
    onAction,
    showTutorialOnFirstUse = true,
}: HandControllerProps) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [landmarker, setLandmarker] = useState<HandLandmarker | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [showTutorial, setShowTutorial] = useState(false);
    const requestRef = useRef<number>(0);

    // Previous state for delta calculations
    const prevPalmPositionRef = useRef<{ x: number; y: number } | null>(null);
    const prevInteractionPointRef = useRef<{ x: number; y: number } | null>(null);
    const lastGestureRef = useRef<GestureType>('none');
    const pinchStartPointRef = useRef<{ x: number; y: number } | null>(null);
    const pinchStartTimeRef = useRef<number>(0);
    const isDraggingRef = useRef<boolean>(false);
    // Fixed primary hand logic; no auto-switch needed
    const leftLastGestureRef = useRef<GestureType>('none');
    const leftPinchStartPointRef = useRef<{ x: number; y: number } | null>(null);
    const leftPinchStartTimeRef = useRef<number>(0);
    const leftIsDraggingRef = useRef<boolean>(false);

    // Gesture context
    const {
        setLeftHand,
        setRightHand,
        setCurrentTarget,
        setActiveGesture,
        setIsGrabbing,
        setGrabbedTarget,
        setIsTracking,
        setCameraActive,
        gestureMode,
        setGestureMode,
        settings,
        triggerAction,
        isGrabbing,
        grabbedTarget,
        leftHand,
        rightHand,
        primaryHand,
        
    } = useGesture();

    // ========================================================================
    // INITIALIZATION
    // ========================================================================

    useEffect(() => {
        const initLandmarker = async () => {
            try {
                setLoading(true);
                const vision = await FilesetResolver.forVisionTasks(
                    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
                );

                const handLandmarker = await HandLandmarker.createFromOptions(vision, {
                    baseOptions: {
                        modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
                        delegate: "GPU"
                    },
                    runningMode: "VIDEO",
                    numHands: 2
                });

                setLandmarker(handLandmarker);
                setLoading(false);

                // Check if first use
                if (showTutorialOnFirstUse && !localStorage.getItem('gesturesTutorialSeen')) {
                    setShowTutorial(true);
                    localStorage.setItem('gesturesTutorialSeen', 'true');
                }
            } catch (err) {
                setError('Failed to load hand tracking model');
                setLoading(false);
                console.error('HandLandmarker init error:', err);
            }
        };

        initLandmarker();
    }, [showTutorialOnFirstUse]);



    // ========================================================================
    // GESTURE DETECTION HELPERS
    // ========================================================================

    const getDistance = useCallback((p1: LandmarkPoint, p2: LandmarkPoint): number => {
        return Math.sqrt(
            Math.pow(p1.x - p2.x, 2) +
            Math.pow(p1.y - p2.y, 2) +
            Math.pow((p1.z || 0) - (p2.z || 0), 2)
        );
    }, []);

    const getPalmCenter = useCallback((landmarks: LandmarkPoint[]) => {
        return {
            x: (landmarks[LANDMARKS.WRIST].x + landmarks[LANDMARKS.MIDDLE_MCP].x) / 2,
            y: (landmarks[LANDMARKS.WRIST].y + landmarks[LANDMARKS.MIDDLE_MCP].y) / 2,
            z: ((landmarks[LANDMARKS.WRIST].z || 0) + (landmarks[LANDMARKS.MIDDLE_MCP].z || 0)) / 2,
        };
    }, []);

    const getPalmRotation = useCallback((landmarks: LandmarkPoint[]) => {
        const p1 = landmarks[LANDMARKS.WRIST];
        const p2 = landmarks[LANDMARKS.MIDDLE_MCP];

        // Simple calculation for basic orientation
        const pitch = Math.atan2(p2.y - p1.y, p2.z! - p1.z!);
        const roll = Math.atan2(p2.x - p1.x, p2.y - p1.y);

        return { pitch: pitch * (180 / Math.PI), yaw: 0, roll: roll * (180 / Math.PI) };
    }, []);

    // ========================================================================
    // GESTURE DETECTION
    // ========================================================================

    const detectGesture = useCallback((landmarks: LandmarkPoint[]): GestureType => {
        const thumbTip = landmarks[LANDMARKS.THUMB_TIP];
        const indexTip = landmarks[LANDMARKS.INDEX_TIP];

        // Calculate pinch distance
        const pinchDist = getDistance(thumbTip, indexTip);

        // Vision Pro Interaction:
        // Main gesture is PINCH.
        // We might also support drag (pinch + move) but that is inferred from state.

        if (pinchDist < (settings.pinchThreshold || 0.05)) {
            return 'pinch';
        }

        return 'open';
    }, [getDistance, settings.pinchThreshold]);

    // ========================================================================
    // HIT TESTING
    // ========================================================================

    const performHitTest = useCallback((point: { x: number; y: number }): HitTarget => {
        const screenX = point.x * window.innerWidth;
        const screenY = point.y * window.innerHeight;

        // Get element under interaction point
        const element = document.elementFromPoint(screenX, screenY) as HTMLElement;

        if (!element) {
            return { type: 'none', position: point };
        }

        // Check for gesture-interactive elements
        const gestureTarget = element.closest('[data-gesture-target]') as HTMLElement;
        if (gestureTarget) {
            const targetType = gestureTarget.dataset.gestureTarget as HitTarget['type'];
            return {
                type: targetType || 'button',
                elementId: gestureTarget.id || gestureTarget.dataset.gestureId,
                element: gestureTarget,
                position: point,
            };
        }

        // Check for buttons
        if (element.tagName === 'BUTTON' || element.closest('button')) {
            const btn = (element.closest('button') || element) as HTMLElement;
            return {
                type: 'button',
                elementId: btn.id || btn.innerText?.slice(0, 20),
                element: btn,
                position: point,
            };
        }

        // Check for inputs
        if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.closest('input')) {
            const input = (element.closest('input') || element) as HTMLElement;
            return {
                type: 'input',
                elementId: input.id,
                element: input,
                position: point,
            };
        }

        // Check for panels
        const panel = element.closest('[class*="panel"], [class*="overlay"], [class*="card"]') as HTMLElement;
        if (panel) {
            return {
                type: 'panel',
                elementId: panel.id || panel.className.split(' ')[0],
                element: panel,
                position: point,
            };
        }

        // Check if in 3D canvas area by bounds (works even when overlays are above)
        const canvas = document.querySelector('canvas') as HTMLElement | null;
        if (canvas) {
            const rect = canvas.getBoundingClientRect();
            if (screenX >= rect.left && screenX <= rect.right && screenY >= rect.top && screenY <= rect.bottom) {
                return {
                    type: 'scene',
                    position: point,
                };
            }
        }

        return { type: 'none', position: point };
    }, []);

    // ========================================================================
    // POINTER EVENT SIMULATION HELPERS
    // ========================================================================

    const dispatchPointerEvent = (
        type: string,
        point: { x: number; y: number },
        buttons: number = 0,
        target?: HitTarget,
        pointerId: number = 1
    ) => {
        const screenX = point.x * window.innerWidth;
        const screenY = point.y * window.innerHeight;

        const elements = document.elementsFromPoint(screenX, screenY);

        let targetElement: HTMLElement | null = null;

        if (target?.element) {
            targetElement = target.element as HTMLElement;
        } else if (target?.type === 'scene') {
            // Force target to the canvas even if overlays capture pointer hit
            const canvasEl = document.querySelector('canvas') as HTMLElement | null;
            targetElement = canvasEl || (elements.find(el => (el as HTMLElement).tagName === 'CANVAS') as HTMLElement) || null;
        } else {
            const gestureEl = elements.find(el => (el as HTMLElement).closest('[data-gesture-target]')) as HTMLElement | undefined;
            targetElement = gestureEl || (elements.find(el => (el as HTMLElement).tagName === 'CANVAS') as HTMLElement) || (elements[0] as HTMLElement);
        }

        if (targetElement) {
            const event = new PointerEvent(type, {
                bubbles: true,
                cancelable: true,
                clientX: screenX,
                clientY: screenY,
                buttons,
                pointerId,
                pointerType: 'mouse',
                isPrimary: true,
            });
            targetElement.dispatchEvent(event);
        }
    };

    // ========================================================================
    // ACTION HANDLING
    // ========================================================================

        const handleGestureAction = useCallback((
            gesture: GestureType,
            rawInteractionPoint: { x: number; y: number },
            landmarks: LandmarkPoint[],
            prevGesture: GestureType
        ) => {
            // 0. SMOOTHING
            // Apply smoothing to the interaction point
            let interactionPoint = rawInteractionPoint;
            if (prevInteractionPointRef.current) {
                const factor = settings.smoothingFactor || 0.3;
                interactionPoint = {
                    x: prevInteractionPointRef.current.x + (rawInteractionPoint.x - prevInteractionPointRef.current.x) * factor,
                    y: prevInteractionPointRef.current.y + (rawInteractionPoint.y - prevInteractionPointRef.current.y) * factor,
                };
            }
            prevInteractionPointRef.current = interactionPoint;

            const target = performHitTest(interactionPoint);
            setCurrentTarget(target);

            // 1. HOVER (Move)
            // Always dispatch pointermove for hover effects
            const isPinching = gesture === 'pinch';
            if (isPinching && pinchStartPointRef.current) {
                const dx = interactionPoint.x - pinchStartPointRef.current.x;
                const dy = interactionPoint.y - pinchStartPointRef.current.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                const dragThreshold = 0.02;
                if (dist > dragThreshold) {
                    isDraggingRef.current = true;
                }
            }
            const moveButtons = isPinching && isDraggingRef.current ? 1 : 0;
            dispatchPointerEvent('pointermove', interactionPoint, moveButtons, target, 1);

            // 2. PINCH START (Click Down)
            if (prevGesture !== 'pinch' && gesture === 'pinch') {
                triggerAction('select', target);
                dispatchPointerEvent('pointerdown', interactionPoint, 1, target, 1);
                pinchStartPointRef.current = interactionPoint;
                pinchStartTimeRef.current = Date.now();
                isDraggingRef.current = false;

                // If movable target, start grabbing
                if (target.type === 'node' || target.type === 'panel') {
                    setIsGrabbing(true);
                    setGrabbedTarget(target);
                    triggerAction('grab', target);
                }
            }

            // 3. PINCH RELEASE (Click Up)
            if (prevGesture === 'pinch' && gesture !== 'pinch') {
                dispatchPointerEvent('pointerup', interactionPoint, 0, target, 1);
                
                if (isGrabbing) {
                    setIsGrabbing(false);
                    setGrabbedTarget(null);
                    triggerAction('release', grabbedTarget || undefined);
                } else {
                    const heldMs = Date.now() - pinchStartTimeRef.current;
                    const clickHoldMax = settings.pinchHoldTime || 300;
                    if (!isDraggingRef.current && heldMs <= clickHoldMax) {
                        // Only dispatch DOM click for non-scene targets; R3F handles scene clicks via pointer events
                        if (target.element && target.type !== 'scene') {
                            const screenX = interactionPoint.x * window.innerWidth;
                            const screenY = interactionPoint.y * window.innerHeight;
                            target.element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: screenX, clientY: screenY }));
                            target.element.click();
                        }
                    } else {
                        triggerAction('release', grabbedTarget || target);
                    }
                }
                pinchStartPointRef.current = null;
                pinchStartTimeRef.current = 0;
                isDraggingRef.current = false;
            }

            // 4. CONTINUOUS ACTIONS (Drag / Scroll)
            if (gesture === 'pinch') {
                const palmCenter = getPalmCenter(landmarks);

                // Dragging logic is handled by continuous mousemove (buttons=1) above
                // But we might need specific scene rotation logic if not handled by OrbitControls
                
                // If grabbing something specific
                if (isGrabbing) {
                    triggerAction('drag', grabbedTarget || target);
                }
                
                // Scene manipulation via Palm Drag (if not targeting UI)
                // This complements OrbitControls which should respond to the simulated mouse events
                else if (prevPalmPositionRef.current && (target.type === 'scene' || target.type === 'none')) {
                    // Manual rotation trigger removed in favor of simulated mouse drag
                    // which allows OrbitControls to handle smooth interaction naturally.
                }

                prevPalmPositionRef.current = palmCenter;
            } else {
                const palmCenter = getPalmCenter(landmarks);
                if (prevPalmPositionRef.current && (target.type === 'scene' || target.type === 'none')) {
                    const dx = palmCenter.x - prevPalmPositionRef.current.x;
                    const dy = palmCenter.y - prevPalmPositionRef.current.y;
                    const scale = 2.0;
                    if (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002) {
                        triggerAction('rotate_scene', { type: 'scene', position: { x: dx * scale, y: dy * scale } });
                    }
                }
                prevPalmPositionRef.current = palmCenter;
            }

        }, [
            performHitTest,
            setCurrentTarget,
            triggerAction,
            setIsGrabbing,
            setGrabbedTarget,
            isGrabbing,
            grabbedTarget,
            onAction,
            getPalmCenter,
            settings.smoothingFactor,
            settings.sensitivity,
        ]);

        const handleLeftSelectAction = useCallback((
            gesture: GestureType,
            rawInteractionPoint: { x: number; y: number },
        ) => {
            // Only process pinch for left-hand selection
            const target = performHitTest(rawInteractionPoint);

            // Only move while pinching; no hover cursor otherwise
            if (gesture === 'pinch' && leftPinchStartPointRef.current) {
                const dx = rawInteractionPoint.x - leftPinchStartPointRef.current.x;
                const dy = rawInteractionPoint.y - leftPinchStartPointRef.current.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                const dragThreshold = 0.02;
                if (dist > dragThreshold) {
                    leftIsDraggingRef.current = true;
                }
            }
            if (gesture === 'pinch') {
                const moveButtons = leftIsDraggingRef.current ? 1 : 0;
                dispatchPointerEvent('pointermove', rawInteractionPoint, moveButtons, target, 2);
            }

            // Pinch down
            if (leftLastGestureRef.current !== 'pinch' && gesture === 'pinch') {
                triggerAction('select', target);
                dispatchPointerEvent('pointerdown', rawInteractionPoint, 1, target, 2);
                leftPinchStartPointRef.current = rawInteractionPoint;
                leftPinchStartTimeRef.current = Date.now();
                leftIsDraggingRef.current = false;

                if (target.type === 'node' || target.type === 'panel') {
                    setIsGrabbing(true);
                    setGrabbedTarget(target);
                    triggerAction('grab', target);
                }
            }

            // Pinch release
            if (leftLastGestureRef.current === 'pinch' && gesture !== 'pinch') {
                dispatchPointerEvent('pointerup', rawInteractionPoint, 0, target, 2);

                if (isGrabbing) {
                    setIsGrabbing(false);
                    setGrabbedTarget(null);
                    triggerAction('release', grabbedTarget || undefined);
                } else {
                    const heldMs = Date.now() - leftPinchStartTimeRef.current;
                    const clickHoldMax = settings.pinchHoldTime || 300;
                    if (!leftIsDraggingRef.current && heldMs <= clickHoldMax) {
                        if (target.element && target.type !== 'scene') {
                            const screenX = rawInteractionPoint.x * window.innerWidth;
                            const screenY = rawInteractionPoint.y * window.innerHeight;
                            target.element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: screenX, clientY: screenY }));
                            target.element.click();
                        }
                    } else {
                        triggerAction('release', grabbedTarget || target);
                    }
                }

                leftPinchStartPointRef.current = null;
                leftPinchStartTimeRef.current = 0;
                leftIsDraggingRef.current = false;
            }

            // Do not rotate scene with left hand; open-hand gestures ignored for control

            leftLastGestureRef.current = gesture;
        }, [
            performHitTest,
            triggerAction,
            setIsGrabbing,
            setGrabbedTarget,
            isGrabbing,
            grabbedTarget,
            settings.pinchHoldTime,
        ]);

        // ========================================================================
        // MAIN PREDICTION LOOP
        // ========================================================================

        const predictWebcam = useCallback(() => {
            if (!videoRef.current || !landmarker) {
                requestRef.current = requestAnimationFrame(predictWebcam);
                return;
            }

            const startTimeMs = performance.now();

            if (videoRef.current.videoWidth > 0 && videoRef.current.videoHeight > 0) {
                const result = landmarker.detectForVideo(videoRef.current, startTimeMs);

                if (result.landmarks && result.landmarks.length > 0) {
                    setIsTracking(true);

                    // Process each detected hand
                    result.landmarks.forEach((landmarks, handIndex) => {
                        const handedness = result.handednesses?.[handIndex]?.[0];
                        const isLeft = handedness?.categoryName === 'Left';

                        // Mirror x coordinate for camera view
                        const mirroredLandmarks = landmarks.map(lm => ({
                            ...lm,
                            x: 1 - lm.x, // Mirror horizontally
                        }));

                        const gesture = detectGesture(mirroredLandmarks);
                        const palmCenter = getPalmCenter(mirroredLandmarks);
                        const palmRotation = getPalmRotation(mirroredLandmarks);

                        // Extra Vision Pro metrics
                        const thumbTip = mirroredLandmarks[LANDMARKS.THUMB_TIP];
                        const indexTip = mirroredLandmarks[LANDMARKS.INDEX_TIP];
                        const pinchDist = getDistance(thumbTip, indexTip);
                        const pinchStrength = Math.max(0, 1 - (pinchDist / 0.1));
                        const isPinching = gesture === 'pinch' || pinchStrength > 0.8;
                        const activity = isPinching ? 'selecting' : (gesture !== 'none' ? 'active' : 'resting');

                        const handState = {
                            detected: true,
                            gesture,
                            position: palmCenter,
                            palmRotation,
                            confidence: handedness?.score || 0.9,
                            landmarks: mirroredLandmarks,
                            activity: activity as any, // Cast to avoid type mismatch if differing
                            pinchStrength,
                            isPinching,
                            pinchStartTime: isPinching && !lastGestureRef.current ? Date.now() : 0,
                            velocity: { x: 0, y: 0, z: 0 },
                        };

                        if (isLeft) {
                            setLeftHand(handState);
                        } else {
                            setRightHand(handState);
                        }

                        // Drive interaction with Primary Hand (or Right hand by default)
                        // If primaryHand is not set, default to Right.
                        // Keep fixed primary logic: right hand controls rotation; left hand selection handled separately

                        const isPrimary = (primaryHand === 'left' && isLeft) || (primaryHand === 'right' && !isLeft);
                        
                        if (isPrimary && !isLeft) {
                            const indexTip = mirroredLandmarks[LANDMARKS.INDEX_TIP];
                            // Use Index Tip for precise interaction
                            const interactionPoint = { x: indexTip.x, y: indexTip.y };
                            
                            setActiveGesture(gesture);

                            handleGestureAction(
                                gesture,
                                interactionPoint,
                                mirroredLandmarks,
                                lastGestureRef.current
                            );
                            lastGestureRef.current = gesture;
                        }

                        // Left-hand selection independent of primary
                        if (isLeft) {
                            const indexTipLeft = mirroredLandmarks[LANDMARKS.INDEX_TIP];
                            const leftPoint = { x: indexTipLeft.x, y: indexTipLeft.y };
                            handleLeftSelectAction(
                                gesture,
                                leftPoint,
                            );
                        }
                    });

                    // Clear missing hands
                    if (result.landmarks.length === 1) {
                        const handedness = result.handednesses?.[0]?.[0];
                        const emptyHand = {
                            detected: false,
                            gesture: 'none' as const,
                            position: { x: 0.5, y: 0.5, z: 0 },
                            palmRotation: { pitch: 0, yaw: 0, roll: 0 },
                            confidence: 0,
                            landmarks: null,
                            activity: 'inactive' as const,
                            pinchStrength: 0,
                            isPinching: false,
                            pinchStartTime: 0,
                            velocity: { x: 0, y: 0, z: 0 },
                        };

                        if (handedness?.categoryName === 'Left') {
                            setRightHand(emptyHand);
                        } else {
                            setLeftHand(emptyHand);
                        }
                    }
                } else {
                    setIsTracking(false);
                    setActiveGesture('none');
                    const emptyHand = {
                        detected: false,
                        gesture: 'none' as const,
                        position: { x: 0.5, y: 0.5, z: 0 },
                        palmRotation: { pitch: 0, yaw: 0, roll: 0 },
                        confidence: 0,
                        landmarks: null,
                        activity: 'inactive' as const,
                        pinchStrength: 0,
                        isPinching: false,
                        pinchStartTime: 0,
                        velocity: { x: 0, y: 0, z: 0 },
                    };
                    setLeftHand(emptyHand);
                    setRightHand(emptyHand);
                }
            }

            requestRef.current = requestAnimationFrame(predictWebcam);
        }, [
            landmarker,
            setLeftHand,
            setRightHand,
            handleGestureAction,
            setActiveGesture,
            setIsTracking,
            detectGesture,
            getPalmCenter,
            getPalmRotation,
            getDistance,
        ]);

        // ========================================================================
        // CAMERA CONTROL
        // ========================================================================

        const enableCamera = useCallback(async () => {
            if (!landmarker) {
                console.log('HandController: Landmarker not ready');
                return;
            }

            try {
                console.log('HandController: Requesting camera access...');
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { width: 640, height: 480, facingMode: 'user' }
                });

                console.log('HandController: Camera stream obtained', stream);

                if (videoRef.current) {
                    videoRef.current.srcObject = stream;

                    // Wait for video to be ready
                    videoRef.current.onloadedmetadata = () => {
                        console.log('HandController: Video metadata loaded');
                        videoRef.current?.play().then(() => {
                            console.log('HandController: Video playing');
                            setCameraActive(true);
                            setGestureMode(true);
                            predictWebcam();
                        }).catch(err => {
                            console.error('HandController: Video play error:', err);
                        });
                    };
                } else {
                    console.error('HandController: Video ref is null');
                }
            } catch (err) {
                setError('Camera access denied');
                console.error('Camera access error:', err);
            }
        }, [landmarker, setCameraActive, setGestureMode, predictWebcam]);

        const disableCamera = useCallback(() => {
            if (videoRef.current?.srcObject) {
                const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
                tracks.forEach(track => track.stop());
                videoRef.current.srcObject = null;
            }
            setCameraActive(false);
            setGestureMode(false);
            if (requestRef.current) {
                cancelAnimationFrame(requestRef.current);
            }
        }, [setCameraActive, setGestureMode]);


        // ========================================================================
        // CLEANUP
        // ========================================================================

        useEffect(() => {
            return () => {
                if (requestRef.current) {
                    cancelAnimationFrame(requestRef.current);
                }
                disableCamera();
            };
        }, [disableCamera]);

        // ========================================================================
        // RENDER
        // ========================================================================

        // ... (previous code)



        // ... (rest of the component logic)

        // ========================================================================
        // RENDER
        // ========================================================================

        return (
            <>
                {/* Hidden canvas for debug drawing */}
                <canvas
                    ref={canvasRef}
                    className="hidden"
                    width={640}
                    height={480}
                />

                {/* Hand Skeletons - Vision Pro Style Overlay */}
                <HandSkeleton
                    landmarks={leftHand.landmarks}
                    hand="left"
                    isPrimary={primaryHand === 'left'}
                />
                <HandSkeleton
                    landmarks={rightHand.landmarks}
                    hand="right"
                    isPrimary={primaryHand === 'right'}
                />

                {/* Gesture Overlay HUD */}
                <GestureOverlay
                    visible={true}
                    position="bottom-right"
                />

                {/* Enable Button (when gesture mode is off) */}
                {!gestureMode && (
                    <div className="fixed bottom-5 right-5 z-50">
                        <button
                            onClick={enableCamera}
                            disabled={loading}
                            className={`px-5 py-3 rounded-xl font-bold text-sm transition-all duration-300 flex items-center gap-2 ${loading
                                ? 'bg-gray-700 text-gray-400 cursor-wait'
                                : error
                                    ? 'bg-red-600/20 text-red-400 border border-red-500/30'
                                    : 'bg-gradient-to-r from-cyan-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 text-white shadow-lg shadow-cyan-500/30'
                                }`}
                        >
                            {loading ? (
                                <>
                                    <span className="animate-spin">⏳</span>
                                    Loading AI...
                                </>
                            ) : error ? (
                                <>
                                    <span>❌</span>
                                    {error}
                                </>
                            ) : (
                                <>
                                    <span>🖐️</span>
                                    Enable VR Controls
                                </>
                            )}
                        </button>
                    </div>
                )}


                {/* Tutorial Modal */}
                <GestureTutorial
                    visible={showTutorial}
                    onClose={() => setShowTutorial(false)}
                />

                {/* Camera Preview - Positioned on left side to avoid overlap with Gesture panel */}
                <div className={`fixed bottom-5 left-5 z-50 transition-all duration-300 ${gestureMode ? 'opacity-100 scale-100' : 'opacity-0 scale-90 pointer-events-none'}`}>
                    <div className="relative overflow-hidden rounded-xl border border-cyan-500/30 shadow-2xl w-52 h-40 bg-black/90 backdrop-blur-xl">
                        <video
                            ref={videoRef}
                            autoPlay
                            playsInline
                            muted
                            className="w-full h-full object-cover transform scale-x-[-1]"
                        />
                        {gestureMode && (
                            <>
                                <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-black/60 px-2 py-1 rounded-full">
                                    <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                                    <span className="text-[9px] text-white/80 font-medium">LIVE</span>
                                </div>
                                <button
                                    onClick={disableCamera}
                                    className="absolute top-2 right-2 p-1.5 bg-black/60 rounded-full hover:bg-red-500/70 transition-colors"
                                >
                                    <span className="text-xs">✕</span>
                                </button>
                                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                                    <span className="text-[10px] text-cyan-400">🖐️ Hand Tracking Active</span>
                                </div>
                            </>
                        )}
                        {!gestureMode && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-gray-400 text-xs">
                                Camera ready
                            </div>
                        )}
                    </div>
                </div>
            </>
        );
    };

    export default HandController;

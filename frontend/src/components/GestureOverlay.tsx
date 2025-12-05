import { useGesture } from '../context/GestureContext';
import { X, Hand, Settings, Volume2, VolumeX, Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

// ============================================================================
// GESTURE OVERLAY - HUD for gesture status and settings
// ============================================================================

interface GestureOverlayProps {
    visible?: boolean;
    position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
    compact?: boolean;
}

export const GestureOverlay = ({
    visible = true,
    position = 'bottom-right',
    compact = false,
}: GestureOverlayProps) => {
    const {
        leftHand,
        rightHand,
        activeGesture,
        currentAction,
        currentTarget,
        dwellState,
        isGrabbing,
        twoHandActive,
        gestureMode,
        settings,
        updateSettings,
        setGestureMode,
        primaryHand,
    } = useGesture();

    const [showSettings, setShowSettings] = useState(false);

    if (!visible) return null;

    // Position classes
    const positionClasses = {
        'top-left': 'top-4 left-4',
        'top-right': 'top-4 right-4',
        'bottom-left': 'bottom-4 left-4',
        'bottom-right': 'bottom-4 right-4',
    };

    // Gesture descriptions for hints
    const gestureHints: Record<string, { action: string; hint: string }> = {
        none: { action: 'No gesture', hint: 'Show your hand to start' },
        open: { action: 'Navigate', hint: 'Move to rotate scene' },
        closed: { action: 'Grab', hint: 'Move to drag' },
        pinch: { action: 'Precision', hint: 'Zoom or select' },
        point: { action: 'Point', hint: 'Hold to select' },
        peace: { action: 'Menu', hint: 'Context actions' },
        thumbs_up: { action: 'Confirm', hint: 'Start scan' },
        thumbs_down: { action: 'Cancel', hint: 'Go back' },
        palm_down: { action: 'Dismiss', hint: 'Close panel' },
        grab_drag: { action: 'Dragging', hint: 'Release to drop' },
        two_pinch: { action: 'Scale', hint: 'Two-hand zoom' },
    };

    const currentHint = gestureHints[activeGesture] || gestureHints.none;

    // Compact mode - just a small indicator
    if (compact) {
        return (
            <div className={`fixed ${positionClasses[position]} z-50`}>
                <button
                    onClick={() => setGestureMode(!gestureMode)}
                    className={`p-3 rounded-full transition-all duration-300 ${gestureMode
                        ? 'bg-cyan-500/20 border border-cyan-500/50 shadow-lg shadow-cyan-500/20'
                        : 'bg-black/60 border border-white/10'
                        }`}
                >
                    <Hand
                        className={`w-5 h-5 ${gestureMode ? 'text-cyan-400' : 'text-gray-400'}`}
                    />
                </button>
            </div>
        );
    }

    return (
        <div className={`fixed ${positionClasses[position]} z-50 flex flex-col gap-2 items-end`}>
            {/* Settings Panel */}
            {showSettings && (
                <div className="bg-black/90 backdrop-blur-xl border border-white/10 rounded-2xl p-4 w-72 shadow-2xl animate-in slide-in-from-bottom-2">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-semibold text-white">Gesture Settings</h3>
                        <button
                            onClick={() => setShowSettings(false)}
                            className="p-1 hover:bg-white/10 rounded transition-colors"
                        >
                            <X className="w-4 h-4 text-gray-400" />
                        </button>
                    </div>

                    {/* Dwell Time Slider */}
                    <div className="mb-4">
                        <label className="text-[10px] text-gray-400 uppercase tracking-wider mb-1 block">
                            Dwell Time: {settings.dwellTimeMs}ms
                        </label>
                        <input
                            type="range"
                            min="300"
                            max="1500"
                            step="100"
                            value={settings.dwellTimeMs}
                            onChange={(e) => updateSettings({ dwellTimeMs: parseInt(e.target.value) })}
                            className="w-full accent-cyan-500"
                        />
                    </div>

                    {/* Toggle Options */}
                    <div className="space-y-2">
                        <button
                            onClick={() => updateSettings({ showHandSkeleton: !settings.showHandSkeleton })}
                            className={`w-full px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${settings.showHandSkeleton ? 'bg-cyan-500/20 border border-cyan-500/30' : 'bg-white/5'
                                }`}
                        >
                            <span className="text-xs text-gray-300">Hand Skeleton</span>
                            {settings.showHandSkeleton ? (
                                <Eye className="w-4 h-4 text-cyan-400" />
                            ) : (
                                <EyeOff className="w-4 h-4 text-gray-500" />
                            )}
                        </button>

                        <button
                            onClick={() => updateSettings({ audioFeedback: !settings.audioFeedback })}
                            className={`w-full px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${settings.audioFeedback ? 'bg-cyan-500/20 border border-cyan-500/30' : 'bg-white/5'
                                }`}
                        >
                            <span className="text-xs text-gray-300">Audio Feedback</span>
                            {settings.audioFeedback ? (
                                <Volume2 className="w-4 h-4 text-cyan-400" />
                            ) : (
                                <VolumeX className="w-4 h-4 text-gray-500" />
                            )}
                        </button>
                    </div>
                </div>
            )}

            {/* Gesture Status Card */}
            {gestureMode && (
                <div className="bg-black/80 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden w-64 shadow-xl">
                    {/* Header with Control Mode Indicator */}
                    <div className="px-3 py-2 bg-gradient-to-r from-cyan-500/20 to-purple-500/20 border-b border-white/10">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Hand className="w-4 h-4 text-cyan-400" />
                                <span className="text-xs font-semibold text-white">Hand Control</span>
                            </div>
                            {/* Control Mode Badge */}
                            <div className="flex items-center gap-1 px-2 py-0.5 bg-black/40 rounded-full">
                                {twoHandActive ? (
                                    <span className="text-[9px] font-bold text-purple-400">DUAL</span>
                                ) : (
                                    <span className="text-[9px] font-bold text-cyan-400">
                                        {leftHand.detected ? 'LEFT' : rightHand.detected ? 'RIGHT' : 'NONE'}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Hand Status Indicators */}
                        <div className="flex items-center gap-3 mt-2">
                            {/* Left Hand Indicator */}
                            <div className={`flex items-center gap-1.5 px-2 py-1 rounded-lg transition-all ${leftHand.detected
                                ? primaryHand === 'left'
                                    ? 'bg-cyan-500/30 border border-cyan-500/50'
                                    : 'bg-green-500/20 border border-green-500/30'
                                : 'bg-white/5 border border-white/10'
                                }`}>
                                <div className={`w-2 h-2 rounded-full transition-all ${leftHand.detected ? 'bg-green-400 animate-pulse' : 'bg-gray-600'
                                    }`} />
                                <span className={`text-[10px] font-medium ${leftHand.detected
                                    ? primaryHand === 'left' ? 'text-cyan-300' : 'text-green-300'
                                    : 'text-gray-500'
                                    }`}>
                                    L{primaryHand === 'left' && leftHand.detected && ' ★'}
                                </span>
                                {leftHand.detected && leftHand.isPinching && (
                                    <span className="text-[8px] text-yellow-400">🤏</span>
                                )}
                            </div>

                            {/* Right Hand Indicator */}
                            <div className={`flex items-center gap-1.5 px-2 py-1 rounded-lg transition-all ${rightHand.detected
                                ? primaryHand === 'right'
                                    ? 'bg-purple-500/30 border border-purple-500/50'
                                    : 'bg-green-500/20 border border-green-500/30'
                                : 'bg-white/5 border border-white/10'
                                }`}>
                                <div className={`w-2 h-2 rounded-full transition-all ${rightHand.detected ? 'bg-green-400 animate-pulse' : 'bg-gray-600'
                                    }`} />
                                <span className={`text-[10px] font-medium ${rightHand.detected
                                    ? primaryHand === 'right' ? 'text-purple-300' : 'text-green-300'
                                    : 'text-gray-500'
                                    }`}>
                                    R{primaryHand === 'right' && rightHand.detected && ' ★'}
                                </span>
                                {rightHand.detected && rightHand.isPinching && (
                                    <span className="text-[8px] text-yellow-400">🤏</span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Current Gesture */}
                    <div className="p-3 border-b border-white/10">
                        <div className="flex items-center justify-between mb-1">
                            <span className="text-2xl">
                                {getGestureEmoji(activeGesture)}
                            </span>
                            <div className="text-right">
                                <div className="text-sm font-bold text-white">{currentHint.action}</div>
                                <div className="text-[10px] text-gray-400">{currentHint.hint}</div>
                            </div>
                        </div>

                        {/* Dwell Progress */}
                        {dwellState.progress > 0 && dwellState.progress < 1 && (
                            <div className="mt-2">
                                <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-gradient-to-r from-cyan-400 to-green-400 transition-all duration-75"
                                        style={{ width: `${dwellState.progress * 100}%` }}
                                    />
                                </div>
                                <div className="text-[9px] text-gray-500 mt-0.5 text-center">
                                    Selecting...
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Current Action & Target */}
                    <div className="p-3 text-[10px] space-y-1">
                        {currentAction !== 'idle' && (
                            <div className="flex justify-between">
                                <span className="text-gray-500">Action:</span>
                                <span className="text-cyan-400 uppercase">{currentAction}</span>
                            </div>
                        )}
                        {currentTarget.type !== 'none' && (
                            <div className="flex justify-between">
                                <span className="text-gray-500">Target:</span>
                                <span className="text-yellow-400">{currentTarget.type}</span>
                            </div>
                        )}
                        {isGrabbing && (
                            <div className="flex justify-between">
                                <span className="text-gray-500">State:</span>
                                <span className="text-orange-400">Grabbing</span>
                            </div>
                        )}
                    </div>

                    {/* Gesture hints footer */}
                    <div className="px-3 py-2 bg-white/5 text-[9px] text-gray-500 flex flex-wrap gap-2">
                        <span>🤏 Zoom</span>
                        <span>✋ Rotate</span>
                        <span>👆 Select</span>
                        <span>👍 Confirm</span>
                    </div>
                </div>
            )}

            {/* Control Buttons */}
            <div className="flex gap-2">
                {/* Settings Button */}
                {gestureMode && (
                    <button
                        onClick={() => setShowSettings(!showSettings)}
                        className={`p-2 rounded-lg transition-all duration-300 ${showSettings
                            ? 'bg-cyan-500/20 border border-cyan-500/50'
                            : 'bg-black/60 border border-white/10 hover:bg-white/10'
                            }`}
                    >
                        <Settings className={`w-4 h-4 ${showSettings ? 'text-cyan-400' : 'text-gray-400'}`} />
                    </button>
                )}

                {/* Toggle Gesture Mode */}
                <button
                    onClick={() => setGestureMode(!gestureMode)}
                    className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all duration-300 flex items-center gap-2 ${gestureMode
                        ? 'bg-gradient-to-r from-cyan-500/30 to-purple-500/30 border border-cyan-500/50 text-white shadow-lg shadow-cyan-500/20'
                        : 'bg-black/60 border border-white/10 text-gray-400 hover:bg-white/10 hover:text-white'
                        }`}
                >
                    <Hand className="w-4 h-4" />
                    {gestureMode ? 'Gesture ON' : 'Enable Gestures'}
                </button>
            </div>
        </div>
    );
};

// ============================================================================
// HELPERS
// ============================================================================

const getGestureEmoji = (gesture: string): string => {
    const emojiMap: Record<string, string> = {
        none: '❓',
        open: '✋',
        closed: '✊',
        pinch: '🤏',
        point: '👆',
        peace: '✌️',
        thumbs_up: '👍',
        thumbs_down: '👎',
        palm_down: '🤚',
        grab_drag: '🫳',
        two_pinch: '🤲',
    };
    return emojiMap[gesture] || '❓';
};

// ============================================================================
// GESTURE TUTORIAL OVERLAY
// ============================================================================

interface GestureTutorialProps {
    visible: boolean;
    onClose: () => void;
}

export const GestureTutorial = ({ visible, onClose }: GestureTutorialProps) => {
    if (!visible) return null;

    const tutorials = [
        { emoji: '👆', name: 'Point', desc: 'Aim at targets. Hold to select.' },
        { emoji: '🤏', name: 'Pinch', desc: 'Quick select or zoom when moving.' },
        { emoji: '✋', name: 'Open Palm', desc: 'Move hand to rotate the scene.' },
        { emoji: '✊', name: 'Fist', desc: 'Grab and drag objects.' },
        { emoji: '✌️', name: 'Peace', desc: 'Open context menu.' },
        { emoji: '👍', name: 'Thumbs Up', desc: 'Confirm action / Start scan.' },
        { emoji: '👎', name: 'Thumbs Down', desc: 'Cancel / Go back.' },
        { emoji: '🤚', name: 'Palm Down', desc: 'Dismiss / Close panel.' },
    ];

    return (
        <div className="fixed inset-0 z-[10000] bg-black/80 backdrop-blur-xl flex items-center justify-center p-8">
            <div className="bg-black/90 border border-white/10 rounded-3xl p-8 max-w-2xl w-full shadow-2xl">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                        <Hand className="w-8 h-8 text-cyan-400" />
                        Gesture Controls
                    </h2>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                    >
                        <X className="w-6 h-6 text-gray-400" />
                    </button>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    {tutorials.map((item, i) => (
                        <div
                            key={i}
                            className="bg-white/5 rounded-xl p-4 flex items-center gap-4 border border-white/10"
                        >
                            <span className="text-4xl">{item.emoji}</span>
                            <div>
                                <div className="font-semibold text-white">{item.name}</div>
                                <div className="text-sm text-gray-400">{item.desc}</div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="mt-6 p-4 bg-cyan-500/10 border border-cyan-500/30 rounded-xl">
                    <div className="text-sm text-cyan-300">
                        <strong>💡 Tip:</strong> Use two hands for advanced gestures like zooming (both pinching)
                        or panning (both open palms moving).
                    </div>
                </div>

                <button
                    onClick={onClose}
                    className="mt-6 w-full py-3 bg-gradient-to-r from-cyan-500 to-purple-500 rounded-xl font-bold text-white shadow-lg shadow-cyan-500/25 hover:shadow-cyan-500/40 transition-shadow"
                >
                    Got it!
                </button>
            </div>
        </div>
    );
};

export default GestureOverlay;

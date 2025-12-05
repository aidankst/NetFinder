import { useState } from 'react';
import { Scan, Crosshair, Zap, Shield, Loader2, ChevronDown } from 'lucide-react';

interface ScanControlPanelProps {
    onScan: (target: string, scanType: string) => void;
    scanning: boolean;
    primaryColor: string;
}

const SCAN_TYPES = [
    { id: 'quick', name: 'Quick Scan', description: 'Fast port scan (top 100)', icon: Zap, time: '~30s' },
    { id: 'full', name: 'Full Scan', description: 'Comprehensive with OS detection', icon: Scan, time: '~5m' },
    { id: 'vuln', name: 'Vulnerability Scan', description: 'Check for known vulnerabilities', icon: Shield, time: '~10m' },
    { id: 'stealth', name: 'Stealth Scan', description: 'SYN scan for evasion', icon: Crosshair, time: '~2m' },
];

export const ScanControlPanel = ({ onScan, scanning, primaryColor }: ScanControlPanelProps) => {
    const [target, setTarget] = useState('');
    const [selectedType, setSelectedType] = useState('quick');
    const [showTypeDropdown, setShowTypeDropdown] = useState(false);

    const selectedScanType = SCAN_TYPES.find(t => t.id === selectedType) || SCAN_TYPES[0];
    const Icon = selectedScanType.icon;

    const handleScan = () => {
        if (!target.trim()) {
            setTarget('localhost');
        }
        onScan(target.trim() || 'localhost', selectedType);
    };

    return (
        <div className="bg-black/80 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden w-96" data-gesture-target="panel" data-gesture-id="scan-control">
            {/* Header */}
            <div
                className="p-3 border-b border-white/10 flex items-center gap-2"
                style={{ backgroundColor: `${primaryColor}10` }}
            >
                <Scan className="w-4 h-4" style={{ color: primaryColor }} />
                <span className="text-sm font-semibold text-white">Network Scanner</span>
            </div>

            {/* Target Input */}
            <div className="p-4 space-y-3">
                <div>
                    <label className="text-[10px] text-gray-400 uppercase tracking-wider mb-1 block">
                        Target
                    </label>
                    <input
                        type="text"
                        value={target}
                        onChange={(e) => setTarget(e.target.value)}
                        placeholder="IP, range (192.168.1.0/24), or hostname"
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500/50 transition-colors"
                        disabled={scanning}
                        data-gesture-target="input"
                        data-gesture-id="scan-target"
                    />
                </div>

                {/* Scan Type Selector */}
                <div>
                    <label className="text-[10px] text-gray-400 uppercase tracking-wider mb-1 block">
                        Scan Type
                    </label>
                    <div className="relative">
                        <button
                            onClick={() => setShowTypeDropdown(!showTypeDropdown)}
                            disabled={scanning}
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-left flex items-center justify-between hover:bg-white/10 transition-colors disabled:opacity-50"
                            data-gesture-target="button"
                            data-gesture-id="scan-type-dropdown"
                        >
                            <div className="flex items-center gap-2">
                                <Icon className="w-4 h-4" style={{ color: primaryColor }} />
                                <span className="text-white">{selectedScanType.name}</span>
                                <span className="text-gray-500 text-xs">{selectedScanType.time}</span>
                            </div>
                            <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${showTypeDropdown ? 'rotate-180' : ''}`} />
                        </button>

                        {showTypeDropdown && (
                            <div className="absolute top-full left-0 right-0 mt-1 bg-gray-900 border border-white/10 rounded-lg overflow-hidden z-10 shadow-xl">
                                {SCAN_TYPES.map(type => {
                                    const TypeIcon = type.icon;
                                    return (
                                        <button
                                            key={type.id}
                                            onClick={() => {
                                                setSelectedType(type.id);
                                                setShowTypeDropdown(false);
                                            }}
                                            className={`w-full px-3 py-2 text-left hover:bg-white/10 transition-colors flex items-center gap-3 ${type.id === selectedType ? 'bg-white/5' : ''
                                                }`}
                                        >
                                            <TypeIcon className="w-4 h-4" style={{ color: primaryColor }} />
                                            <div className="flex-1">
                                                <div className="text-sm text-white">{type.name}</div>
                                                <div className="text-[10px] text-gray-500">{type.description}</div>
                                            </div>
                                            <span className="text-[10px] text-gray-600">{type.time}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Scan Button */}
            <div className="p-4 pt-0">
                <button
                    onClick={handleScan}
                    disabled={scanning}
                    className="w-full py-3 rounded-lg font-bold text-sm transition-all duration-300 flex items-center justify-center gap-2 disabled:opacity-50"
                    data-gesture-target="button"
                    data-gesture-id="start-scan"
                    style={{
                        background: scanning
                            ? 'rgba(255,255,255,0.1)'
                            : `linear-gradient(135deg, ${primaryColor}, ${primaryColor}80)`,
                        boxShadow: scanning ? 'none' : `0 4px 20px ${primaryColor}40`
                    }}
                >
                    {scanning ? (
                        <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Scanning...</span>
                        </>
                    ) : (
                        <>
                            <Scan className="w-4 h-4" />
                            <span>Start Scan</span>
                        </>
                    )}
                </button>
            </div>
        </div>
    );
};

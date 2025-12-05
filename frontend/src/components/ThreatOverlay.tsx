import { Shield, AlertTriangle, Activity, Wifi, TrendingUp, TrendingDown } from 'lucide-react';

interface ThreatOverlayProps {
    totalNodes: number;
    totalVulnerabilities: number;
    criticalVulnerabilities: number;
    openPorts: number;
    isScanning: boolean;
    primaryColor: string;
}

export const ThreatOverlay = ({
    totalNodes,
    totalVulnerabilities,
    criticalVulnerabilities,
    openPorts,
    isScanning,
    primaryColor
}: ThreatOverlayProps) => {
    // Calculate threat level (0-100)
    const threatLevel = Math.min(100, Math.round(
        (criticalVulnerabilities * 30) +
        (totalVulnerabilities * 5) +
        (openPorts * 0.5)
    ));

    const getThreatColor = () => {
        if (threatLevel >= 70) return '#ff0040';
        if (threatLevel >= 40) return '#ffaa00';
        if (threatLevel >= 20) return '#ffff00';
        return '#00ff41';
    };

    const getThreatStatus = () => {
        if (threatLevel >= 70) return { text: 'CRITICAL', icon: AlertTriangle };
        if (threatLevel >= 40) return { text: 'WARNING', icon: AlertTriangle };
        if (threatLevel >= 20) return { text: 'MODERATE', icon: Shield };
        return { text: 'SECURE', icon: Shield };
    };

    const status = getThreatStatus();
    const StatusIcon = status.icon;
    const threatColor = getThreatColor();

    return (
        <div className="bg-black/60 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden">
            {/* Threat Level Header */}
            <div
                className="p-4 border-b border-white/10"
                style={{ background: `linear-gradient(135deg, ${threatColor}20, transparent)` }}
            >
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div
                            className="w-12 h-12 rounded-xl flex items-center justify-center animate-pulse"
                            style={{ backgroundColor: `${threatColor}30` }}
                        >
                            <StatusIcon className="w-6 h-6" style={{ color: threatColor }} />
                        </div>
                        <div>
                            <div className="text-[10px] text-gray-400 uppercase tracking-wider">Threat Level</div>
                            <div className="text-xl font-bold" style={{ color: threatColor }}>
                                {status.text}
                            </div>
                        </div>
                    </div>
                    <div className="text-right">
                        <div
                            className="text-4xl font-black tabular-nums"
                            style={{ color: threatColor }}
                        >
                            {threatLevel}
                        </div>
                        <div className="text-[10px] text-gray-500">/ 100</div>
                    </div>
                </div>

                {/* Progress bar */}
                <div className="mt-3 h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div
                        className="h-full rounded-full transition-all duration-1000 ease-out"
                        style={{
                            width: `${threatLevel}%`,
                            background: `linear-gradient(90deg, ${threatColor}, ${threatColor}80)`
                        }}
                    />
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-px bg-white/5">
                <StatCard
                    icon={<Wifi className="w-4 h-4" />}
                    label="Devices"
                    value={totalNodes}
                    color={primaryColor}
                    trend={isScanning ? 'scanning' : undefined}
                />
                <StatCard
                    icon={<Activity className="w-4 h-4" />}
                    label="Open Ports"
                    value={openPorts}
                    color="#00ff41"
                />
                <StatCard
                    icon={<AlertTriangle className="w-4 h-4" />}
                    label="Vulnerabilities"
                    value={totalVulnerabilities}
                    color={totalVulnerabilities > 0 ? '#ffaa00' : '#00ff41'}
                    trend={totalVulnerabilities > 5 ? 'up' : undefined}
                />
                <StatCard
                    icon={<Shield className="w-4 h-4" />}
                    label="Critical"
                    value={criticalVulnerabilities}
                    color={criticalVulnerabilities > 0 ? '#ff0040' : '#00ff41'}
                    pulse={criticalVulnerabilities > 0}
                />
            </div>

            {/* Scanning indicator */}
            {isScanning && (
                <div className="p-3 border-t border-white/10 flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                    <span className="text-xs text-cyan-400 animate-pulse">Scanning network...</span>
                </div>
            )}
        </div>
    );
};

interface StatCardProps {
    icon: React.ReactNode;
    label: string;
    value: number;
    color: string;
    trend?: 'up' | 'down' | 'scanning';
    pulse?: boolean;
}

const StatCard = ({ icon, label, value, color, trend, pulse }: StatCardProps) => (
    <div className="p-3 bg-black/40 flex items-center justify-between">
        <div className="flex items-center gap-2">
            <div style={{ color }}>{icon}</div>
            <span className="text-[10px] text-gray-400 uppercase tracking-wider">{label}</span>
        </div>
        <div className="flex items-center gap-1">
            <span
                className={`text-lg font-bold tabular-nums ${pulse ? 'animate-pulse' : ''}`}
                style={{ color }}
            >
                {value}
            </span>
            {trend === 'up' && <TrendingUp className="w-3 h-3 text-red-400" />}
            {trend === 'down' && <TrendingDown className="w-3 h-3 text-green-400" />}
            {trend === 'scanning' && (
                <div className="w-3 h-3 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
            )}
        </div>
    </div>
);

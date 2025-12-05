import type { NodeData } from './NetworkScene';
import { Shield, Activity, AlertTriangle, Wifi, Server, X } from 'lucide-react';

interface NodeDetailPanelProps {
    node: NodeData | null;
    onClose: () => void;
    primaryColor: string;
}

const SEVERITY_COLORS = {
    critical: { bg: 'bg-red-900/50', text: 'text-red-400', border: 'border-red-500/50' },
    high: { bg: 'bg-orange-900/50', text: 'text-orange-400', border: 'border-orange-500/50' },
    medium: { bg: 'bg-yellow-900/50', text: 'text-yellow-400', border: 'border-yellow-500/50' },
    low: { bg: 'bg-blue-900/50', text: 'text-blue-400', border: 'border-blue-500/50' },
    info: { bg: 'bg-cyan-900/50', text: 'text-cyan-400', border: 'border-cyan-500/50' },
};

export const NodeDetailPanel = ({ node, onClose, primaryColor }: NodeDetailPanelProps) => {
    if (!node) return null;

    const openPorts = node.ports?.filter(p => p.state === 'open') || [];
    const vulnCount = node.vulnerabilities?.length || 0;
    const criticalVulns = node.vulnerabilities?.filter(v => v.severity === 'critical').length || 0;

    const getTypeIcon = () => {
        switch (node.type) {
            case 'router': return <Wifi className="w-5 h-5" />;
            case 'server': return <Server className="w-5 h-5" />;
            default: return <Activity className="w-5 h-5" />;
        }
    };

    return (
        <div
            className="absolute top-20 right-6 w-80 bg-black/90 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden shadow-2xl z-20 pointer-events-auto"
            data-gesture-target="panel"
            data-gesture-id="node-detail"
        >
            {/* Header */}
            <div
                className="p-4 border-b border-white/10 flex items-center justify-between"
                style={{ backgroundColor: `${primaryColor}15` }}
            >
                <div className="flex items-center gap-3">
                    <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: `${primaryColor}30`, color: primaryColor }}
                    >
                        {getTypeIcon()}
                    </div>
                    <div>
                        <h3 className="font-bold text-white">{node.hostname || node.ip}</h3>
                        <p className="text-xs text-gray-400">{node.ip}</p>
                    </div>
                </div>
                <button
                    onClick={onClose}
                    className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                    <X className="w-4 h-4 text-gray-400" />
                </button>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-3 gap-2 p-4 border-b border-white/10">
                <div className="text-center">
                    <div className="text-2xl font-bold" style={{ color: primaryColor }}>
                        {openPorts.length}
                    </div>
                    <div className="text-[10px] text-gray-400 uppercase tracking-wider">Open Ports</div>
                </div>
                <div className="text-center">
                    <div className={`text-2xl font-bold ${vulnCount > 0 ? 'text-red-400' : 'text-green-400'}`}>
                        {vulnCount}
                    </div>
                    <div className="text-[10px] text-gray-400 uppercase tracking-wider">Vulns</div>
                </div>
                <div className="text-center">
                    <div className={`text-2xl font-bold ${criticalVulns > 0 ? 'text-red-500' : 'text-gray-500'}`}>
                        {criticalVulns}
                    </div>
                    <div className="text-[10px] text-gray-400 uppercase tracking-wider">Critical</div>
                </div>
            </div>

            {/* Open Ports */}
            {openPorts.length > 0 && (
                <div className="p-4 border-b border-white/10">
                    <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                        <Shield className="w-3 h-3" /> Open Ports
                    </h4>
                    <div className="flex flex-wrap gap-1">
                        {openPorts.map(port => (
                            <span
                                key={port.number}
                                className="px-2 py-1 bg-green-900/30 border border-green-500/30 rounded text-xs text-green-400"
                                title={port.service || 'unknown'}
                            >
                                {port.number}{port.service ? `/${port.service}` : ''}
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {/* Vulnerabilities */}
            {node.vulnerabilities && node.vulnerabilities.length > 0 && (
                <div className="p-4 max-h-48 overflow-y-auto">
                    <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                        <AlertTriangle className="w-3 h-3" /> Vulnerabilities
                    </h4>
                    <div className="space-y-2">
                        {node.vulnerabilities.map(vuln => {
                            const colors = SEVERITY_COLORS[vuln.severity];
                            return (
                                <div
                                    key={vuln.id}
                                    className={`p-2 rounded-lg ${colors.bg} border ${colors.border}`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className={`text-xs font-semibold uppercase ${colors.text}`}>
                                            {vuln.severity}
                                        </span>
                                        <span className="text-[10px] text-gray-500">{vuln.id}</span>
                                    </div>
                                    <p className="text-xs text-gray-300 mt-1 line-clamp-2">{vuln.title}</p>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* No data placeholder */}
            {openPorts.length === 0 && (!node.vulnerabilities || node.vulnerabilities.length === 0) && (
                <div className="p-8 text-center text-gray-500 text-sm">
                    No port or vulnerability data available.
                    <br />
                    <span className="text-xs">Run a detailed scan for more info.</span>
                </div>
            )}
        </div>
    );
};

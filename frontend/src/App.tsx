import { useState, useEffect, useRef, useCallback } from 'react';
import { NetworkScene, type NodeData } from './components/NetworkScene';
import { HandController } from './components/HandController';
import { NodeDetailPanel } from './components/NodeDetailPanel';
import { ScanControlPanel } from './components/ScanControlPanel';
import { ThreatOverlay } from './components/ThreatOverlay';
import { GestureProvider, type GestureAction, type HitTarget } from './context/GestureContext';
import { Shield, Radio, Activity, Terminal, Maximize2, Minimize2 } from 'lucide-react';

const COLORS = {
  NeonBlue: '#00f3ff',
  CyberYellow: '#ffd700',
  MatrixGreen: '#00ff41',
  PlasmaPurple: '#ff00ff',
  CyberPink: '#ff0080',
};

function AppContent() {
  const [scaleFactor] = useState(1);
  const [primaryColor, setPrimaryColor] = useState(COLORS.NeonBlue);
  const [scanning, setScanning] = useState(false);
  const [scanData, setScanData] = useState<NodeData[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [selectedNode, setSelectedNode] = useState<NodeData | null>(null);
  const [rotationDelta, setRotationDelta] = useState({ x: 0, y: 0 });
  const [zoomDelta, setZoomDelta] = useState(0);
  const [expandedLogs, setExpandedLogs] = useState(false);
  const ws = useRef<WebSocket | null>(null);

  // Add log helper (declared before useEffect that uses it)
  const addLog = useCallback((message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [...prev.slice(-50), `[${timestamp}] ${message}`]);
  }, []);

  // Calculate stats
  const totalVulnerabilities = scanData.reduce((sum, node) => sum + (node.vulnerabilities?.length || 0), 0);
  const criticalVulnerabilities = scanData.reduce((sum, node) =>
    sum + (node.vulnerabilities?.filter(v => v.severity === 'critical').length || 0), 0);
  const totalOpenPorts = scanData.reduce((sum, node) =>
    sum + (node.ports?.filter(p => p.state === 'open').length || 0), 0);

  // Initial Mock Data
  useEffect(() => {
    setScanData([
      {
        id: 'router',
        ip: '192.168.1.1',
        hostname: 'gateway.local',
        type: 'router',
        position: [0, 0, 0],
        connections: [],
        ports: [
          { number: 80, service: 'http', state: 'open' },
          { number: 443, service: 'https', state: 'open' },
          { number: 22, service: 'ssh', state: 'open' },
        ]
      },
      {
        id: 'dev1',
        ip: '192.168.1.10',
        hostname: 'workstation-01',
        type: 'device',
        position: [3, 1, 2],
        connections: ['router'],
        ports: [
          { number: 22, service: 'ssh', state: 'open' },
          { number: 3389, service: 'rdp', state: 'filtered' },
        ]
      },
      {
        id: 'dev2',
        ip: '192.168.1.15',
        hostname: 'web-server',
        type: 'server',
        position: [-3, 2, -1],
        connections: ['router'],
        ports: [
          { number: 80, service: 'http', state: 'open' },
          { number: 443, service: 'https', state: 'open' },
          { number: 3306, service: 'mysql', state: 'open' },
        ],
        vulnerabilities: [
          { id: 'CVE-2023-1234', severity: 'high', title: 'SQL Injection in MySQL 5.7' },
          { id: 'CVE-2023-5678', severity: 'medium', title: 'XSS in Apache mod_proxy' },
        ]
      },
      {
        id: 'dev3',
        ip: '192.168.1.20',
        hostname: 'legacy-system',
        type: 'vulnerable',
        position: [2, -1, -3],
        connections: ['router'],
        ports: [
          { number: 23, service: 'telnet', state: 'open' },
          { number: 21, service: 'ftp', state: 'open' },
        ],
        vulnerabilities: [
          { id: 'CVE-2022-0001', severity: 'critical', title: 'Remote Code Execution in Telnet Service' },
          { id: 'CVE-2022-0002', severity: 'high', title: 'Anonymous FTP Access Enabled' },
          { id: 'CVE-2022-0003', severity: 'medium', title: 'Outdated SSL/TLS Version' },
        ]
      },
    ]);
    setLogs(['[SYSTEM] NetFinder v2.0 initialized.', '[INFO] Ready to scan network.', '[GESTURE] VR controls available - click Enable VR Controls']);
  }, []);

  // WebSocket Connection with reconnection
  useEffect(() => {
    let socket: WebSocket | null = null;
    let reconnectAttempts = 0;
    const maxReconnectAttempts = 5;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      socket = new WebSocket('ws://localhost:8000/ws');

      socket.onopen = () => {
        reconnectAttempts = 0;
        addLog('[CONNECTED] Backend agent online.');
      };

      socket.onmessage = (event) => {
        const message = JSON.parse(event.data);

        if (message.status === 'scanning' || message.status === 'scanning_ports' || message.status === 'scanning_vulnerabilities') {
          addLog(`[SCAN] Scanning ${message.target}...`);
        } else if (message.status === 'complete') {
          setScanning(false);
          const data = message.data;

          if (data && data.hosts) {
            // Get ports and vulnerabilities from the response
            const portsMap = data.ports || {};
            const vulnsList = data.vulnerabilities || [];

            const newNodes = data.hosts.map((host: any, index: number) => {
              // Get ports for this specific host
              const hostPorts = portsMap[host.ip] || [];

              // Get vulnerabilities that affect this host's ports
              const hostVulns = vulnsList.filter((v: any) => {
                if (!v.affected_port) return false;
                return hostPorts.some((p: any) => p.number === v.affected_port);
              });

              // Determine node type based on vulnerabilities and services
              let nodeType: 'device' | 'server' | 'router' | 'vulnerable' = 'device';
              if (hostVulns.some((v: any) => v.severity === 'critical' || v.severity === 'high')) {
                nodeType = 'vulnerable';
              } else if (hostPorts.some((p: any) =>
                ['http', 'https', 'ssh', 'ftp', 'mysql', 'postgresql', 'domain'].includes(p.service)
              )) {
                nodeType = 'server';
              }

              // Calculate position in a circular pattern for better visualization
              const totalHosts = data.hosts.length;
              const angle = (index / totalHosts) * Math.PI * 2;
              const radius = 4 + (index % 2) * 2; // Alternate between inner and outer ring

              return {
                id: `host-${host.ip.replace(/\./g, '-')}`,
                ip: host.ip,
                hostname: host.hostname || host.ip,
                type: nodeType,
                status: host.status,
                position: [
                  Math.cos(angle) * radius,
                  (Math.random() - 0.5) * 2,
                  Math.sin(angle) * radius
                ] as [number, number, number],
                connections: index > 0 ? [`host-${data.hosts[0].ip.replace(/\./g, '-')}`] : [],
                ports: hostPorts.map((p: any) => ({
                  number: p.number,
                  service: p.service || 'unknown',
                  state: p.state || 'open'
                })),
                vulnerabilities: hostVulns.map((v: any) => ({
                  id: v.cve_id || v.id,
                  severity: v.severity,
                  title: v.title
                }))
              };
            });

            // Calculate totals
            const totalOpenPorts = Object.values(portsMap).flat().filter((p: any) => p.state === 'open').length;
            const totalVulns = vulnsList.length;

            // Set the scanned data directly (no fake gateway)
            setScanData(newNodes.length > 0 ? newNodes : []);

            addLog(`[COMPLETE] Found ${newNodes.length} device(s), ${totalOpenPorts} open port(s), ${totalVulns} vulnerability(ies).`);
          } else {
            addLog(`[COMPLETE] Scan finished. No hosts found.`);
          }
        } else if (message.error) {
          addLog(`[ERROR] ${message.error}`);
          setScanning(false);
        }
      };

      socket.onerror = () => {
        addLog('[WARNING] Backend connection error.');
      };

      socket.onclose = () => {
        ws.current = null;
        if (reconnectAttempts < maxReconnectAttempts) {
          reconnectAttempts++;
          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 10000);
          addLog(`[INFO] Reconnecting in ${delay / 1000}s... (attempt ${reconnectAttempts}/${maxReconnectAttempts})`);
          reconnectTimeout = setTimeout(connect, delay);
        } else {
          addLog('[WARNING] Backend disconnected. Running in demo mode.');
        }
      };

      ws.current = socket;
    };

    connect();

    return () => {
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (socket) socket.close();
    };
  }, [addLog]);

  const startScan = (target: string, scanType: string) => {
    if (!ws.current || ws.current.readyState !== WebSocket.OPEN) {
      addLog('[DEMO] Simulating scan (backend not connected)...');
      setScanning(true);
      setTimeout(() => {
        setScanning(false);
        addLog('[DEMO] Scan simulation complete.');
      }, 3000);
      return;
    }

    setScanning(true);
    addLog(`[INIT] Starting ${scanType} scan on ${target}...`);

    const action = scanType === 'vuln' ? 'vuln_scan' : 'scan';
    ws.current.send(JSON.stringify({
      action,
      target,
      type: scanType,
      category: 'default'
    }));
  };

  // ============================================================================
  // GESTURE ACTION HANDLER
  // ============================================================================

  const handleGestureAction = useCallback((action: GestureAction, target?: HitTarget) => {
    switch (action) {
      case 'select':
        addLog(`[GESTURE] Selected: ${target?.type || 'unknown'}`);
        break;

      case 'activate':
        addLog(`[GESTURE] Activated: ${target?.elementId || target?.type}`);
        // Auto-click the element if it's a button
        if (target?.element && target.type === 'button') {
          target.element.click();
        }
        break;

      case 'confirm':
        addLog('[GESTURE] 👍 Confirm received');
        // If scan control is focused, start scan
        if (!scanning) {
          startScan('localhost', 'quick');
        }
        break;

      case 'cancel':
        addLog('[GESTURE] 👎 Cancel received');
        // Close any open panels
        setSelectedNode(null);
        break;

      case 'dismiss':
        addLog('[GESTURE] 🤚 Dismiss gesture');
        setSelectedNode(null);
        setExpandedLogs(false);
        break;

      case 'context_menu':
        addLog('[GESTURE] ✌️ Context menu requested');
        break;

      case 'zoom_in':
        // Zoom in logic - adjust camera zoom delta directly
        setZoomDelta(1.0); // Positive for zoom in
        setTimeout(() => setZoomDelta(0), 100);
        break;

      case 'zoom_out':
        // Zoom out logic
        setZoomDelta(-1.0); // Negative for zoom out
        setTimeout(() => setZoomDelta(0), 100);
        break;

      case 'rotate_scene':
        // Ensure we have a valid delta
        if (target && target.position && (target.position.x !== 0 || target.position.y !== 0)) {
             setRotationDelta({ x: target.position.x * 2.0, y: target.position.y * 2.0 });
             setTimeout(() => setRotationDelta({ x: 0, y: 0 }), 50); // Shorter reset for smoother continuous update
        }
        break;

      case 'scroll_up':
        // Scroll logs up
        break;

      case 'scroll_down':
        // Scroll logs down
        break;

      case 'grab':
        addLog(`[GESTURE] ✊ Grabbing: ${target?.type}`);
        break;

      case 'release':
        addLog('[GESTURE] Released object');
        break;

      case 'drag':
        // Handle dragging
        break;

      default:
        break;
    }
  }, [addLog, scanning, startScan]);

  const handleNodeSelect = useCallback((node: NodeData | null) => {
    setSelectedNode(node);
    if (node) {
      addLog(`[SELECT] Viewing ${node.hostname || node.ip}`);
    }
  }, [addLog]);

  return (
    <GestureProvider onAction={handleGestureAction}>
      <div className="relative w-full h-full bg-black font-mono overflow-hidden">
        <div className="absolute inset-0 z-0">
          <NetworkScene
            nodes={scanData}
            scaleFactor={scaleFactor}
            primaryColor={primaryColor}
            onNodeSelect={handleNodeSelect}
            selectedNodeId={selectedNode?.id}
            rotationDelta={rotationDelta}
            zoomDelta={zoomDelta}
          />
        </div>

        <div className="absolute inset-0 z-10 pointer-events-none p-4 flex flex-col justify-between">
          <header className="flex justify-between items-start pointer-events-auto">
            <div className="bg-black/60 backdrop-blur-xl p-4 rounded-2xl border border-white/10">
              <h1 className="text-2xl font-black flex items-center gap-2 tracking-tight" style={{ color: primaryColor }}>
                <Shield className="w-7 h-7" />
                NETFINDER<span className="text-white text-xs opacity-40 font-normal ml-1">PRO v2.0</span>
              </h1>
              <div className="flex gap-4 mt-2 text-xs text-gray-400">
                <span className="flex items-center gap-1">
                  <Activity className="w-3 h-3" style={{ color: primaryColor }} />
                  {scanData.length} Nodes
                </span>
                <span className="flex items-center gap-1">
                  <Radio className={`w-3 h-3 ${scanning ? 'animate-pulse' : ''}`} style={{ color: scanning ? primaryColor : 'inherit' }} />
                  {scanning ? 'SCANNING' : 'IDLE'}
                </span>
              </div>
            </div>

            <ThreatOverlay
              totalNodes={scanData.length}
              totalVulnerabilities={totalVulnerabilities}
              criticalVulnerabilities={criticalVulnerabilities}
              openPorts={totalOpenPorts}
              isScanning={scanning}
              primaryColor={primaryColor}
            />

            <div className="flex gap-2 bg-black/60 backdrop-blur-xl p-3 rounded-2xl border border-white/10">
              {Object.entries(COLORS).map(([name, color]) => (
                <button
                  key={name}
                  data-gesture-target="button"
                  data-gesture-id={`color-${name}`}
                  className={`w-7 h-7 rounded-full border-2 transition-all duration-300 hover:scale-110 ${primaryColor === color
                    ? 'border-white scale-110 shadow-lg'
                    : 'border-transparent hover:border-white/50'
                    }`}
                  style={{
                    backgroundColor: color,
                    boxShadow: primaryColor === color ? `0 0 20px ${color}80` : 'none'
                  }}
                  onClick={() => setPrimaryColor(color)}
                  title={name}
                />
              ))}
            </div>
          </header>

          <NodeDetailPanel
            node={selectedNode}
            onClose={() => setSelectedNode(null)}
            primaryColor={primaryColor}
          />

          <div className="flex justify-between items-end pointer-events-auto">
            <div className="space-y-3">
              <ScanControlPanel
                onScan={startScan}
                scanning={scanning}
                primaryColor={primaryColor}
              />

              <div className={`bg-black/80 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden flex flex-col text-xs transition-all duration-300 ${expandedLogs ? 'w-[500px]' : 'w-96'
                }`}>
                <div className="bg-white/5 px-4 py-2 border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-3 h-3 text-gray-400" />
                    <span className="text-gray-400">System Logs</span>
                  </div>
                  <button
                    onClick={() => setExpandedLogs(!expandedLogs)}
                    className="hover:bg-white/10 p-1 rounded transition-colors"
                    data-gesture-target="button"
                    data-gesture-id="toggle-logs"
                  >
                    {expandedLogs
                      ? <Minimize2 className="w-3 h-3 text-gray-400" />
                      : <Maximize2 className="w-3 h-3 text-gray-400" />
                    }
                  </button>
                </div>
                <div className={`p-3 overflow-y-auto font-mono space-y-1 ${expandedLogs ? 'h-64' : 'h-32'}`}>
                  {logs.map((log, i) => (
                    <div
                      key={i}
                      className={`leading-relaxed ${log.includes('[ERROR]') ? 'text-red-400' :
                        log.includes('[WARNING]') ? 'text-yellow-400' :
                          log.includes('[COMPLETE]') ? 'text-green-400' :
                            log.includes('[SCAN]') ? 'text-cyan-400' :
                              log.includes('[GESTURE]') ? 'text-purple-400' :
                                'text-green-400/70'
                        }`}
                    >
                      {log}
                    </div>
                  ))}
                  {scanning && <div className="text-cyan-400 animate-pulse">█</div>}
                </div>
              </div>
            </div>

            {/* Right: Hand Controller is now rendered globally */}
          </div>
        </div>

        <HandController onAction={handleGestureAction} />
      </div>
    </GestureProvider>
  );
}

// ============================================================================
// MAIN APP WITH GESTURE PROVIDER
// ============================================================================

function App() {
  return (
    <AppContent />
  );
}

export default App;

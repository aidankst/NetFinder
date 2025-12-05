"""
WebSocket handlers for real-time scanning.
"""

import json
from fastapi import WebSocket, WebSocketDisconnect
from typing import Optional
from datetime import datetime

from app.core.logging import get_logger
from app.services import NetworkScannerService, PortScannerService, VulnerabilityScannerService
from app.domain.models import ScanType

logger = get_logger(__name__)


class ConnectionManager:
    """Manages WebSocket connections."""
    
    def __init__(self):
        self.active_connections: list[WebSocket] = []
    
    async def connect(self, websocket: WebSocket):
        """Accept and track a new connection."""
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"New WebSocket connection. Total: {len(self.active_connections)}")
    
    def disconnect(self, websocket: WebSocket):
        """Remove a disconnected connection."""
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        logger.info(f"WebSocket disconnected. Total: {len(self.active_connections)}")
    
    async def send_json(self, websocket: WebSocket, data: dict):
        """Send JSON to a specific connection."""
        try:
            await websocket.send_json(data)
        except Exception as e:
            logger.error(f"Failed to send message: {e}")
    
    async def broadcast(self, data: dict):
        """Broadcast to all connections."""
        for connection in self.active_connections:
            await self.send_json(connection, data)


# Global connection manager
manager = ConnectionManager()

# Service instances
network_scanner = NetworkScannerService()
port_scanner = PortScannerService()
vuln_scanner = VulnerabilityScannerService()


async def websocket_handler(websocket: WebSocket):
    """
    Handle WebSocket connections for real-time scanning.
    
    Commands:
    - {"action": "scan", "target": "...", "type": "quick|full|vuln"}
    - {"action": "port_scan", "target": "...", "ports": "22,80,443"}
    - {"action": "vuln_scan", "target": "...", "category": "default"}
    """
    await manager.connect(websocket)
    
    try:
        while True:
            data = await websocket.receive_text()
            
            try:
                command = json.loads(data)
                action = command.get("action")
                
                if action == "scan":
                    await handle_network_scan(websocket, command)
                elif action == "port_scan":
                    await handle_port_scan(websocket, command)
                elif action == "vuln_scan":
                    await handle_vuln_scan(websocket, command)
                elif action == "ping":
                    await manager.send_json(websocket, {"status": "pong", "timestamp": datetime.utcnow().isoformat()})
                else:
                    await manager.send_json(websocket, {"error": f"Unknown action: {action}"})
                    
            except json.JSONDecodeError:
                await manager.send_json(websocket, {"error": "Invalid JSON"})
                
    except WebSocketDisconnect:
        manager.disconnect(websocket)


async def handle_network_scan(websocket: WebSocket, command: dict):
    """Handle network scan command with comprehensive scanning for full types."""
    target = command.get("target", "localhost")
    scan_type_str = command.get("type", "quick")
    
    try:
        scan_type = ScanType(scan_type_str)
    except ValueError:
        scan_type = ScanType.QUICK
    
    # Notify scan started
    await manager.send_json(websocket, {
        "status": "scanning",
        "target": target,
        "type": scan_type.value,
        "started_at": datetime.utcnow().isoformat()
    })
    
    # Run network discovery
    result = await network_scanner.discover_hosts(target, scan_type)
    
    # For full scans, also run port scanning on discovered hosts
    if scan_type in [ScanType.FULL, ScanType.STEALTH] and result.hosts:
        await manager.send_json(websocket, {
            "status": "scanning_ports",
            "target": target
        })
        
        for host in result.hosts:
            try:
                port_result = await port_scanner.scan_ports(host.ip, profile="common")
                for ip, ports in port_result.ports.items():
                    for port in ports:
                        result.add_port(host.ip, port)
            except Exception as e:
                logger.warning(f"Port scan failed for {host.ip}: {e}")
    
    # Send result
    await manager.send_json(websocket, {
        "status": "complete",
        "data": result.to_dict()
    })


async def handle_port_scan(websocket: WebSocket, command: dict):
    """Handle port scan command."""
    target = command.get("target", "localhost")
    ports = command.get("ports")
    profile = command.get("profile")
    
    await manager.send_json(websocket, {
        "status": "scanning_ports",
        "target": target,
        "started_at": datetime.utcnow().isoformat()
    })
    
    if profile:
        result = await port_scanner.scan_profile(target, profile)
    else:
        result = await port_scanner.scan_ports(target, ports=ports)
    
    await manager.send_json(websocket, {
        "status": "complete",
        "data": result.to_dict()
    })


async def handle_vuln_scan(websocket: WebSocket, command: dict):
    """Handle vulnerability scan command with comprehensive discovery."""
    target = command.get("target", "localhost")
    category = command.get("category", "default")
    ports = command.get("ports")
    
    # First, discover hosts
    await manager.send_json(websocket, {
        "status": "scanning",
        "target": target,
        "started_at": datetime.utcnow().isoformat()
    })
    
    result = await network_scanner.discover_hosts(target, ScanType.QUICK)
    
    # Scan ports on discovered hosts
    if result.hosts:
        await manager.send_json(websocket, {
            "status": "scanning_ports",
            "target": target
        })
        
        for host in result.hosts:
            try:
                port_result = await port_scanner.scan_ports(host.ip, profile="common")
                for ip, port_list in port_result.ports.items():
                    for port in port_list:
                        result.add_port(host.ip, port)
            except Exception as e:
                logger.warning(f"Port scan failed for {host.ip}: {e}")
    
    # Now scan for vulnerabilities
    await manager.send_json(websocket, {
        "status": "scanning_vulnerabilities",
        "target": target,
        "category": category
    })
    
    vuln_result = await vuln_scanner.scan_vulnerabilities(target, category, ports)
    
    # Merge vulnerabilities into result
    for vuln in vuln_result.vulnerabilities:
        result.add_vulnerability(vuln)
    
    await manager.send_json(websocket, {
        "status": "complete",
        "data": result.to_dict()
    })

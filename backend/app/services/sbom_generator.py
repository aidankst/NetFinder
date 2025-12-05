"""
SBOM generator service.
Generates Software Bill of Materials for network inventory.
"""

from datetime import datetime
from typing import Optional
import json
import uuid

from app.services.base import BaseService
from app.domain.models import ScanResult, Host, Port, Vulnerability


class SbomGeneratorService(BaseService[dict]):
    """
    Service for generating SBOM (Software Bill of Materials).
    
    Generates network inventory in CycloneDX-like format.
    """
    
    SBOM_VERSION = "1.0"
    SBOM_FORMAT = "CycloneDX-like"
    
    def generate_network_sbom(
        self,
        scan_result: ScanResult,
        include_vulnerabilities: bool = True
    ) -> dict:
        """
        Generate SBOM from scan result.
        
        Args:
            scan_result: Completed scan result
            include_vulnerabilities: Whether to include vulnerabilities
            
        Returns:
            SBOM dictionary in CycloneDX-like format
        """
        sbom = {
            "bomFormat": "CycloneDX-Network",
            "specVersion": self.SBOM_VERSION,
            "serialNumber": f"urn:uuid:{uuid.uuid4()}",
            "version": 1,
            "metadata": {
                "timestamp": datetime.utcnow().isoformat() + "Z",
                "tools": [{
                    "vendor": "NetFinder",
                    "name": "Network Scanner",
                    "version": self.settings.app_version,
                }],
                "component": {
                    "type": "network",
                    "name": f"Network Scan: {scan_result.target}",
                    "version": "1.0",
                }
            },
            "components": [],
            "dependencies": [],
        }
        
        # Add hosts as components
        for host in scan_result.hosts:
            component = self._host_to_component(host, scan_result)
            sbom["components"].append(component)
        
        # Add vulnerabilities
        if include_vulnerabilities and scan_result.vulnerabilities:
            sbom["vulnerabilities"] = [
                self._vuln_to_sbom(v) for v in scan_result.vulnerabilities
            ]
        
        # Add summary
        sbom["summary"] = {
            "totalHosts": scan_result.total_hosts,
            "totalPorts": scan_result.total_open_ports,
            "totalVulnerabilities": scan_result.total_vulnerabilities,
            "criticalVulnerabilities": scan_result.critical_vulnerabilities,
            "scanDuration": scan_result.duration_seconds,
        }
        
        return sbom
    
    def generate_json(
        self,
        scan_result: ScanResult,
        pretty: bool = True
    ) -> str:
        """
        Generate SBOM as JSON string.
        
        Args:
            scan_result: Scan result
            pretty: Pretty print JSON
            
        Returns:
            JSON string
        """
        sbom = self.generate_network_sbom(scan_result)
        indent = 2 if pretty else None
        return json.dumps(sbom, indent=indent, default=str)
    
    def _host_to_component(
        self,
        host: Host,
        scan_result: ScanResult
    ) -> dict:
        """Convert host to SBOM component."""
        component = {
            "type": "device",
            "bom-ref": f"host-{host.ip.replace('.', '-')}",
            "name": host.hostname or host.ip,
            "version": "1.0",
            "properties": [
                {"name": "ip", "value": host.ip},
                {"name": "status", "value": host.status.value},
            ]
        }
        
        if host.hostname:
            component["properties"].append(
                {"name": "hostname", "value": host.hostname}
            )
        
        if host.mac_address:
            component["properties"].append(
                {"name": "mac_address", "value": host.mac_address}
            )
        
        if host.vendor:
            component["properties"].append(
                {"name": "vendor", "value": host.vendor}
            )
        
        if host.os_family:
            component["properties"].append(
                {"name": "os", "value": host.os_family}
            )
        
        # Add services from ports
        ports = scan_result.ports.get(host.ip, [])
        if ports:
            services = []
            for port in ports:
                service = {
                    "port": port.number,
                    "protocol": port.protocol.value,
                    "state": port.state.value,
                }
                if port.service:
                    service["name"] = port.service
                if port.version:
                    service["version"] = port.version
                if port.product:
                    service["product"] = port.product
                services.append(service)
            
            component["services"] = services
        
        return component
    
    def _vuln_to_sbom(self, vuln: Vulnerability) -> dict:
        """Convert vulnerability to SBOM format."""
        sbom_vuln = {
            "id": vuln.id,
            "source": {
                "name": "NetFinder",
            },
            "ratings": [{
                "severity": vuln.severity.value,
            }],
            "description": vuln.description or vuln.title,
        }
        
        if vuln.cve_id:
            sbom_vuln["id"] = vuln.cve_id
            sbom_vuln["source"]["name"] = "NVD"
            sbom_vuln["source"]["url"] = f"https://nvd.nist.gov/vuln/detail/{vuln.cve_id}"
        
        if vuln.cvss_score:
            sbom_vuln["ratings"][0]["score"] = vuln.cvss_score
            sbom_vuln["ratings"][0]["method"] = "CVSSv3"
        
        if vuln.affected_port:
            sbom_vuln["affects"] = [{
                "ref": f"port-{vuln.affected_port}",
            }]
        
        if vuln.remediation:
            sbom_vuln["recommendation"] = vuln.remediation
        
        if vuln.references:
            sbom_vuln["advisories"] = [
                {"url": ref} for ref in vuln.references
            ]
        
        return sbom_vuln

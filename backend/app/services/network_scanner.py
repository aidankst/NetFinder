"""
Network scanner service.
Handles device discovery and network mapping.
"""

from datetime import datetime
from typing import Optional

from app.services.base import BaseService
from app.domain.models import Host, HostStatus, ScanResult, ScanType, ScanStatus
from app.utils.xml_parser import XmlParser
from app.utils.network_utils import NetworkUtils
from app.core.exceptions import ScanException, InvalidTargetException


class NetworkScannerService(BaseService[ScanResult]):
    """
    Service for network scanning and device discovery.
    
    Uses nmap for network discovery with various scan types.
    """
    
    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        self._nmap_path = self.settings.nmap_path
    
    async def discover_hosts(
        self,
        target: str,
        scan_type: ScanType = ScanType.QUICK,
        timeout: Optional[int] = None
    ) -> ScanResult:
        """
        Discover hosts on the network.
        
        Args:
            target: IP, CIDR, or hostname to scan
            scan_type: Type of scan to perform
            timeout: Scan timeout in seconds
            
        Returns:
            ScanResult with discovered hosts
        """
        # Validate target
        normalized_target = NetworkUtils.normalize_target(target)
        if not NetworkUtils.is_valid_target(normalized_target):
            raise InvalidTargetException(target)
        
        # Create scan result
        result = ScanResult(
            target=normalized_target,
            scan_type=scan_type,
            status=ScanStatus.RUNNING,
            started_at=datetime.utcnow()
        )
        
        try:
            # Build nmap command
            command = self._build_command(normalized_target, scan_type)
            result.raw_command = " ".join(command)
            
            self.logger.info(f"Starting network scan: {result.raw_command}")
            
            # Execute scan
            cmd_result = await self.cmd_runner.run(
                command,
                timeout=timeout or self.settings.default_scan_timeout
            )
            
            if not cmd_result.success:
                result.status = ScanStatus.FAILED
                result.error = cmd_result.stderr or "Scan failed"
                return result
            
            # Parse results
            parsed = self._parse_nmap_output(cmd_result.stdout)
            
            for host_data in parsed.get("hosts", []):
                host = Host(
                    ip=host_data["ip"],
                    hostname=host_data.get("hostname"),
                    mac_address=host_data.get("mac"),
                    vendor=host_data.get("vendor"),
                    status=HostStatus(host_data.get("status", "unknown")),
                    os_family=host_data.get("os_family"),
                )
                result.add_host(host)
                
                # Also add any ports discovered for this host
                for port_data in host_data.get("ports", []):
                    from app.domain.models.port import Port, PortState, Protocol
                    port = Port(
                        number=port_data["number"],
                        protocol=Protocol(port_data.get("protocol", "tcp")),
                        state=PortState(port_data.get("state", "open")),
                        service=port_data.get("service"),
                        version=port_data.get("version"),
                        product=port_data.get("product"),
                    )
                    result.add_port(host.ip, port)
            
            result.status = ScanStatus.COMPLETED
            result.completed_at = datetime.utcnow()
            
            self.logger.info(
                f"Scan completed: {result.total_hosts} hosts, {result.total_open_ports} ports discovered"
            )
            
            return result
            
        except Exception as e:
            self.logger.exception(f"Scan failed: {e}")
            result.status = ScanStatus.FAILED
            result.error = str(e)
            result.completed_at = datetime.utcnow()
            return result
    
    def _build_command(self, target: str, scan_type: ScanType) -> list[str]:
        """Build nmap command based on scan type."""
        base = [self._nmap_path]
        
        if scan_type == ScanType.QUICK:
            # Fast discovery scan with port probing
            args = ["-sn", "-PE", "-PS22,80,443", "-PA80,443", "-oX", "-"]
        elif scan_type == ScanType.FULL:
            # Comprehensive scan with version detection (no -O which requires root)
            # -Pn: Treat all hosts as online (skip host discovery)
            # -sV: Service version detection
            # -sC: Default scripts for service detection
            args = ["-Pn", "-sV", "-sC", "--top-ports", "100", "-oX", "-"]
        elif scan_type == ScanType.STEALTH:
            # TCP connect scan (doesn't require root like SYN scan)
            args = ["-sT", "-Pn", "--top-ports", "100", "-oX", "-"]
        elif scan_type == ScanType.DISCOVERY:
            # Network discovery only
            args = ["-sn", "-oX", "-"]
        else:
            args = ["-sn", "-oX", "-"]
        
        return base + args + [target]
    
    def _parse_nmap_output(self, xml_output: str) -> dict:
        """Parse nmap XML output into structured data."""
        parsed = XmlParser.parse(xml_output)
        if not parsed:
            return {"hosts": []}
        
        nmap_run = parsed.get("nmaprun", {})
        hosts_data = XmlParser.ensure_list(nmap_run.get("host", []))
        
        hosts = []
        for host in hosts_data:
            host_info = self._extract_host_info(host)
            if host_info:
                hosts.append(host_info)
        
        return {"hosts": hosts}
    
    def _extract_host_info(self, host_data: dict) -> Optional[dict]:
        """Extract host information from nmap host element."""
        # Get address
        address = host_data.get("address", {})
        addresses = XmlParser.ensure_list(address) if isinstance(address, (dict, list)) else []
        
        ip = None
        mac = None
        vendor = None
        
        for addr in addresses:
            addr_type = XmlParser.get_attr(addr, "addrtype")
            if addr_type == "ipv4":
                ip = XmlParser.get_attr(addr, "addr")
            elif addr_type == "mac":
                mac = XmlParser.get_attr(addr, "addr")
                vendor = XmlParser.get_attr(addr, "vendor")
        
        if not ip:
            return None
        
        # Get hostname
        hostname = None
        hostnames = host_data.get("hostnames", {})
        hostname_list = XmlParser.ensure_list(hostnames.get("hostname", []))
        if hostname_list:
            hostname = XmlParser.get_attr(hostname_list[0], "name")
        
        # Get status
        status = XmlParser.get_attr(host_data.get("status", {}), "state", "unknown")
        
        # Get OS info if available
        os_family = None
        os_data = host_data.get("os", {})
        os_matches = XmlParser.ensure_list(os_data.get("osmatch", []))
        if os_matches:
            os_family = XmlParser.get_attr(os_matches[0], "name")
        
        # Extract ports if available (from full scans)
        ports = []
        ports_data = host_data.get("ports", {})
        port_list = XmlParser.ensure_list(ports_data.get("port", []))
        
        for port_elem in port_list:
            port_num = XmlParser.get_attr(port_elem, "portid")
            if port_num:
                port_state = XmlParser.get_attr(port_elem.get("state", {}), "state", "unknown")
                protocol = XmlParser.get_attr(port_elem, "protocol", "tcp")
                
                # Get service info
                service_data = port_elem.get("service", {})
                service_name = XmlParser.get_attr(service_data, "name")
                service_product = XmlParser.get_attr(service_data, "product")
                service_version = XmlParser.get_attr(service_data, "version")
                
                ports.append({
                    "number": int(port_num),
                    "protocol": protocol,
                    "state": port_state,
                    "service": service_name,
                    "product": service_product,
                    "version": service_version,
                })
        
        return {
            "ip": ip,
            "hostname": hostname,
            "mac": mac,
            "vendor": vendor,
            "status": status,
            "os_family": os_family,
            "ports": ports,
        }

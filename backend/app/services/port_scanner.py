"""
Port scanner service.
Dedicated service for port scanning operations.
"""

from datetime import datetime
from typing import Optional

from app.services.base import BaseService
from app.domain.models import Port, PortState, Protocol, ScanResult, ScanType, ScanStatus
from app.utils.xml_parser import XmlParser
from app.utils.network_utils import NetworkUtils
from app.core.exceptions import InvalidTargetException


class PortScannerService(BaseService[ScanResult]):
    """
    Service for port scanning.
    
    Provides detailed port state detection and service identification.
    """
    
    # Common port profiles
    PORT_PROFILES = {
        "web": [80, 443, 8080, 8443],
        "database": [3306, 5432, 27017, 6379, 1433],
        "mail": [25, 110, 143, 465, 587, 993, 995],
        "remote": [22, 23, 3389, 5900],
        "file": [20, 21, 69, 445, 2049],
    }
    
    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        self._nmap_path = self.settings.nmap_path
    
    async def scan_ports(
        self,
        target: str,
        ports: Optional[str] = None,
        scan_type: ScanType = ScanType.QUICK,
        udp: bool = False,
        timeout: Optional[int] = None
    ) -> ScanResult:
        """
        Scan ports on a target.
        
        Args:
            target: Target IP or hostname
            ports: Port specification (e.g., "22,80,443" or "1-1000")
            scan_type: Scan type (affects aggressiveness)
            udp: Include UDP scan
            timeout: Scan timeout
            
        Returns:
            ScanResult with port information
        """
        normalized_target = NetworkUtils.normalize_target(target)
        if not NetworkUtils.is_valid_target(normalized_target):
            raise InvalidTargetException(target)
        
        result = ScanResult(
            target=normalized_target,
            scan_type=scan_type,
            status=ScanStatus.RUNNING,
            started_at=datetime.utcnow()
        )
        
        try:
            command = self._build_command(normalized_target, ports, scan_type, udp)
            result.raw_command = " ".join(command)
            
            self.logger.info(f"Starting port scan: {result.raw_command}")
            
            cmd_result = await self.cmd_runner.run(
                command,
                timeout=timeout or self.settings.default_scan_timeout
            )
            
            if not cmd_result.success:
                result.status = ScanStatus.FAILED
                result.error = cmd_result.stderr or "Port scan failed"
                return result
            
            # Parse results
            self._parse_port_results(cmd_result.stdout, result)
            
            result.status = ScanStatus.COMPLETED
            result.completed_at = datetime.utcnow()
            
            self.logger.info(
                f"Port scan completed: {result.total_open_ports} open ports found"
            )
            
            return result
            
        except Exception as e:
            self.logger.exception(f"Port scan failed: {e}")
            result.status = ScanStatus.FAILED
            result.error = str(e)
            result.completed_at = datetime.utcnow()
            return result
    
    async def scan_profile(
        self,
        target: str,
        profile: str,
        timeout: Optional[int] = None
    ) -> ScanResult:
        """
        Scan using a predefined port profile.
        
        Args:
            target: Target to scan
            profile: Profile name (web, database, mail, remote, file)
            timeout: Scan timeout
            
        Returns:
            ScanResult
        """
        ports = self.PORT_PROFILES.get(profile.lower())
        if not ports:
            available = ", ".join(self.PORT_PROFILES.keys())
            raise ValueError(f"Unknown profile '{profile}'. Available: {available}")
        
        port_spec = ",".join(str(p) for p in ports)
        return await self.scan_ports(target, ports=port_spec, timeout=timeout)
    
    def _build_command(
        self,
        target: str,
        ports: Optional[str],
        scan_type: ScanType,
        udp: bool
    ) -> list[str]:
        """Build port scan command."""
        base = [self._nmap_path]
        args = []
        
        # Scan technique
        if scan_type == ScanType.STEALTH:
            args.extend(["-sS"])
        else:
            args.extend(["-sT"])
        
        # UDP scan
        if udp:
            args.extend(["-sU"])
        
        # Version detection for non-quick scans
        if scan_type in (ScanType.FULL, ScanType.VULNERABILITY):
            args.extend(["-sV", "--version-intensity", "5"])
        
        # Port specification
        if ports:
            args.extend(["-p", ports])
        elif scan_type == ScanType.QUICK:
            args.extend(["-F"])  # Fast mode (top 100 ports)
        elif scan_type == ScanType.FULL:
            args.extend(["--top-ports", "1000"])
        
        # Output format
        args.extend(["-oX", "-"])
        
        return base + args + [target]
    
    def _parse_port_results(self, xml_output: str, result: ScanResult) -> None:
        """Parse nmap port scan output."""
        parsed = XmlParser.parse(xml_output)
        if not parsed:
            return
        
        nmap_run = parsed.get("nmaprun", {})
        hosts_data = XmlParser.ensure_list(nmap_run.get("host", []))
        
        for host in hosts_data:
            # Get host IP
            address = host.get("address", {})
            addresses = XmlParser.ensure_list(address)
            
            ip = None
            for addr in addresses:
                if XmlParser.get_attr(addr, "addrtype") == "ipv4":
                    ip = XmlParser.get_attr(addr, "addr")
                    break
            
            if not ip:
                continue
            
            # Parse ports
            ports_data = host.get("ports", {})
            port_list = XmlParser.ensure_list(ports_data.get("port", []))
            
            for port_data in port_list:
                port = self._extract_port_info(port_data)
                if port:
                    result.add_port(ip, port)
    
    def _extract_port_info(self, port_data: dict) -> Optional[Port]:
        """Extract port information from nmap port element."""
        port_num = XmlParser.get_attr(port_data, "portid")
        if not port_num:
            return None
        
        try:
            port_num = int(port_num)
        except ValueError:
            return None
        
        protocol = XmlParser.get_attr(port_data, "protocol", "tcp")
        
        state_data = port_data.get("state", {})
        state = XmlParser.get_attr(state_data, "state", "closed")
        
        service_data = port_data.get("service", {})
        service = XmlParser.get_attr(service_data, "name")
        product = XmlParser.get_attr(service_data, "product")
        version = XmlParser.get_attr(service_data, "version")
        extra_info = XmlParser.get_attr(service_data, "extrainfo")
        
        try:
            port_state = PortState(state)
        except ValueError:
            port_state = PortState.CLOSED
        
        try:
            proto = Protocol(protocol)
        except ValueError:
            proto = Protocol.TCP
        
        return Port(
            number=port_num,
            protocol=proto,
            state=port_state,
            service=service,
            product=product,
            version=version,
            extra_info=extra_info,
        )

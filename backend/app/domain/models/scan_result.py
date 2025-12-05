"""
Scan result domain model.
Aggregates hosts, ports, and vulnerabilities for a complete scan result.
"""

from dataclasses import dataclass, field
from enum import Enum
from typing import Optional
from datetime import datetime
import uuid

from app.domain.models.host import Host
from app.domain.models.port import Port
from app.domain.models.vulnerability import Vulnerability


class ScanType(str, Enum):
    """Types of scans available."""
    QUICK = "quick"           # Fast port scan (top 100 ports)
    FULL = "full"             # Comprehensive scan with version detection
    STEALTH = "stealth"       # SYN scan for stealth
    VULNERABILITY = "vuln"    # Vulnerability-focused scan
    DISCOVERY = "discovery"   # Network discovery only


class ScanStatus(str, Enum):
    """Scan status enumeration."""
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


@dataclass
class ScanResult:
    """
    Complete scan result aggregating all findings.
    
    Attributes:
        id: Unique scan identifier
        target: Original scan target
        scan_type: Type of scan performed
        status: Current scan status
        hosts: List of discovered hosts
        ports: Dictionary of ports by host IP
        vulnerabilities: List of detected vulnerabilities
        started_at: Scan start timestamp
        completed_at: Scan completion timestamp
        error: Error message if scan failed
        raw_command: Command used for scanning
    """
    target: str
    scan_type: ScanType = ScanType.QUICK
    status: ScanStatus = ScanStatus.PENDING
    id: str = field(default_factory=lambda: str(uuid.uuid4()))
    hosts: list[Host] = field(default_factory=list)
    ports: dict[str, list[Port]] = field(default_factory=dict)
    vulnerabilities: list[Vulnerability] = field(default_factory=list)
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    error: Optional[str] = None
    raw_command: Optional[str] = None
    
    @property
    def duration_seconds(self) -> Optional[float]:
        """Calculate scan duration in seconds."""
        if self.started_at and self.completed_at:
            return (self.completed_at - self.started_at).total_seconds()
        return None
    
    @property
    def total_hosts(self) -> int:
        """Get total number of hosts found."""
        return len(self.hosts)
    
    @property
    def total_open_ports(self) -> int:
        """Get total number of open ports across all hosts."""
        return sum(len(ports) for ports in self.ports.values())
    
    @property
    def total_vulnerabilities(self) -> int:
        """Get total number of vulnerabilities."""
        return len(self.vulnerabilities)
    
    @property
    def critical_vulnerabilities(self) -> int:
        """Get count of critical vulnerabilities."""
        from app.domain.models.vulnerability import Severity
        return sum(1 for v in self.vulnerabilities if v.severity == Severity.CRITICAL)
    
    def to_dict(self) -> dict:
        """Convert to dictionary representation."""
        return {
            "id": self.id,
            "target": self.target,
            "scan_type": self.scan_type.value,
            "status": self.status.value,
            "hosts": [h.to_dict() for h in self.hosts],
            "ports": {
                ip: [p.to_dict() for p in ports] 
                for ip, ports in self.ports.items()
            },
            "vulnerabilities": [v.to_dict() for v in self.vulnerabilities],
            "started_at": self.started_at.isoformat() if self.started_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "duration_seconds": self.duration_seconds,
            "error": self.error,
            "summary": {
                "total_hosts": self.total_hosts,
                "total_open_ports": self.total_open_ports,
                "total_vulnerabilities": self.total_vulnerabilities,
                "critical_vulnerabilities": self.critical_vulnerabilities,
            }
        }
    
    def add_host(self, host: Host) -> None:
        """Add a host to the scan result."""
        self.hosts.append(host)
        if host.ip not in self.ports:
            self.ports[host.ip] = []
    
    def add_port(self, host_ip: str, port: Port) -> None:
        """Add a port to a specific host."""
        if host_ip not in self.ports:
            self.ports[host_ip] = []
        self.ports[host_ip].append(port)
    
    def add_vulnerability(self, vuln: Vulnerability) -> None:
        """Add a vulnerability to the scan result."""
        self.vulnerabilities.append(vuln)

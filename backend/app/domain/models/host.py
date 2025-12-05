"""
Host/Device domain model.
Represents a discovered network host with its properties.
"""

from dataclasses import dataclass, field
from enum import Enum
from typing import Optional
from datetime import datetime


class HostStatus(str, Enum):
    """Host status enumeration."""
    UP = "up"
    DOWN = "down"
    UNKNOWN = "unknown"
    FILTERED = "filtered"


@dataclass
class Host:
    """
    Represents a network host/device.
    
    Attributes:
        ip: IP address of the host
        hostname: Resolved hostname (if available)
        mac_address: MAC address (if available)
        vendor: MAC vendor (if resolved)
        status: Current host status
        os_family: Detected OS family
        os_version: Detected OS version
        ports: List of port IDs associated with this host
        discovered_at: Timestamp when host was discovered
    """
    ip: str
    hostname: Optional[str] = None
    mac_address: Optional[str] = None
    vendor: Optional[str] = None
    status: HostStatus = HostStatus.UNKNOWN
    os_family: Optional[str] = None
    os_version: Optional[str] = None
    ports: list[str] = field(default_factory=list)
    discovered_at: datetime = field(default_factory=datetime.utcnow)
    
    def to_dict(self) -> dict:
        """Convert to dictionary representation."""
        return {
            "ip": self.ip,
            "hostname": self.hostname,
            "mac_address": self.mac_address,
            "vendor": self.vendor,
            "status": self.status.value,
            "os_family": self.os_family,
            "os_version": self.os_version,
            "ports": self.ports,
            "discovered_at": self.discovered_at.isoformat(),
        }
    
    @classmethod
    def from_dict(cls, data: dict) -> "Host":
        """Create Host from dictionary."""
        return cls(
            ip=data["ip"],
            hostname=data.get("hostname"),
            mac_address=data.get("mac_address"),
            vendor=data.get("vendor"),
            status=HostStatus(data.get("status", "unknown")),
            os_family=data.get("os_family"),
            os_version=data.get("os_version"),
            ports=data.get("ports", []),
            discovered_at=datetime.fromisoformat(data["discovered_at"]) 
                if "discovered_at" in data else datetime.utcnow(),
        )

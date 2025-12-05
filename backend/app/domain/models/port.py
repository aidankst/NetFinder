"""
Port domain model.
Represents a network port with its state and service information.
"""

from dataclasses import dataclass, field
from enum import Enum
from typing import Optional


class PortState(str, Enum):
    """Port state enumeration."""
    OPEN = "open"
    CLOSED = "closed"
    FILTERED = "filtered"
    UNFILTERED = "unfiltered"
    OPEN_FILTERED = "open|filtered"
    CLOSED_FILTERED = "closed|filtered"


class Protocol(str, Enum):
    """Network protocol enumeration."""
    TCP = "tcp"
    UDP = "udp"
    SCTP = "sctp"


@dataclass
class Port:
    """
    Represents a network port.
    
    Attributes:
        number: Port number (1-65535)
        protocol: Protocol (TCP/UDP)
        state: Current port state
        service: Service running on the port
        version: Service version (if detected)
        product: Product name (if detected)
        extra_info: Additional service info
        vulnerability_ids: List of associated vulnerability IDs
    """
    number: int
    protocol: Protocol = Protocol.TCP
    state: PortState = PortState.CLOSED
    service: Optional[str] = None
    version: Optional[str] = None
    product: Optional[str] = None
    extra_info: Optional[str] = None
    vulnerability_ids: list[str] = field(default_factory=list)
    
    @property
    def id(self) -> str:
        """Generate unique port identifier."""
        return f"{self.number}/{self.protocol.value}"
    
    def to_dict(self) -> dict:
        """Convert to dictionary representation."""
        return {
            "id": self.id,
            "number": self.number,
            "protocol": self.protocol.value,
            "state": self.state.value,
            "service": self.service,
            "version": self.version,
            "product": self.product,
            "extra_info": self.extra_info,
            "vulnerability_ids": self.vulnerability_ids,
        }
    
    @classmethod
    def from_dict(cls, data: dict) -> "Port":
        """Create Port from dictionary."""
        return cls(
            number=data["number"],
            protocol=Protocol(data.get("protocol", "tcp")),
            state=PortState(data.get("state", "closed")),
            service=data.get("service"),
            version=data.get("version"),
            product=data.get("product"),
            extra_info=data.get("extra_info"),
            vulnerability_ids=data.get("vulnerability_ids", []),
        )

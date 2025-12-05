# Domain Models Package
from app.domain.models.host import Host, HostStatus
from app.domain.models.port import Port, PortState, Protocol
from app.domain.models.vulnerability import Vulnerability, Severity
from app.domain.models.scan_result import ScanResult, ScanType, ScanStatus

__all__ = [
    "Host",
    "HostStatus",
    "Port",
    "PortState",
    "Protocol",
    "Vulnerability",
    "Severity",
    "ScanResult",
    "ScanType",
    "ScanStatus",
]

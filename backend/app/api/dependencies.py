"""
API dependencies.
Provides dependency injection for API endpoints.
"""

from functools import lru_cache
from app.services import (
    NetworkScannerService,
    PortScannerService,
    VulnerabilityScannerService,
    SbomGeneratorService,
)


@lru_cache()
def get_network_scanner() -> NetworkScannerService:
    """Get network scanner service instance."""
    return NetworkScannerService()


@lru_cache()
def get_port_scanner() -> PortScannerService:
    """Get port scanner service instance."""
    return PortScannerService()


@lru_cache()
def get_vulnerability_scanner() -> VulnerabilityScannerService:
    """Get vulnerability scanner service instance."""
    return VulnerabilityScannerService()


@lru_cache()
def get_sbom_generator() -> SbomGeneratorService:
    """Get SBOM generator service instance."""
    return SbomGeneratorService()

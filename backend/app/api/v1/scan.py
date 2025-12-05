"""
Scan API endpoints.
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import Optional

from app.api.dependencies import get_network_scanner, get_port_scanner, get_sbom_generator
from app.services import NetworkScannerService, PortScannerService, SbomGeneratorService
from app.domain.models import ScanType, ScanStatus
from app.core.exceptions import InvalidTargetException

router = APIRouter(prefix="/scan")


class ScanRequest(BaseModel):
    """Request model for starting a scan."""
    target: str = Field(..., description="Target IP, CIDR range, or hostname")
    scan_type: str = Field("quick", description="Scan type: quick, full, stealth, discovery, vuln")
    ports: Optional[str] = Field(None, description="Specific ports to scan (e.g., '22,80,443')")
    timeout: Optional[int] = Field(None, description="Scan timeout in seconds")


class PortScanRequest(BaseModel):
    """Request model for port scanning."""
    target: str = Field(..., description="Target IP or hostname")
    ports: Optional[str] = Field(None, description="Port specification")
    profile: Optional[str] = Field(None, description="Port profile: web, database, mail, remote, file")
    udp: bool = Field(False, description="Include UDP scan")


class ScanResponse(BaseModel):
    """Response model for scan results."""
    id: str
    target: str
    scan_type: str
    status: str
    hosts: list
    summary: dict
    error: Optional[str] = None


@router.post("/network", response_model=ScanResponse)
async def scan_network(
    request: ScanRequest,
    scanner: NetworkScannerService = Depends(get_network_scanner)
):
    """
    Perform a network discovery scan.
    
    Discovers hosts on the network using various scan techniques.
    """
    try:
        scan_type = ScanType(request.scan_type) if request.scan_type in [e.value for e in ScanType] else ScanType.QUICK
        
        result = await scanner.discover_hosts(
            target=request.target,
            scan_type=scan_type,
            timeout=request.timeout
        )
        
        return ScanResponse(
            id=result.id,
            target=result.target,
            scan_type=result.scan_type.value,
            status=result.status.value,
            hosts=[h.to_dict() for h in result.hosts],
            summary=result.to_dict().get("summary", {}),
            error=result.error
        )
        
    except InvalidTargetException as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/ports", response_model=ScanResponse)
async def scan_ports(
    request: PortScanRequest,
    scanner: PortScannerService = Depends(get_port_scanner)
):
    """
    Perform a port scan.
    
    Scans for open ports and identifies running services.
    """
    try:
        if request.profile:
            result = await scanner.scan_profile(
                target=request.target,
                profile=request.profile
            )
        else:
            result = await scanner.scan_ports(
                target=request.target,
                ports=request.ports,
                udp=request.udp
            )
        
        # Flatten ports for response
        all_ports = []
        for ip, ports in result.ports.items():
            for port in ports:
                port_dict = port.to_dict()
                port_dict["host"] = ip
                all_ports.append(port_dict)
        
        return ScanResponse(
            id=result.id,
            target=result.target,
            scan_type=result.scan_type.value,
            status=result.status.value,
            hosts=all_ports,  # Using hosts field for ports
            summary=result.to_dict().get("summary", {}),
            error=result.error
        )
        
    except InvalidTargetException as e:
        raise HTTPException(status_code=400, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/full")
async def full_scan(
    request: ScanRequest,
    network_scanner: NetworkScannerService = Depends(get_network_scanner),
    port_scanner: PortScannerService = Depends(get_port_scanner),
    sbom_generator: SbomGeneratorService = Depends(get_sbom_generator)
):
    """
    Perform a comprehensive scan combining network discovery and port scanning.
    
    Returns combined results with SBOM.
    """
    try:
        # Network discovery
        network_result = await network_scanner.discover_hosts(
            target=request.target,
            scan_type=ScanType.FULL
        )
        
        # Port scan for each discovered host
        for host in network_result.hosts:
            port_result = await port_scanner.scan_ports(
                target=host.ip,
                scan_type=ScanType.FULL
            )
            # Merge port results
            for ip, ports in port_result.ports.items():
                for port in ports:
                    network_result.add_port(ip, port)
        
        # Generate SBOM
        sbom = sbom_generator.generate_network_sbom(network_result)
        
        return {
            "result": network_result.to_dict(),
            "sbom": sbom
        }
        
    except InvalidTargetException as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/sbom/{scan_id}")
async def get_sbom(
    scan_id: str,
    sbom_generator: SbomGeneratorService = Depends(get_sbom_generator)
):
    """
    Get SBOM for a previous scan.
    
    Note: Currently returns a placeholder. Implement scan storage for full functionality.
    """
    # TODO: Implement scan storage/retrieval
    return {
        "message": "SBOM generation requires scan storage implementation",
        "scan_id": scan_id
    }

"""
Network utilities.
Provides helpers for IP address validation, range expansion, and network calculations.
"""

import ipaddress
import re
from typing import Optional
from app.core.logging import get_logger

logger = get_logger(__name__)


class NetworkUtils:
    """
    Network-related utility functions.
    """
    
    # Common private IP ranges
    PRIVATE_RANGES = [
        ipaddress.ip_network("10.0.0.0/8"),
        ipaddress.ip_network("172.16.0.0/12"),
        ipaddress.ip_network("192.168.0.0/16"),
    ]
    
    @staticmethod
    def is_valid_ip(ip: str) -> bool:
        """
        Check if string is a valid IP address.
        
        Args:
            ip: IP address string
            
        Returns:
            True if valid IPv4 or IPv6 address
        """
        try:
            ipaddress.ip_address(ip)
            return True
        except ValueError:
            return False
    
    @staticmethod
    def is_valid_cidr(cidr: str) -> bool:
        """
        Check if string is a valid CIDR notation.
        
        Args:
            cidr: CIDR string (e.g., "192.168.1.0/24")
            
        Returns:
            True if valid CIDR
        """
        try:
            ipaddress.ip_network(cidr, strict=False)
            return True
        except ValueError:
            return False
    
    @staticmethod
    def is_valid_hostname(hostname: str) -> bool:
        """
        Check if string is a valid hostname.
        
        Args:
            hostname: Hostname string
            
        Returns:
            True if valid hostname format
        """
        if len(hostname) > 253:
            return False
        
        # Remove trailing dot if present
        if hostname.endswith('.'):
            hostname = hostname[:-1]
        
        # Hostname regex pattern
        pattern = re.compile(
            r'^(?!-)[A-Za-z0-9-]{1,63}(?<!-)$'
        )
        
        parts = hostname.split('.')
        return all(pattern.match(part) for part in parts)
    
    @staticmethod
    def is_valid_target(target: str) -> bool:
        """
        Check if target is valid for scanning.
        Accepts IP, CIDR, or hostname.
        
        Args:
            target: Scan target string
            
        Returns:
            True if valid scan target
        """
        return (
            NetworkUtils.is_valid_ip(target) or
            NetworkUtils.is_valid_cidr(target) or
            NetworkUtils.is_valid_hostname(target) or
            target.lower() == "localhost"
        )
    
    @staticmethod
    def expand_cidr(cidr: str, max_hosts: int = 256) -> list[str]:
        """
        Expand CIDR notation to list of IP addresses.
        
        Args:
            cidr: CIDR notation string
            max_hosts: Maximum number of hosts to return
            
        Returns:
            List of IP address strings
        """
        try:
            network = ipaddress.ip_network(cidr, strict=False)
            hosts = list(network.hosts())[:max_hosts]
            return [str(h) for h in hosts]
        except ValueError:
            return []
    
    @staticmethod
    def is_private_ip(ip: str) -> bool:
        """
        Check if IP is in private address space.
        
        Args:
            ip: IP address string
            
        Returns:
            True if private IP
        """
        try:
            addr = ipaddress.ip_address(ip)
            return addr.is_private
        except ValueError:
            return False
    
    @staticmethod
    def get_network_class(ip: str) -> Optional[str]:
        """
        Get network class for IPv4 address.
        
        Args:
            ip: IPv4 address string
            
        Returns:
            Network class (A, B, C, D, E) or None
        """
        try:
            addr = ipaddress.ip_address(ip)
            if isinstance(addr, ipaddress.IPv4Address):
                first_octet = int(str(addr).split('.')[0])
                if first_octet < 128:
                    return "A"
                elif first_octet < 192:
                    return "B"
                elif first_octet < 224:
                    return "C"
                elif first_octet < 240:
                    return "D"
                else:
                    return "E"
        except ValueError:
            pass
        return None
    
    @staticmethod
    def get_subnet_info(cidr: str) -> Optional[dict]:
        """
        Get subnet information from CIDR.
        
        Args:
            cidr: CIDR notation string
            
        Returns:
            Dictionary with subnet info or None
        """
        try:
            network = ipaddress.ip_network(cidr, strict=False)
            return {
                "network_address": str(network.network_address),
                "broadcast_address": str(network.broadcast_address),
                "netmask": str(network.netmask),
                "prefix_length": network.prefixlen,
                "num_hosts": network.num_addresses - 2 if network.prefixlen < 31 else network.num_addresses,
                "is_private": network.is_private,
            }
        except ValueError:
            return None
    
    @staticmethod
    def normalize_target(target: str) -> str:
        """
        Normalize scan target to consistent format.
        
        Args:
            target: Raw target string
            
        Returns:
            Normalized target string
        """
        target = target.strip().lower()
        
        # Handle localhost variations
        if target in ("localhost", "127.0.0.1", "::1"):
            return "127.0.0.1"
        
        return target

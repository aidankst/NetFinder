"""
XML parsing utilities.
Provides helpers for parsing nmap and other XML outputs.
"""

import xmltodict
from typing import Any, Optional
from app.core.logging import get_logger

logger = get_logger(__name__)


class XmlParser:
    """
    XML parsing utility class.
    Provides methods for parsing XML content into Python dictionaries.
    """
    
    @staticmethod
    def parse(xml_content: str) -> Optional[dict[str, Any]]:
        """
        Parse XML content into a dictionary.
        
        Args:
            xml_content: XML string to parse
            
        Returns:
            Parsed dictionary or None on error
        """
        try:
            return xmltodict.parse(xml_content)
        except Exception as e:
            logger.error(f"Failed to parse XML: {e}")
            return None
    
    @staticmethod
    def safe_get(data: dict, *keys: str, default: Any = None) -> Any:
        """
        Safely navigate nested dictionary structure.
        
        Args:
            data: Dictionary to navigate
            *keys: Sequence of keys to traverse
            default: Default value if path not found
            
        Returns:
            Value at path or default
        """
        current = data
        for key in keys:
            if isinstance(current, dict):
                current = current.get(key, default)
            else:
                return default
        return current
    
    @staticmethod
    def ensure_list(value: Any) -> list:
        """
        Ensure value is a list.
        
        Args:
            value: Value to convert (single item or list)
            
        Returns:
            List containing the value(s)
        """
        if value is None:
            return []
        if isinstance(value, list):
            return value
        return [value]
    
    @staticmethod
    def get_attr(element: dict, attr_name: str, default: Any = None) -> Any:
        """
        Get XML attribute value (prefixed with @).
        
        Args:
            element: Dictionary representing XML element
            attr_name: Attribute name (without @ prefix)
            default: Default value
            
        Returns:
            Attribute value or default
        """
        if isinstance(element, dict):
            return element.get(f"@{attr_name}", default)
        return default

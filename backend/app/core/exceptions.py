"""
Custom exceptions for the application.
Provides structured error handling with HTTP status codes.
"""

from typing import Any, Optional


class NetFinderException(Exception):
    """Base exception for all NetFinder errors."""
    
    def __init__(
        self,
        message: str,
        code: str = "INTERNAL_ERROR",
        details: Optional[dict[str, Any]] = None
    ):
        self.message = message
        self.code = code
        self.details = details or {}
        super().__init__(self.message)


class ScanException(NetFinderException):
    """Exception raised during scanning operations."""
    
    def __init__(self, message: str, details: Optional[dict[str, Any]] = None):
        super().__init__(message, code="SCAN_ERROR", details=details)


class ScanTimeoutException(ScanException):
    """Exception raised when a scan times out."""
    
    def __init__(self, target: str, timeout: int):
        super().__init__(
            message=f"Scan timed out for target '{target}' after {timeout} seconds",
            details={"target": target, "timeout": timeout}
        )


class InvalidTargetException(ScanException):
    """Exception raised for invalid scan targets."""
    
    def __init__(self, target: str, reason: str = "Invalid format"):
        super().__init__(
            message=f"Invalid scan target: {target}. {reason}",
            details={"target": target, "reason": reason}
        )


class CommandExecutionException(NetFinderException):
    """Exception raised when external command execution fails."""
    
    def __init__(
        self,
        command: str,
        return_code: int,
        stderr: str = ""
    ):
        super().__init__(
            message=f"Command failed with return code {return_code}",
            code="COMMAND_ERROR",
            details={
                "command": command,
                "return_code": return_code,
                "stderr": stderr
            }
        )


class VulnerabilityException(NetFinderException):
    """Exception raised during vulnerability scanning."""
    
    def __init__(self, message: str, details: Optional[dict[str, Any]] = None):
        super().__init__(message, code="VULNERABILITY_ERROR", details=details)


class ConfigurationException(NetFinderException):
    """Exception raised for configuration issues."""
    
    def __init__(self, message: str, details: Optional[dict[str, Any]] = None):
        super().__init__(message, code="CONFIG_ERROR", details=details)

"""
Base service class.
Provides common functionality for all services.
"""

from abc import ABC
from typing import TypeVar, Generic
from app.core.logging import LoggerMixin
from app.utils.command_runner import CommandRunner, command_runner
from app.config.settings import Settings, get_settings

T = TypeVar("T")


class BaseService(ABC, LoggerMixin, Generic[T]):
    """
    Abstract base service class.
    
    Provides common functionality:
    - Logging via LoggerMixin
    - Access to settings
    - Command runner for external tools
    """
    
    def __init__(
        self,
        settings: Settings | None = None,
        cmd_runner: CommandRunner | None = None
    ):
        """
        Initialize base service.
        
        Args:
            settings: Application settings (uses default if None)
            cmd_runner: Command runner instance (uses default if None)
        """
        self._settings = settings or get_settings()
        self._cmd_runner = cmd_runner or command_runner
    
    @property
    def settings(self) -> Settings:
        """Get application settings."""
        return self._settings
    
    @property
    def cmd_runner(self) -> CommandRunner:
        """Get command runner instance."""
        return self._cmd_runner

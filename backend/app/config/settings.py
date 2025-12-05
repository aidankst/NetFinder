"""
Application settings and configuration management.
Uses Pydantic Settings for environment variable management.
"""

from functools import lru_cache
from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    
    # Application
    app_name: str = "NetFinder"
    app_version: str = "1.0.0"
    debug: bool = True
    
    # API
    api_prefix: str = "/api/v1"
    
    # CORS
    cors_origins: list[str] = ["*"]
    
    # Scanning
    nmap_path: str = "nmap"
    default_scan_timeout: int = 300  # seconds
    max_concurrent_scans: int = 5
    
    # Vulnerability scanning
    vuln_db_path: Optional[str] = None
    enable_cve_lookup: bool = True
    
    # Logging
    log_level: str = "INFO"
    log_format: str = "%(asctime)s - %(name)s - %(levelname)s - %(message)s"
    
    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = False


@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()

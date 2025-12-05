"""
API v1 router aggregation.
"""

from fastapi import APIRouter
from app.api.v1.scan import router as scan_router
from app.api.v1.vulnerability import router as vulnerability_router

router = APIRouter(prefix="/api/v1")

router.include_router(scan_router, tags=["Scanning"])
router.include_router(vulnerability_router, tags=["Vulnerabilities"])

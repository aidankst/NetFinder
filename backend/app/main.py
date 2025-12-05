"""
NetFinder Backend Application.
Main FastAPI application entry point.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config.settings import get_settings
from app.core.logging import setup_logging, get_logger
from app.api.v1.router import router as api_router
from app.api.v1.websocket import websocket_handler

# Initialize settings and logging
settings = get_settings()
setup_logging()
logger = get_logger(__name__)

# Create FastAPI app
app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Network scanning and vulnerability detection platform",
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API routes
app.include_router(api_router)

# WebSocket endpoint
app.add_api_websocket_route("/ws", websocket_handler)


@app.get("/")
async def root():
    """Health check endpoint."""
    return {
        "status": "running",
        "app": settings.app_name,
        "version": settings.app_version,
    }


@app.get("/health")
async def health():
    """Detailed health check."""
    return {
        "status": "healthy",
        "services": {
            "api": "up",
            "websocket": "up",
        }
    }


@app.on_event("startup")
async def startup_event():
    """Application startup handler."""
    logger.info(f"Starting {settings.app_name} v{settings.app_version}")


@app.on_event("shutdown")
async def shutdown_event():
    """Application shutdown handler."""
    logger.info("Shutting down...")

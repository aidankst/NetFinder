"""
Legacy main.py - Redirects to new architecture.

The application has been refactored to use a multi-layered architecture.
Start the application with: uvicorn app.main:app --reload --port 8000
"""

# Re-export app from new location for backward compatibility
from app.main import app

# Keep the old entry point working
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)

# NetFinder

NetFinder is a full‑stack network scanning and visualization platform. The backend exposes FastAPI endpoints and WebSocket streams for discovery, port, and vulnerability scanning. The frontend renders an interactive 3D network map with gesture controls and real‑time updates.

- Backend entrypoint: `backend/app/main.py`
- Frontend entrypoint: `frontend/src/main.tsx`
- WebSocket endpoint: `ws://localhost:8000/ws`

## Quick Start

- Backend
  - Install dependencies: `python -m venv venv && source venv/bin/activate && pip install -r backend/requirements.txt`
  - Run server: `uvicorn app.main:app --reload --port 8000` (from `backend/`)
  - Docs: `http://localhost:8000/docs`
- Frontend
  - Install: `cd frontend && npm install`
  - Dev: `npm run dev` then open printed local URL

## Project Structure

- `backend/` FastAPI application with layered services, domain models, and utilities
- `frontend/` Vite + React app with `react-three-fiber` visualization and gesture UI

## Backend Overview

- App
  - `backend/app/main.py` — FastAPI app, CORS, routers, WebSocket route, health checks
  - `backend/main.py` — legacy entrypoint re‑exporting `app.main:app` for backward compatibility
- API v1
  - `backend/app/api/v1/router.py` — aggregates routers under `/api/v1`
  - `backend/app/api/v1/scan.py` — network and port scanning endpoints
  - `backend/app/api/v1/vulnerability.py` — vulnerability scan endpoints
  - `backend/app/api/v1/websocket.py` — real‑time scanning via WebSocket
  - `backend/app/api/dependencies.py` — lru‑cached service providers
- Domain Models
  - `backend/app/domain/models/host.py` — host properties and `HostStatus`
  - `backend/app/domain/models/port.py` — port, `PortState`, `Protocol`
  - `backend/app/domain/models/vulnerability.py` — vulnerability, `Severity`
  - `backend/app/domain/models/scan_result.py` — `ScanResult`, `ScanType`, `ScanStatus`
- Services
  - `backend/app/services/network_scanner.py` — nmap discovery and parsing
  - `backend/app/services/port_scanner.py` — port scanning, profiles, parsing
  - `backend/app/services/vulnerability_scanner.py` — NSE scripts, CVE extraction
  - `backend/app/services/sbom_generator.py` — CycloneDX‑like network SBOM
  - `backend/app/services/base.py` — shared settings, logging, command runner
- Core & Config
  - `backend/app/core/logging.py` — global logging setup and helpers
  - `backend/app/core/exceptions.py` — typed exceptions for operations
  - `backend/app/config/settings.py` — `pydantic-settings` backed app config
- Utils
  - `backend/app/utils/command_runner.py` — async subprocess runner with timeout
  - `backend/app/utils/network_utils.py` — target validation, normalization
  - `backend/app/utils/xml_parser.py` — XML to dict parsing helpers

### API Surface

- GET `/` and `/health` — health checks (`backend/app/main.py`)
- Router prefix `/api/v1` (`backend/app/api/v1/router.py`)
- POST `/api/v1/scan/network` — discovery
- POST `/api/v1/scan/ports` — port scan (or profile)
- POST `/api/v1/scan/full` — discovery + per‑host port scan + SBOM
- POST `/api/v1/vulnerability/scan` — vuln scan (script categories)
- GET `/api/v1/vulnerability/categories` — available categories
- WebSocket `/ws` — commands `{action: scan|port_scan|vuln_scan, ...}`

### Notable Implementations

- FastAPI app setup and WebSocket registration in `backend/app/main.py:19-41`
- v1 router composition in `backend/app/api/v1/router.py:9-12`
- Discovery endpoint (`scan_network`) in `backend/app/api/v1/scan.py:44-75`
- Port scan endpoint (`scan_ports`) in `backend/app/api/v1/scan.py:79-125`
- Full scan orchestration in `backend/app/api/v1/scan.py:128-169`
- Vulnerability scan endpoint in `backend/app/api/v1/vulnerability.py:45-93`
- WebSocket command loop and handlers in `backend/app/api/v1/websocket.py:57-90` and handlers at `94-208`
- Network scanning command builder and XML parsing in `backend/app/services/network_scanner.py:118-231`
- Port scanning command builder and parsing in `backend/app/services/port_scanner.py:128-238`
- Vulnerability scan builder and extraction in `backend/app/services/vulnerability_scanner.py:112-260`
- Aggregated result shape and helpers in `backend/app/domain/models/scan_result.py:35-132`

### Configuration

- Settings (`Settings`) in `backend/app/config/settings.py:11-47`
  - `nmap_path`, `default_scan_timeout`, `cors_origins`, `enable_cve_lookup`
  - `.env` support via `env_file = ".env"`

### Requirements

- `backend/requirements.txt` lists FastAPI, websockets, xmltodict, python‑nmap, pytest, etc.
- Ensure `nmap` is installed and accessible at `settings.nmap_path`.

## Frontend Overview

- Vite + React 19 with `@react-three/fiber`, `drei`, Tailwind v4
- Real‑time integration via WebSocket to `ws://localhost:8000/ws`

- Entrypoints
  - `frontend/index.html` — root HTML
  - `frontend/src/main.tsx` — bootstrap React
  - `frontend/src/App.tsx` — orchestrates scene, WebSocket, panels
- 3D Scene and UI
  - `frontend/src/components/NetworkScene.tsx` — renders nodes, connections, particles
  - `frontend/src/components/NodeDetailPanel.tsx` — node details, ports, vuln badges
  - `frontend/src/components/ScanControlPanel.tsx` — target input and scan type select
  - `frontend/src/components/ThreatOverlay.tsx` — threat metrics visualization
- Gesture System
  - `frontend/src/context/GestureContext.tsx` — global gesture state and actions
  - `frontend/src/components/HandController.tsx` — MediaPipe Tasks‑Vision integration
  - `frontend/src/components/VirtualCursor.tsx` — hand skeleton overlay
  - `frontend/src/components/GestureOverlay.tsx` — HUD and settings

### Data Flow

- WebSocket messages from backend are handled in `frontend/src/App.tsx:124-203`,
  converting `ScanResult` into `NodeData` for visualization and panels.
- Gesture actions trigger scene camera updates and UI interactions via `GestureContext`.

### Scripts

- `npm run dev` — start Vite dev server
- `npm run build` — typecheck and build
- `npm run lint` — ESLint over project

## End‑to‑End Workflow

1. Start backend `uvicorn app.main:app --reload --port 8000` in `backend/`.
2. Start frontend `npm run dev` in `frontend/`.
3. Use the Scan panel to send commands over WebSocket (`scan`, `vuln_scan`).
4. Observe real‑time updates: nodes, port indicators, vulnerability rings.
5. Optional: run REST endpoints via `http://localhost:8000/docs`.

## SBOM

- Generate CycloneDX‑like network SBOM with `SbomGeneratorService` from a `ScanResult`.
- Included in `/api/v1/scan/full` response (`scan.py:158-164`).

## Notes

- Requires `nmap` in PATH or set `NMAP_PATH` via environment to match `settings.nmap_path`.
- On macOS, you may need `brew install nmap`.
- WebSocket address is configurable via frontend code if backend port differs.

---

For deeper details, see `backend/README.md` and `frontend/README.md`.

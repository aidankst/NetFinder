# Backend Documentation

FastAPI application providing network discovery, port scanning, and vulnerability detection, plus a WebSocket interface for real‑time scanning.

## Overview

- App setup in `app/main.py` with CORS, routers, health, and `/ws` WebSocket
- Layered architecture: API → Services → Domain Models → Utils/Core
- Command execution via async `CommandRunner` wrapping `nmap`

## Entrypoints

- `app/main.py`
  - App creation and middleware (`app/main.py:19-35`)
  - Router inclusion and WebSocket route (`app/main.py:37-41`)
  - Health endpoints (`app/main.py:44-63`)
  - Lifecycle events (`app/main.py:66-75`)
- `backend/main.py`
  - Legacy shim re‑exporting `app.main:app` and runnable module (`backend/main.py:8-14`)

## API v1

- Router: `app/api/v1/router.py:9-12` under prefix `/api/v1`
- Scanning: `app/api/v1/scan.py`
  - POST `/scan/network` → discovery (`scan.py:44-75`)
  - POST `/scan/ports` → port scan (`scan.py:79-125`)
  - POST `/scan/full` → discovery + per‑host ports + SBOM (`scan.py:128-169`)
- Vulnerabilities: `app/api/v1/vulnerability.py`
  - POST `/vulnerability/scan` → NSE scripts (`vulnerability.py:45-93`)
  - GET `/vulnerability/categories` → script presets (`vulnerability.py:95-123`)
- WebSocket: `app/api/v1/websocket.py`
  - Handler registration and loop (`websocket.py:57-90`)
  - Supported actions: `scan`, `port_scan`, `vuln_scan` (`websocket.py:61-65`)
  - Handlers: discovery (`websocket.py:94-136`), ports (`websocket.py:138-158`), vuln (`websocket.py:161-208`)

## Services

- Base: `app/services/base.py`
  - Settings (`get_settings`) and `CommandRunner` injection (`base.py:25-48`)
- Discovery: `app/services/network_scanner.py`
  - Build nmap args per `ScanType` (`network_scanner.py:118-140`)
  - Parse XML to hosts and ports (`network_scanner.py:142-231`)
- Ports: `app/services/port_scanner.py`
  - Port profiles (`port_scanner.py:23-30`)
  - Build commands (`port_scanner.py:128-164`)
  - Parse port results (`port_scanner.py:166-238`)
- Vulnerabilities: `app/services/vulnerability_scanner.py`
  - Script categories (`vulnerability_scanner.py:26-33`)
  - Build commands (`vulnerability_scanner.py:112-134`)
  - CVE extraction and severity (`vulnerability_scanner.py:191-260`)
- SBOM: `app/services/sbom_generator.py`
  - CycloneDX‑like network SBOM generation (`sbom_generator.py:25-83`)
  - JSON output helper (`sbom_generator.py:84-101`)

## Domain Models

- `ScanResult`: aggregate (`scan_result.py:35-132`)
  - Helpers: totals and duration (`scan_result.py:65-115`)
  - Mutators: `add_host`, `add_port`, `add_vulnerability` (`scan_result.py:118-132`)
- `Host`: properties and serialization (`host.py:20-74`)
- `Port`: service/version and state (`port.py:24-50`)
- `Vulnerability`: severity, CVE, serialization (`vulnerability.py:36-100`)
- Enums: `ScanType`, `ScanStatus`, `HostStatus`, `PortState`, `Protocol`, `Severity`

## Utilities & Core

- `XmlParser`: XML dict parsing and helpers (`xml_parser.py:19-89`)
- `NetworkUtils`: target validation and normalization (`network_utils.py:26-211`)
- `CommandRunner`: async subprocess with timeout (`command_runner.py:30-139`)
- Logging: `core/logging.py` setup (`logging.py:13-41`) and mixin (`logging.py:56-62`)
- Exceptions: typed errors (`core/exceptions.py:9-82`)
- Settings: `pydantic-settings` (`config/settings.py:11-47`)

## WebSocket Commands

- `scan` — discovery; for FULL/STEALTH also triggers port scans (`websocket.py:115-130`)
- `port_scan` — targeted port scan with `ports` or `profile` (`websocket.py:138-158`)
- `vuln_scan` — discovery → ports → vuln (`websocket.py:167-205`)

Messages include status updates (`scanning`, `scanning_ports`, `scanning_vulnerabilities`, `complete`) and payload `data` as `ScanResult.to_dict()`.

## Configuration

Environment variables via `.env` (see `config/settings.py`). Key fields:

- `APP_NAME`, `APP_VERSION`, `DEBUG`
- `API_PREFIX`
- `CORS_ORIGINS`
- `NMAP_PATH`
- `DEFAULT_SCAN_TIMEOUT`
- `ENABLE_CVE_LOOKUP`

## Requirements

- Python 3.10+
- `nmap` installed and accessible
- Install Python deps from `backend/requirements.txt`

## Running

- Development: `uvicorn app.main:app --reload --port 8000`
- Docs UI: `http://localhost:8000/docs`

## Notes

- `network_scanner.py` avoids `-O` requiring root; uses `-sV`, `-sC` for service detection in FULL scans.
- Vulnerability scanning increases timeout (`default_scan_timeout * 2`).

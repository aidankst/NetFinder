# Frontend Documentation

Vite + React application rendering a 3D network visualization with gesture controls and real‑time updates from the backend.

## Overview

- Rendering with `@react-three/fiber` and `@react-three/drei`
- UI styling with Tailwind v4
- WebSocket client to `ws://localhost:8000/ws`
- Gesture control via MediaPipe Tasks‑Vision

## Entrypoints

- `src/main.tsx` — app bootstrap
- `src/App.tsx` — orchestrates WebSocket, data shaping, scene, and panels
- `index.html` — root HTML

## Components

- Scene & Visualization
  - `components/NetworkScene.tsx` — nodes, connections, particles, camera controller
  - Node types: `router`, `device`, `server`, `vulnerable`
  - Visual cues: port indicators, vulnerability rings, labels
- Panels
  - `components/ScanControlPanel.tsx` — target and scan type, triggers WebSocket actions
  - `components/NodeDetailPanel.tsx` — host ports and vulnerability badges
  - `components/ThreatOverlay.tsx` — computed threat score and stats
- Gestures
  - `context/GestureContext.tsx` — global state, actions, settings
  - `components/HandController.tsx` — MediaPipe integration and pointer simulation
  - `components/VirtualCursor.tsx` — hand skeleton overlay
  - `components/GestureOverlay.tsx` — HUD for gesture status and settings

## Data Flow

- WebSocket messages handled in `src/App.tsx:124-203` construct `NodeData[]`
  - Ports mapped from `ScanResult.ports[ip]`
  - Vulnerabilities filtered per host by `affected_port`
  - Node positions distributed around circular rings for readability

## Scripts

- `npm run dev` — start dev server
- `npm run build` — typecheck (`tsc -b`) and bundle
- `npm run lint` — ESLint

## Configuration & Styling

- Tailwind imported in `src/index.css`
- Primary UI color selectable at runtime in `App.tsx`

## Running

1. Start backend on port `8000`.
2. `npm install && npm run dev` in `frontend/`.
3. Use the Scan panel to trigger `scan`/`vuln_scan`. Results render live.

## Integration Notes

- WebSocket URL: `ws://localhost:8000/ws` (modify in `App.tsx` if backend runs on another port)
- The scene’s `OrbitControls` react to simulated pointer events from `HandController.tsx`.

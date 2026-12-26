# Placeform

An architectural exterior design studio built with React, TypeScript, MapLibre + Terra Draw, and React Three Fiber. The [Presidio demo](docs/hackathon-demo.md) opens on **Concepts** with four prepared images and matching Three.js models.

## Run locally

Requires Node 22.13+ and npm.

```sh
npm ci
npm run dev -- --host 0.0.0.0 --port 3001
```

Open http://localhost:3001. The following path works without API keys, a Codex login, a microphone or a drawn boundary. Use a WebGL 2 browser for the interactive model.

1. Choose **Lantern Spine** in **Concepts**, then **View in 3D**.
2. Set **Camera** to **Aerial**. Type `Set daylight to 18` in **Camera & daylight** and press Enter. Geometry is fixed. **Place** lets you edit the brief and study boundary.
3. Choose **Export → Project specification** to save the current design as JSON. History stays in this browser.
4. In a fresh browser, choose **Export → Open project JSON**, select the file, review the concept and choose **Open backup**. Return to **View in 3D** to check the camera and daylight. Opening a backup keeps your previous design in History and uses the next local revision if the file’s revision is already taken.

The **Architectural review package** contains the selected reference PNG, `building-specification.json`, boundary and research. Open the 3D model first to include a GLB and four rendered views. Extract the JSON to reopen a study from the ZIP. Only backups from this fixed demo are supported. Earlier Portland projects use separate storage, and the older drawing sheets describe different geometry, so they are excluded from this demo.

## Optional provider connections

For local development, copy `.dev.vars.example` to `.dev.vars` if needed, set the relevant secrets and restart the server. For the hosted version, configure the same values as server secrets through Sites.

- `OPENAI_API_KEY`: Paid OpenAI Realtime voice using `gpt-realtime-2.1`, a WebRTC connection, server-mediated SDP exchange, and the same validated action interpreter as typed commands. Optional `OPENAI_REALTIME_MODEL` override. Microphone access requires HTTPS or localhost. Sessions stop after five minutes; provider usage is billed separately from ChatGPT/Codex. Current pricing is linked in Connections.
- `AIAND_API_KEY`: AIand video API. Film automatically checks the connection and shows whether the key owner has accepted Video Service Terms. If needed, use its direct AIand Video console link, accept the terms, then refresh the connection. The app checks the live `/v1/videos/models` catalog for `minimaxai/minimax-h3`, verifies the 768p rate again before submitting, uploads the selected image or a pair of model frames, and requires the displayed Generate action. See `docs/video-research.md` for verified provider inputs and pricing. Unknown submission outcomes require history reconciliation before retrying; the app never automatically repeats a paid POST.

No long-lived key is sent to browser code or stored in project exports. `/api/status` reports only connection availability. The hosted site is intended to remain owner-only: its provider keys and video history belong to the key owner. In-memory rate limits are a prototype guard, not an account-level billing cap.

## Prepared context and older workflows

**Place → Prepared research** shows interpretations of the [Watt Wonder / Presidio board](https://www.are.na/oscar-hong/watt-wonder-presidio-design-inspiration). See `lib/presidio-board.json` for the snapshot and `lib/presidio.ts` for curated evidence. Parcel conditions remain unverified. Map tiles and external references need network access.

The repository retains the earlier research, image-generation and parametric design modules for compatibility and testing. The fixed demo does not start those jobs. The earlier workflow used the local signed-in Codex CLI for text and the OpenAI API for Sunburst images.

Local Codex jobs are saved under `~/.cache/placeform/<workspace-hash>/`. Up to four jobs run concurrently, with a 15-minute timeout. Stopping/restarting the local server interrupts active subscription jobs; their records identify the interruption and offer retry. Provider background responses are subject to provider retention; browser storage is local to the current browser and origin. Keep a project export for portable backups.

Official integration references: [Codex SDK and local integrations](https://learn.chatgpt.com/docs/codex-sdk), [Responses background jobs](https://developers.openai.com/api/docs/guides/background), [image generation](https://developers.openai.com/api/docs/guides/image-generation), and [web search](https://developers.openai.com/api/docs/guides/tools-web-search).

The earlier Portland images were generated with the built-in subscription image tool. Exact prompts/provenance are in `public/assets/manifest.json`. The bundled walkthrough is an original recording of the actual Three.js model, without AI video processing. OSM tiles and Wikimedia context photos retain on-screen attribution; source details are in `docs/place-research.md` and `lib/research.ts`.

## Validation

```sh
npm run typecheck
npm test
npm run lint
npm run build
npm audit
```

With the studio running and Playwright Chromium installed, run `npx playwright test tests/browser --workers=1` to check history and backup restoration. Set `PLACEFORM_URL` for a different local address. The Node suite also covers the older generation workflows. Mocked provider tests do not establish live API availability.

## Scope

This is schematic architectural design, not construction or engineering documentation. Study boundaries are speculative and existing occupation, ownership, zoning, utilities and parcel-specific flood status are unverified. The model represents equipment, operational zones, site access and context schematically. No noise, energy, cooling-water, carbon, ecological or flood-performance values are claimed. Four concepts are design-intent images; the detailed procedural model resolves their general vocabulary without claiming a literal photogrammetric reconstruction. Sun positions are art-directed; pedestrian navigation has no collision system.

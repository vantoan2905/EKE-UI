# EKE Ops — frontend demo

A React, TypeScript, Vite and Tailwind CSS frontend. The chat interface references the [shadcn chatbot template](https://github.com/shadcn-ui/chatbot-template) (MIT); the login screen references [shadcn login blocks](https://ui.shadcn.com/blocks/login).

## Interface preview

These screenshots show the original demo workspace and fictional sample data. The OCR and document knowledge workflows use the connected backend.

### Sign in
![Sign-in view](docs/images/sign-in.png)

### Create an account
![Registration view](docs/images/registration.png)

### Forgot password
![Password reset request view](docs/images/forgot-password.png)

### Knowledge assistant
![Chat view](docs/images/chat.png)

### Role dashboard
![Dashboard view](docs/images/dashboard.png)

### Tasks
![Tasks view](docs/images/tasks.png)

### Approvals
![Approvals view](docs/images/approvals.png)

### Notifications
![Notifications view](docs/images/notifications.png)

### OCR workspace
![OCR workspace](docs/images/ocr.png)

### Account settings
![Account settings dialog](docs/images/settings.png)

### Help
![Help dialog](docs/images/help.png)

## Run locally

Install Node.js 20.19+ or 22.12+ and npm:

```bash
cp .env.example .env
npm install
npm run dev
```

Open the address printed by Vite (default: http://127.0.0.1:5173). Vite reads `FRONTEND_BIND_ADDRESS`, `FRONTEND_PORT` and `FRONTEND_PREVIEW_PORT` from `.env` and forwards `/api` to `VITE_API_PROXY_TARGET`. Alternatively, run both projects and PostgreSQL from the repository root using Compose.

```bash
npm run test
npm run build
npm run preview
```

## Run with Docker Compose

Copy `.env.example` to `.env`, adjust the settings, and run `docker compose up -d --build` in this directory. The UI can start without the backend. For proxied API requests, `API_UPSTREAM` must point to the backend on the shared Docker network; set the same `EKE_NETWORK_NAME` in both projects. Alternatively, set `VITE_API_BASE_URL` to a public API URL before building and configure CORS on the backend. Stop this stack before starting the same services from the root Compose file to avoid port conflicts.

## Deploy independently

The frontend can be built and served separately from the backend. For a static host or a frontend deployed on another origin, set `VITE_API_BASE_URL` to the public backend URL before building:

```bash
VITE_API_BASE_URL=https://api.example.com npm run build
```

The URL is embedded in the build. Set `CORS_ALLOWED_ORIGINS` on the backend to the frontend's exact origin. No secret should be stored in a `VITE_` variable because it is included in browser code.

The Nginx template reads `FRONTEND_CONTAINER_PORT`, `NGINX_RESOLVER` and `API_UPSTREAM` from the container environment. With the example ports, build and run the frontend image with a direct backend URL as follows.

```bash
docker build --build-arg VITE_API_BASE_URL=https://api.example.com -t eke-ops-frontend .
docker run -d --name eke-ops-frontend --env-file .env -p 5173:80 eke-ops-frontend
```

For same-origin `/api` requests, build with the default `/api` value and set `API_UPSTREAM` on the frontend container to the backend's reachable `host:port` (HTTP). The frontend Compose configuration defaults to `api:8000`. The `npm run preview` command serves a static build and does not provide the Vite development proxy.

## Demo accounts

Register with an email, a password of at least eight characters and a display name. The UI uses the API to register, log in, validate and revoke JWT sessions. The token is stored in the tab's `sessionStorage` and checked again on reload. Email addresses are not verified; do not use real credentials. Accounts from the earlier browser-only demo must be registered again.

The selected demo role changes the interface only and is stored in the browser; it does not grant backend permissions. Conversations and sample profile details are stored in `localStorage` and remain after logout. Clear the browser's site data to remove them. Replies are predefined in `src/lib/demo.ts` and do not use an LLM or real documents. Fonts load from Google Fonts when available, with system fonts as a fallback.

The language dropdown currently supports English and Vietnamese. To add another language, register its code and label in `src/lib/i18n.ts` and add a matching dictionary. Update the sample replies in `src/lib/demo.ts` if they should also use the new language.

## Document and knowledge features

Register and sign in with an account linked to an organization membership. Start the API, PostgreSQL and ingestion worker before using these screens. A development administrator can provision memberships using the backend's fixture setup.

- **Document Library** searches authorized documents by title or published content. Filter by workspace, document type, tag or the file format of the published revision. Open a document by its title. Writers can archive one document from the row menu or select several rows to archive together.
- **Document details** shows the original file beside Markdown and structured fields. **Run OCR** on a published file creates a new revision for review. Publish the revision before asking questions about it. **Save to library** and **Chat with PDF** in the OCR workspace can reuse a persisted OCR result and carry edited Markdown into the review.
- **Compare versions** shows the lines or fields added and removed between the baseline under **Compare with** and the selected version. Restoring a published revision creates a new version.
- **Chat with PDF** scopes questions to the selected published revision. Open an inline citation to see its evidence while keeping the conversation in place. **Knowledge chat** searches across authorized documents and provides a return link from the source.
- **Knowledge Graph** shows relationships and evidence for a selected node. Open a source and use **Back to entity** to return to the selection.
- **Access Management** lists accounts, roles, departments and projects. Verify the account and scope next to the save button. Document permissions are available in document details.

The UI reads capabilities from the API. Both English and Vietnamese use the same authenticated services and display processing and request errors.

## Password reset demo

Choose **Forgot password?** on the sign-in screen and enter the account email. In the local Compose demo, find the one-time link in `docker compose logs api`, open it, and set a new password. No email is sent. The link expires after 15 minutes; changing the password revokes existing sessions. This is for local demo use because the reset link is written to the API log.

## Demo work and approvals

Choose **Work management** in the navigation to create, update or delete tasks, review sample approval requests and inspect generated notifications. Data is stored in `localStorage`, shared within the browser and not synchronized with the backend. These are demo workflows, not real authorization, notification or approval services.

## OCR workspace

The PDF starts at 55% of the workspace width. Drag the divider or use its arrow keys to resize the panes. Double-click the divider to reset it. Use the page number, zoom and fit-width controls above the PDF. On narrow screens, switch between **Document** and **Results**. Opening a source switches to the document and keeps the selected result in place.

Choose **OCR workspace** in the top navigation to preview a local PDF or image beside an editable Markdown result. PDF, PNG, JPEG and WebP files up to 25 MB are supported. Results open in **View** with formatted headings, tables, lists and LaTeX formulas. Extracted images load from the authenticated API using the image URLs in the OCR response. The editor and Markdown download preserve the source and its relative image references. Choose **Edit** to change the Markdown, then **View** to preview your changes. Copy and export use the latest Markdown. Selecting a file previews it locally. **OCR model** loads the catalog from the backend, shows the registered count, and disables modes that are incompatible with the selected file or missing their runtime. **Automatic** uses the server default. **Run OCR** sends PDFs and images to the authenticated `POST /ocr/markdown` endpoint under the configured API base. Start the stack with the `EKE-Server/compose.gpu.yaml` override to use MinerU. The result footer shows the engine and page count. The mock engine labels its output **Sample result**. For long jobs behind Docker's Nginx proxy, adjust `API_PROXY_READ_TIMEOUT` in `.env`.

After OCR, open **Structured data** and select **Extract fields** to send the
current Markdown to the configured local SLM. Review the proposed values and
their quoted evidence. When PDF source locations are available, selecting a
field opens the corresponding page and highlights the source block. A field
with only textual evidence opens the matching Markdown passage. Fields with
neither form of evidence display **No source available**. **Export
JSON** downloads the fields, model, evidence offsets and available page
locations. Editing the Markdown invalidates the previous extraction result.
The SLM service is enabled through the backend's `compose.slm.yaml` override.

The top navigation includes five default shortcuts. Open **All features** to launch available functions and pin or unpin shortcuts; the selection is saved in the browser. When shortcuts exceed the available space, use the arrow buttons, drag with a mouse, or scroll horizontally with a touchpad or touchscreen.

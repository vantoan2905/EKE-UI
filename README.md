# EKE Ops — EKE-UI

EKE-UI is the React and TypeScript frontend for EKE Ops. Use it to review OCR results against the original PDF, compare revisions and follow citations back to the source.

[Run locally](#run-locally) · [Demo accounts](#demo-accounts) · [Knowledge assistant](#knowledge-assistant) · [OCR workspace](#ocr-workspace) · [Document and knowledge features](#document-and-knowledge-features)

## Interface preview

These screenshots show the running frontend with fictional records and simulated API responses. The invoice example follows the same amount from OCR to a cited answer.

| Sign in | Knowledge assistant |
| --- | --- |
| ![Sign-in form over the black hole background](docs/images/sign-in.png) | ![Demo conversation with search and follow-up prompts](docs/images/chat.png) |
| **Review OCR** | **Chat with PDF** |
| ![Invoice total highlighted on the original PDF beside the Markdown result](docs/images/ocr-result.png) | ![Answer with an open citation to the total on page one](docs/images/pdf-chat.png) |

<details>
<summary>Document Library, OCR, versions and permissions</summary>

| Document Library | OCR workspace |
| --- | --- |
| ![Document search, filters and published versions](docs/images/documents.png) | ![File and model selection in the preview pane](docs/images/ocr.png) |
| **Structured data** | **Compare versions** |
| ![Total field linked to the highlighted amount](docs/images/fields.png) | ![Changed invoice amounts in two revisions](docs/images/versions.png) |
| **Knowledge chat** | **Knowledge Graph** |
| ![Cross-document answer with a citation to the Atlas invoice](docs/images/knowledge-chat.png) | ![Finance tag with its related documents and source links](docs/images/graph.png) |

**Access Management**

![Member roles and scopes with an open membership editor](docs/images/access.png)

</details>

<details>
<summary>Assistant, account settings and help</summary>

| New conversation | Dark theme |
| --- | --- |
| ![Assistant welcome screen and sample questions](docs/images/welcome.png) | ![Conversation with the dark theme enabled](docs/images/chat-dark.png) |
| **Create an account** | **Forgot password** |
| ![Registration form](docs/images/registration.png) | ![Password reset request](docs/images/forgot-password.png) |
| **Account settings** | **Help** |
| ![Demo profile editor](docs/images/settings.png) | ![Help dialog describing the sample replies](docs/images/help.png) |

[View the mobile conversation in Vietnamese](docs/images/chat-mobile.png)

</details>

<details>
<summary>Manager dashboard and work management</summary>

| Role dashboard | Tasks |
| --- | --- |
| ![Manager metrics and quick actions](docs/images/dashboard.png) | ![Sample tasks and completion status](docs/images/tasks.png) |
| **Approvals** | **Notifications** |
| ![Review queue and approval actions](docs/images/approvals.png) | ![Local task and approval updates](docs/images/notifications.png) |

</details>

## Run locally

Install Node.js 20.19+ or 22.12+ and npm. From the EKE-UI directory, run the following commands.

```bash
cp .env.example .env
npm install
npm run dev
```

Open the address printed by Vite, usually <http://127.0.0.1:5173>. Start the API and PostgreSQL for registration and sign-in. Vite reads `FRONTEND_BIND_ADDRESS`, `FRONTEND_PORT` and `FRONTEND_PREVIEW_PORT` from `.env` and forwards `/api` to `VITE_API_PROXY_TARGET`. You can also start the full stack with Docker Compose from the EKE Ops repository root.

Run the tests, build the frontend and preview the production bundle with the following commands.

```bash
npm run test
npm run build
npm run preview
```

## Run with Docker Compose

Copy `.env.example` to `.env`, adjust the settings, and run `docker compose up -d --build` in this directory. The UI can start without the backend. For proxied API requests, `API_UPSTREAM` must point to the backend on the shared Docker network. Set the same `EKE_NETWORK_NAME` in both projects. Alternatively, set `VITE_API_BASE_URL` to a public API URL before building and configure CORS on the backend. Stop this stack before starting the same services from the root Compose file to avoid port conflicts.

## Deploy independently

The frontend can be built and served separately from the backend. For a static host or a frontend deployed on another origin, set `VITE_API_BASE_URL` to the public backend URL before building.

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

Register with an email, a password of at least eight characters and a display name. The UI uses the API to register, log in, validate and revoke JWT sessions. The token is stored in the tab's `sessionStorage` and checked again on reload. Use test credentials because the demo skips email verification. Accounts from the earlier browser-only demo must be registered again.

The selected demo role changes the dashboard. The server determines document permissions from organization membership. Sample profile details and demo conversations remain in `localStorage` after sign-out. Clear the browser's site data to remove them.

## Knowledge assistant

Choose a conversation based on the source you want to use.

| Workspace | Answer source | Where to start |
| --- | --- | --- |
| **Knowledge assistant** | Predefined English and Vietnamese replies from `src/lib/demo.ts` | Choose a suggested question or start a new conversation. |
| **Chat with PDF** | One published document revision | Open a document in the library, select a revision and choose **Chat with PDF**. |
| **Knowledge chat** | Documents the signed-in account can read | Open **Document management** and choose **Knowledge chat**. |

In the demo assistant, **Search conversations** matches titles and message text. Choose **Reuse question** to edit a previous question before sending it. Press **Enter** to send or **Shift+Enter** for a new line. Switching between existing conversations keeps unsent drafts in memory until you reload or sign out.

A conversation fills the available workspace on desktop and mobile. The message history scrolls independently so the composer stays visible. Use **Copy** for one answer or **Download conversation** for a plain-text transcript, including the values from sample charts.

### Appearance and navigation

The sign-in page, assistant and empty OCR preview share a black hole background with copper accents. A ripple spreads from the sign-in button after successful authentication. Use the header to pause visual effects, switch themes or choose English or Vietnamese. The browser remembers these choices. The interface respects the system preference for reduced motion.

Open **All features** to launch a workspace or pin a shortcut. The browser saves your shortcuts. Scroll the shortcut bar horizontally or use its arrows when space is limited.

To add a language, register its code, label and dictionary in `src/lib/i18n.ts`. Add matching sample replies in `src/lib/demo.ts`.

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

Choose **Forgot password?** on the sign-in screen and enter the account email. In the local Compose demo, find the one-time link in `docker compose logs api`, open it, and set a new password. No email is sent. The link expires after 15 minutes. Changing the password revokes existing sessions. This is for local demo use because the reset link is written to the API log.

## Demo work and approvals

Choose **Work management** in the navigation to create, update or delete tasks, review sample approval requests and inspect generated notifications. Data is stored in `localStorage`, shared within the browser and not synchronized with the backend. These are demo workflows, not real authorization, notification or approval services.

## OCR workspace

1. Open **OCR workspace**. In the preview pane, select **Choose file** or drop a PDF, PNG, JPEG or WebP file up to 25 MB. The preview opens locally.
2. Select an **OCR model** or leave **Automatic** selected to use the server default. The list shows the registered model count and disables incompatible models and missing runtimes.
3. Select **Run OCR** to upload the file to the authenticated `POST /ocr/markdown` endpoint under the configured API base. The preview stays visible while the result pane shows progress. The footer shows the engine and page count. The mock engine marks its output **Sample result**.
4. In **Markdown**, select a passage with source coordinates to highlight it on the PDF. Choose **Edit** to revise the text, then **View** to check headings, tables, lists and LaTeX formulas. Copy and export use the latest Markdown. Extracted images load through the authenticated API, and downloads preserve relative image references.

On desktop the PDF starts at 55% of the workspace width. Drag the divider or use its arrow keys to resize the panes. Double-click it to reset the split. Page, zoom and fit-width controls sit above the PDF. On narrow screens, switch between **Document** and **Results**. Opening a source switches to the document and preserves the selected result.

Start the stack with the `EKE-Server/compose.gpu.yaml` override for MinerU. For long jobs behind the Docker Nginx proxy, adjust `API_PROXY_READ_TIMEOUT` in `.env`.

### Structured data

After OCR, open **Structured data** and select **Extract fields** to send the
current Markdown to the configured local SLM. Review the proposed values and
their quoted evidence. When PDF source locations are available, selecting a
field opens the corresponding page and highlights the source block. A field
with only textual evidence opens the matching Markdown passage. Fields with
neither form of evidence display **No source available**. **Export
JSON** downloads the fields, model, evidence offsets and available page
locations. Editing the Markdown invalidates the previous extraction result.
The SLM service is enabled through the backend's `compose.slm.yaml` override.

## Design references

The frontend uses Vite and Tailwind CSS. The chat interface draws on the [shadcn chatbot template](https://github.com/shadcn-ui/chatbot-template) (MIT) and the sign-in screen draws on [shadcn login blocks](https://ui.shadcn.com/blocks/login). The interface uses locally available fonts.

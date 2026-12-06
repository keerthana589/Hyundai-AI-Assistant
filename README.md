# Hyundai AI Automotive Assistant

A React + Vite frontend and FastAPI backend for a Hyundai vehicle information
assistant. The backend is served separately from the frontend.

## Prerequisites

- Node.js and npm
- Python 3.10 or later

## Run the frontend

```powershell
cd frontend
npm install
npm run dev
```

The local website runs at `http://localhost:5173`. Vite proxies `/api` requests
to `http://127.0.0.1:8000` by default; set `VITE_API_PROXY_TARGET` if your
backend uses another URL. Authentication tokens are kept in tab-scoped
`sessionStorage` because the current API returns bearer tokens in JSON.

The dashboard and document library use the authenticated backend APIs. The
assistant, comparison, and recommendation pages search each user's extracted
brochure text locally; results are evidence excerpts, not generated answers or
verified vehicle specifications. Recommendation budget is not evaluated unless
an explicit pricing dataset is added.

## Run the backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API health check is available at `http://127.0.0.1:8000/health`, and
interactive API documentation is at `http://127.0.0.1:8000/docs`.

## Authentication

The backend provides `POST /api/auth/register`, `POST /api/auth/login`, and
the protected `GET /api/auth/me`. Registration requires a name, valid email,
and password with at least 8 characters. Passwords are stored only as bcrypt
hashes. Login returns a 30-minute JWT access token.

Set a private JWT signing key of at least 32 bytes before starting the API.
For local PowerShell development:

```powershell
$env:JWT_SECRET_KEY = python -c "import secrets; print(secrets.token_urlsafe(48))"
uvicorn app.main:app --reload
```

In Swagger UI at `http://127.0.0.1:8000/docs`, register a user, log in with the
same email and password, copy the returned `access_token`, and click **Authorize**
to use `GET /api/auth/me`. Keep real API keys and JWT signing secrets out of
source control.

## PDF document management

Authenticated users can upload and manage Hyundai PDF brochures. PDFs are
limited to 15 MB; each upload is saved under a generated filename in
`backend/uploads/`. The API extracts selectable text locally with PyMuPDF,
identifies a supported Hyundai model when it appears in the text, and stores
600-word chunks with 100-word overlap in SQLite. Scanned PDFs are saved with
`processing_status` set to `no_text`; OCR and embeddings are not included.
Uploading the same PDF more than once for the same account returns HTTP 409.

### Document endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/documents/upload` | Upload and process one PDF (`multipart/form-data`, field `file`) |
| `GET` | `/api/documents` | List your documents |
| `GET` | `/api/documents/{document_id}` | Get your document and its extracted chunks |
| `DELETE` | `/api/documents/{document_id}` | Delete your document and its chunks |

### Brochure search endpoints

These authenticated endpoints only search documents belonging to the signed-in
user. They return matching extracted text with source filenames and page
numbers. No external AI or vehicle-specification API is called.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/assistant/ask` | Find brochure passages relevant to a question (`{"question":"..."}`) |
| `POST` | `/api/vehicles/compare` | Compare evidence for two uploaded models (`{"first_model":"Creta","second_model":"Alcazar"}`) |
| `POST` | `/api/vehicles/recommendations` | Find model brochures matching supported preferences |

Recommendations do not guess missing facts. Budget is reported as unsupported
because there is no structured pricing dataset, and brochure passages must
contain matching evidence for a preference to be considered.

### Test with Swagger UI

1. Start the API with `JWT_SECRET_KEY` configured as described above, then open
   `http://127.0.0.1:8000/docs`.
2. Register a user with `POST /api/auth/register`, or use an existing account.
3. Use `POST /api/auth/login` with that account. Copy `access_token` from the
   response and click **Authorize**; paste the token without adding `Bearer`.
4. Expand `POST /api/documents/upload`, click **Try it out**, choose a `.pdf`
   brochure for the `file` field, then click **Execute**. A successful response
   includes the generated filename, detected model (if found), processing
   status, and chunk count. A scanned PDF is reported as `no_text`.
5. Use `GET /api/documents` to list your uploads. Open a returned document ID
   with `GET /api/documents/{document_id}` to inspect its extracted chunks.
6. Use `DELETE /api/documents/{document_id}` to remove an upload.
7. To check access control, use **Authorize** → **Logout**, then try a document
   endpoint; it should return `401`. A different authenticated account cannot
   read or delete another user's document (the API returns `404`).

Invalid file types return `415`, oversized uploads return `413`, invalid or
corrupted PDFs return `422`, and duplicate uploads return `409`.

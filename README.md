# ENDOCARE — Endoscopy clinical reporting prototype

## What's included
- Live orders workspace with search, patient/MRD ID, order ID, procedure, ordering clinician, department (in the preview), order date/time and status.
- Procedure templates for Upper GI Endoscopy and Colonoscopy. The **Procedure template** selector and **Indication for procedure** field remain at the top of the report editor.
- Doctor-editable structured fields for procedure details, anatomy-specific findings, diagnosis, impression, recommendations and biopsy/intervention details.
- A4 report preview using the supplied Amrita Institute letterhead layout, with patient metadata and procedure heading. Use **Print / Save PDF** to export.
- Browser speech recognition for dictating the diagnosis (Chrome/Edge recommended; microphone permission required).
- Local image browsing, previews and inclusion in the report/PDF.
- Autosave and report history using browser localStorage. Drafts are keyed by unique hospital Order ID, not just Patient ID.
- Express API adapter with demo orders by default and configurable Metaflo endpoint/token settings.

## Run on Windows
Open PowerShell in this folder:

```powershell
npm install
```

Terminal 1 — API server:
```powershell
npm run server
```

Terminal 2 — React UI:
```powershell
npm run dev
```

Open http://localhost:5173

## Metaflo API connection
The actual Amrita Metaflo API base URL, authentication scheme, endpoint paths and response schema were not included in the supplied material. The server therefore starts in **demo mode** until these are configured. This is an integration adapter, not a claim that a live hospital connection is already established.

1. Copy `.env.example` to `.env`.
2. Enter the hospital-approved `METAFLO_BASE_URL`, API token and exact endpoint paths supplied by the Metaflo/API team.
3. Ensure the orders endpoint returns either an array or an object containing `orders` or `data`.
4. Map the hospital response fields to these normalized names in `server/index.js` if its schema differs:
   - `orderId`, `patientId`, `patientName`, `age`, `gender`, `department`, `orderedBy`, `orderDateTime`, `procedure`, `status`, `indication`.
5. Restart `npm run server`. The UI connection indicator will show Metaflo when configured.

Do not put API tokens in frontend variables or commit `.env`. The server currently assumes token/header authentication and a GET orders endpoint; adapt this to the exact Metaflo contract (session login, cookies, headers, pagination, etc.) when provided. If Metaflo uses a different payload envelope, adjust the normalization in `/api/orders`.

## Prototype boundaries
- Demo mode uses illustrative patient data only. Do not enter real patient information into this prototype.
- Drafts and images are stored in the browser's localStorage. This is for local UI testing only, not secure clinical storage or multi-user collaboration.
- The prototype does not yet implement hospital SSO, role permissions, audit trails, server-side report persistence, encrypted image storage, order webhooks, or legally valid e-signatures.
- Voice recognition depends on browser support and microphone permission; dictated text should always be reviewed by the doctor.
- The report layout and clinical fields are a UI starting point. Have the Gastroenterology team approve the wording, mandatory fields, and final report format before clinical use.

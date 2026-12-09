# ENDOCARE
### Endoscopy Reporting & Workflow Management System

ENDOCARE is a web-based application designed to streamline endoscopy reporting by enabling doctors to prepare, review, and finalize procedure reports through a structured digital interface.

The application integrates with the hospital's HIS through the MetaFLO API to retrieve patient and service-order details. It provides procedure-specific report templates, diagnostic documentation, image attachment capabilities, and PDF report generation.

---

## 1. Project Overview

### Problem Statement

The existing endoscopy reporting workflow involves several manual steps:

- Doctors receive patient and procedure details through the hospital information system.
- Endoscopy procedures are performed and recorded using dedicated equipment.
- Doctors prepare diagnostic reports after reviewing procedure images and videos.
- Report preparation and documentation can be time-consuming.
- Patient and procedure details may need to be entered repeatedly.

### Proposed Solution

ENDOCARE provides a centralized application interface for retrieving relevant patient orders and preparing structured endoscopy reports.

The application aims to reduce repetitive data entry, improve reporting efficiency, and provide a standardized reporting workflow.

---

## 2. Key Features

### Patient & Service Order Management
- Fetch patient and service-order details from HIS through MetaFLO API.
- Retrieve patient MRD number and patient name.
- Display service/procedure details.
- Retrieve ordering doctor information where available.
- Filter relevant endoscopy services, including UGI, Upper GI Endoscopy, and Colonoscopy.
- Display incoming orders on the application dashboard.

### Procedure-Specific Report Templates
- Dedicated templates for Upper GI Endoscopy and Colonoscopy.
- Structured diagnostic sections.
- Prefilled report fields.
- Editable findings and diagnosis sections.
- Patient and procedure details populated from available HIS data.

### Image Management
- Upload images from the doctor's local system.
- Add images to the report.
- Add image captions.
- Reorder or remove uploaded images.
- Support a maximum of six images per report.
- Display images in a compact report layout.

### Report Management
- Create and edit report drafts.
- Automatically persist drafts using browser localStorage.
- Reopen saved reports using patient information.
- Review reports before finalization.
- Generate printable reports and save them as PDF.

### Report Status Workflow

The intended report lifecycle is:

1. **Draft** – Report is being prepared.
2. **Marked for Review** – Report is submitted for review and identified on the dashboard.
3. **Review** – Doctor can reopen and edit the report.
4. **Finalized** – Report is finalized and prepared for PDF generation.

*The Marked for Review dashboard status and reopen workflow are subject to implementation in the current application version.*

### Additional Features
- Voice-to-text support for diagnostic documentation, where browser speech recognition is supported.
- Responsive application interface.
- Dashboard-based report navigation.
- Quantico typography and customized visual styling.

---

## 3. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js |
| Build Tool | Vite |
| Styling | CSS |
| Backend | Node.js |
| Backend Framework | Express.js |
| HIS Integration | MetaFLO / Frappe API |
| Authentication with HIS | Frappe API Token |
| Report Persistence | Browser localStorage |
| Report Export | Browser Print / Save as PDF |
| Typography | Google Fonts – Quantico |

---

## 4. System Architecture

```text
              HOSPITAL INFORMATION SYSTEM
                         |
                         |
                   MetaFLO API
                  (GET Requests)
                         |
                         |
                  Node.js / Express
                    Backend
                         |
              /api/orders and related
                    endpoints
                         |
                         |
                  React + Vite
                    Frontend
                         |
             +-----------+-----------+
             |           |           |
          Dashboard   Report       Report
                      Templates    Management
             |           |           |
             +-----------+-----------+
                         |
                    localStorage
                         |
                  Report Drafts
                         |
                         |
                 Print / Save PDF
                         |
                         |
              Manual HIS Upload
```

### Integration Workflow

1. The backend communicates with the hospital's MetaFLO API.
2. MetaFLO retrieves relevant service orders from the HIS database.
3. The backend processes and normalizes the API response.
4. The frontend displays patient and procedure information.
5. Doctors prepare reports using the available templates.
6. Drafts are persisted locally in the browser.
7. Finalized reports can be printed or saved as PDFs.
8. Reports are manually scanned or uploaded into HIS using the hospital's existing process.

---

## 5. Project Structure

```text
ENDOCARE/
│
├── public/
│
├── server/
│   └── index.js
│
├── src/
│   ├── App.jsx
│   ├── styles.css
│   └── assets/
│
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── .env
├── .gitignore
└── README.md
```

*The structure above represents the main application files; additional components and assets may exist in the current repository.*

---

## 6. Installation & Setup

### Prerequisites

Install the following:

- Node.js
- npm
- Git (optional)
- Access to the hospital MetaFLO API

### Step 1: Clone the Repository

```bash
git clone <repository-url>
cd endocare
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Configure Environment Variables

Create a `.env` file in the project root.

```env
# Backend Configuration
PORT=4000

# MetaFLO HIS Integration
METAFLO_BASE_URL=https://your-his-domain
METAFLO_API_KEY=your_api_key
METAFLO_API_SECRET=your_api_secret

# API Endpoints
METAFLO_ORDERS_PATH=/api/method/get-endoscopy-orders
METAFLO_PATIENT_PATH=/api/method/get-patient-details
```

Replace the placeholder values with the credentials and endpoints supplied by the hospital technical team.

**Important:** Never commit API keys, API secrets, or other credentials to GitHub.

### Step 4: Start the Backend

Open a terminal in the project root:

```bash
npm run server
```

The backend runs on:

```text
http://localhost:4000
```

### Step 5: Start the Frontend

Open another terminal:

```bash
npm run dev
```

The frontend runs on:

```text
http://localhost:5173
```

Open the application in your browser:

```text
http://localhost:5173
```

---

## 7. Backend API Endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/health` | GET | Check backend status and configuration |
| `/api/orders` | GET | Retrieve endoscopy service orders |
| `/api/patients/:id` | GET | Retrieve patient details, if configured |

### MetaFLO Authentication

The backend uses Frappe token authentication:

```http
Authorization: token API_KEY:API_SECRET
```

The HIS API credentials are stored in environment variables and should only be accessed by the backend.

---

## 8. HIS Database Integration

ENDOCARE retrieves relevant information through the MetaFLO API.

The service-order query uses the following database entities:

- `service_order`
- `service_master`
- `patient_master`
- `encounter`
- `staff_master`

### Data Retrieved

| Field | Description |
|---|---|
| order_id | Service order identifier |
| service_id | Service identifier |
| service_name | Name of the ordered procedure |
| order_datetime | Service order date and time |
| patient_db_id | Internal patient database ID |
| patient_id | Patient MRD number |
| patient_name | Patient's full name |
| ordered_by_id | Ordering doctor's ID |
| ordered_by_name | Ordering doctor's name |
| encounter_id | Patient encounter identifier |

### Order Filtering

The current Frappe query uses:

- Speciality ID: `46`
- Upper GI Endoscopy
- UGI
- Colonoscopy

Orders are sorted by their order date and time.

The query can also be configured to retrieve only orders generated on the current date.

---

## 9. Data Persistence & Storage

The current prototype uses browser localStorage for report draft persistence.

### Current Implementation

- Report drafts are saved in the browser.
- Saved reports can be reopened from the same browser environment.
- Report edits are persisted locally.
- Reports can be printed or saved as PDFs.

### Important Limitations

- Reports are not currently stored in the HIS database.
- There is no centralized report database in the current prototype.
- Browser localStorage is specific to the browser and device.
- Clearing browser data may remove locally stored drafts.
- Reports must be manually uploaded or scanned into HIS after finalization.

---

## 10. Caching & Order Refresh Strategy

The application can use a backend caching mechanism to avoid repeatedly requesting the complete order list from MetaFLO.

### Proposed Workflow

1. Backend retrieves orders from MetaFLO.
2. The retrieved order list is cached.
3. Backend periodically checks for new orders.
4. New order IDs are compared with cached records.
5. Cache is updated when new or changed orders are detected.
6. Frontend receives the updated order information.

**Note:** HIS integration currently uses GET requests. Unless MetaFLO supports webhooks or event notifications, new orders can only be detected through periodic API polling.

---

## 11. Current Constraints & Future Enhancements

### Current Constraints

- HIS integration is restricted to GET access.
- No POST/WRITE permission is available for saving reports into HIS.
- No central report storage is implemented.
- Report drafts rely on browser localStorage.
- Finalized reports require manual upload into HIS.
- Real-time order detection depends on MetaFLO API availability and polling frequency.

### Future Enhancements

- Improved order monitoring and cache synchronization.
- Real-time dashboard notifications for newly generated orders.
- Centralized report storage, subject to hospital authorization.
- Direct HIS report submission if write access becomes available.
- Improved report audit history and version tracking.
- Role-based access for doctors and administrators.
- Enhanced reporting analytics.

---

## 12. Security Considerations

Before production deployment:

- Use HTTPS for application and API communication.
- Keep HIS credentials on the backend.
- Do not expose API secrets in frontend code.
- Implement hospital-approved user authentication and authorization.
- Restrict access to patient information.
- Validate and sanitize user inputs.
- Apply appropriate session and access controls.
- Ensure local report storage complies with hospital data-security policies.
- Test with synthetic data before handling real patient records.

---

## 13. Development Commands

```bash
# Install dependencies
npm install

# Start backend
npm run server

# Start frontend
npm run dev

# Build production frontend
npm run build

# Preview production build
npm run preview
```

---

## 14. Project Objective

ENDOCARE aims to improve the efficiency and consistency of endoscopy reporting by integrating hospital service-order information with structured digital reporting workflows.

The application provides doctors with a dedicated interface to retrieve relevant patient details, document diagnostic findings, attach procedure images, review reports, and generate PDF documentation while retaining the existing HIS workflow for final report submission.

---

**Project:** ENDOCARE – Endoscopy Reporting & Workflow Management System  
**Frontend:** React + Vite  
**Backend:** Node.js + Express  
**HIS Integration:** MetaFLO / Frappe API  
**Report Storage:** Browser localStorage  
**HIS Access:** GET only
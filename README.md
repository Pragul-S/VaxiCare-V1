# VaxiCare – Smart Child Vaccination Reminder and Management System

A full-stack web application that helps hospitals manage pediatric immunization records and helps parents stay on top of upcoming vaccination dates.

![React](https://img.shields.io/badge/Frontend-React.js-2256CF?style=flat-square&logo=react&logoColor=white)
![Flask](https://img.shields.io/badge/Backend-Python%20Flask-3A4558?style=flat-square&logo=flask&logoColor=white)
![MongoDB](https://img.shields.io/badge/Database-MongoDB%20(PyMongo)-22C55E?style=flat-square&logo=mongodb&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT-EC4E00?style=flat-square)

---

## Table of Contents

- [About the Project](#about-the-project)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [Deployment (Render + MongoDB Atlas)](#deployment-render--mongodb-atlas)
- [Application Screenshots](#application-screenshots)
- [Future Improvements](#future-improvements)
- [Learning and Development](#learning-and-development)
- [License](#license)

---

## About the Project

In many clinics, parents still rely on paper immunization cards to keep track of their child's vaccination dates. Because schedules span several years from birth through adolescence, it is easy for families to forget an upcoming dose or lose track of past records, while hospital staff have no straightforward way to monitor overdue follow-ups across hundreds of patients.

I built VaxiCare to bridge that gap between clinics and families. When a nurse or hospital staff member registers a child, the system generates the child's vaccination schedule from their date of birth and stores it in MongoDB. Parents can register, verify their identity through a secure invitation and OTP workflow, and view their linked children's schedules, reminders, and hospital appointments in one place.

---

## Key Features

- **Role-Based Authentication:** Separate portals and protected API routes for Administrators, Hospital Staff, and Parents using JWT authentication.
- **Child Registration and Management:** Staff can register children with parent contact details, hospital assignment, medical notes, and optional photo or birth certificate uploads, as well as search, filter, sort, edit, and delete records.
- **Secure Parent and Child Account Linking:** Checks whether a parent account already exists and is verified before linking. If no verified account exists, the system generates a time-limited invitation code, verification link, and 6-digit OTP, and blocks linking to unverified parent accounts.
- **Vaccination Schedule Management:** Automatically generates 27 India Universal Immunisation Programme (UIP) vaccine doses (`BCG`, `bOPV`, `Hepatitis B`, `Pentavalent`, `fIPV`, `RVV`, `PCV`, `MR`, `DPT Booster`, `Td`, `Vitamin A`) based on the child's date of birth, with status tracking (`Upcoming`, `Due Today`, `Overdue`, `Completed`).
- **Vaccination History Tracking:** Staff record actual completion dates, administering doctor, hospital, and clinical remarks; parents and staff can view complete dose histories and export records as CSV files.
- **Upcoming Vaccination Reminders:** Background reminder jobs (via APScheduler) and manual staff checks create deduplicated in-app notifications (and optional emails via Flask-Mail) for doses due in 7 days, 3 days, 1 day, or on the due date.
- **Hospital Staff Follow-Up Notifications:** Staff receive follow-up alerts for overdue vaccinations so clinics can reach out to parents promptly.
- **Appointment Management:** Parents can check available hospital time slots and book or cancel visits; staff can confirm, reschedule, or complete appointments while database indexes prevent double-booked slots.
- **Dashboards and Reports:** Role-specific dashboards pull live statistics from MongoDB, and staff/admins can filter monthly and vaccine-wise reports by date range or status and export CSV reports.

---

## Technology Stack

**Frontend**
- React.js
- HTML5
- CSS3
- JavaScript

**Backend**
- Python
- Flask

**Database**
- MongoDB
- PyMongo

**Other Technologies**
- Axios
- React Router DOM
- JWT authentication (`Flask-JWT-Extended`)
- Flask-CORS
- APScheduler & Flask-Mail

---

## Project Structure

```text
VaxiCare-V1/
├── .gitignore
├── LICENSE
├── README.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── run.py
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py
│   │   ├── extensions.py
│   │   ├── controllers/
│   │   │   ├── appointment_controller.py
│   │   │   ├── auth_controller.py
│   │   │   ├── child_controller.py
│   │   │   ├── hospital_controller.py
│   │   │   ├── notification_controller.py
│   │   │   ├── report_controller.py
│   │   │   ├── user_controller.py
│   │   │   ├── vaccination_controller.py
│   │   │   └── vaccine_controller.py
│   │   ├── middleware/
│   │   │   └── auth_middleware.py
│   │   ├── models/
│   │   │   └── indexes.py
│   │   ├── routes/
│   │   │   ├── appointment_routes.py
│   │   │   ├── auth_routes.py
│   │   │   ├── child_routes.py
│   │   │   ├── hospital_routes.py
│   │   │   ├── notification_routes.py
│   │   │   ├── report_routes.py
│   │   │   ├── user_routes.py
│   │   │   ├── vaccination_routes.py
│   │   │   └── vaccine_routes.py
│   │   ├── services/
│   │   │   ├── email_service.py
│   │   │   ├── linking_service.py
│   │   │   ├── reminder_service.py
│   │   │   ├── schedule_service.py
│   │   │   ├── scheduler_service.py
│   │   │   └── seed_service.py
│   │   └── utils/
│   │       ├── csv_utils.py
│   │       ├── date_utils.py
│   │       ├── file_utils.py
│   │       ├── serializers.py
│   │       └── validators.py
│   ├── tests/
│   │   └── test_api.py
│   └── uploads/
│       └── .gitkeep
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── package-lock.json
    ├── vite.config.js
    ├── public/
    │   ├── _redirects
    │   └── favicon.svg
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── assets/
        │   └── styles.css
        ├── components/
        │   ├── Button.jsx
        │   ├── ConfirmationModal.jsx
        │   ├── DashboardCard.jsx
        │   ├── DataTable.jsx
        │   ├── FormInput.jsx
        │   ├── Icons.jsx
        │   ├── InvitationModal.jsx
        │   ├── LoadingSpinner.jsx
        │   ├── Navbar.jsx
        │   ├── NotificationCard.jsx
        │   ├── ProtectedRoute.jsx
        │   └── StatusBadge.jsx
        ├── context/
        │   └── AuthContext.jsx
        ├── layouts/
        │   └── DashboardLayout.jsx
        ├── pages/
        │   ├── AdminDashboardPage.jsx
        │   ├── AppointmentsPage.jsx
        │   ├── ChildDetailPage.jsx
        │   ├── ChildListPage.jsx
        │   ├── LoginPage.jsx
        │   ├── ManageHospitalsPage.jsx
        │   ├── ManageUsersPage.jsx
        │   ├── ManageVaccinesPage.jsx
        │   ├── NotificationsPage.jsx
        │   ├── ParentDashboardPage.jsx
        │   ├── ProfilePage.jsx
        │   ├── RegisterChildPage.jsx
        │   ├── RegisterPage.jsx
        │   ├── ReportsPage.jsx
        │   ├── StaffDashboardPage.jsx
        │   ├── VaccinationManagementPage.jsx
        │   └── VerifyInvitationPage.jsx
        ├── services/
        │   └── api.js
        └── utils/
            ├── formatters.js
            └── validators.js
```

---

## Getting Started

### Prerequisites

- Python 3.10+
- Node.js 18+ and npm
- MongoDB (local Community Server on port `27017` or MongoDB Atlas)

### 1. Clone the Repository

```bash
git clone https://github.com/Pragul-S/VaxiCare-V1.git
cd VaxiCare-V1
```

### 2. Set Up the Python Virtual Environment and Backend Dependencies

**Windows (PowerShell):**

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**macOS / Linux:**

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

### 3. Install Frontend Dependencies

Open a second terminal from the repository root:

```bash
cd frontend
npm install
```

### 4. Configure Environment Variables

Copy the example environment files in both `backend/` and `frontend/` and update the values for your local setup:

```bash
# Inside backend/
cp .env.example .env

# Inside frontend/
cp .env.example .env
```

### 5. Start MongoDB

Make sure your MongoDB server is running locally on `mongodb://localhost:27017` (or set `MONGO_URI` in `backend/.env`). On the first run, the backend automatically creates indexes and seeds the 27-dose UIP vaccine schedule, an initial hospital, and starter development accounts.

### 6. Start the Flask Backend

```bash
cd backend
python run.py
```

The backend API will run at `http://localhost:5000`.

### 7. Start the React Frontend

```bash
cd frontend
npm run dev
```

The React application will run at `http://localhost:5173`.

### Running Backend Tests (Optional)

With MongoDB running locally, you can run the integration test suite inside `backend/`:

```bash
cd backend
pytest -v
```

---

## Environment Configuration

### Backend (`backend/.env`)

Based on `backend/.env.example`:

| Variable | Description | Example Placeholder |
| :--- | :--- | :--- |
| `FLASK_APP` | Entry file for Flask | `run.py` |
| `FLASK_ENV` | Runtime environment (`development` or `production`) | `development` |
| `SECRET_KEY` | Flask session secret key | `change-this-to-a-strong-random-secret-key` |
| `JWT_SECRET_KEY` | Secret key for signing JWT tokens | `change-this-to-a-strong-jwt-secret-key` |
| `PORT` | Port where Flask listens | `5000` |
| `MONGO_URI` | MongoDB connection string | `mongodb://localhost:27017/vaxicare` |
| `MONGO_DB_NAME` | Database name | `vaxicare` |
| `CORS_ORIGINS` | Allowed frontend origins (comma-separated) | `http://localhost:5173,http://127.0.0.1:5173` |
| `MAIL_SERVER` | SMTP host for optional email reminders | `smtp.gmail.com` |
| `MAIL_PORT` | SMTP port | `587` |
| `MAIL_USE_TLS` | Enable TLS for SMTP | `true` |
| `MAIL_USERNAME` | SMTP username (optional; app still creates in-app alerts if blank) | `your-email@example.com` |
| `MAIL_PASSWORD` | SMTP app password | `your-smtp-app-password` |
| `MAIL_DEFAULT_SENDER` | Sender email address | `noreply@vaxicare.local` |
| `UPLOAD_FOLDER` | Folder for uploaded photos and certificates | `uploads` |
| `MAX_CONTENT_LENGTH_MB` | Maximum upload file size in MB | `5` |
| `ENABLE_SCHEDULER` | Enable background reminder scheduler | `true` |
| `REMINDER_CHECK_INTERVAL_MINUTES` | Interval in minutes between reminder checks | `60` |

### Frontend (`frontend/.env`)

Based on `frontend/.env.example`:

| Variable | Description | Example Placeholder |
| :--- | :--- | :--- |
| `VITE_API_URL` | Base URL of the Flask backend (automatically appends `/api` if omitted) | `http://localhost:5000` |

---

## Deployment (Render + MongoDB Atlas)

This project is structured to deploy as two separate services on **Render** connected to **MongoDB Atlas**.

### 1. Create a MongoDB Atlas Cluster

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) and create a free shared cluster (`M0`).
2. Choose a cloud provider and region close to your Render region.

### 2. Configure Database User and Network Access

1. Under **Database Access**, create a database user with a strong password and **Read and write to any database** permissions.
2. Under **Network Access**, add an IP access entry allowing Render's outbound connections (for a Render free-tier web service without static outbound IPs, allow `0.0.0.0/0` or configure your Render outbound IP addresses).

### 3. Get the MongoDB Atlas Connection String

1. Click **Connect** → **Drivers** (Python) and copy your SRV connection string.
2. Replace `<username>` and `<password>` and add `/vaxicare` before the query parameters:

```text
mongodb+srv://USERNAME:PASSWORD@CLUSTER.mongodb.net/vaxicare?retryWrites=true&w=majority
```

### 4. Deploy the Flask Backend on Render (Web Service)

1. In Render, click **New +** → **Web Service** and connect `Pragul-S/VaxiCare-V1`.
2. Configure the service settings:
   - **Root Directory:** `backend`
   - **Runtime:** `Python 3`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `gunicorn --workers 1 --threads 4 --bind 0.0.0.0:$PORT run:app`
   - **Health Check Path:** `/api/health`
3. Add these Environment Variables in the Render Backend dashboard:
   - `FLASK_ENV=production`
   - `SECRET_KEY` *(generate a strong random secret)*
   - `JWT_SECRET_KEY` *(generate a separate strong random secret)*
   - `MONGO_URI` *(your MongoDB Atlas connection string)*
   - `MONGO_DB_NAME=vaxicare`
   - `CORS_ORIGINS=https://YOUR-FRONTEND-URL.onrender.com`
   - `FRONTEND_URL=https://YOUR-FRONTEND-URL.onrender.com`
   - `ENABLE_SCHEDULER=true`
   - `REMINDER_CHECK_INTERVAL_MINUTES=60`
   - *(Optional for email alerts)* `MAIL_SERVER`, `MAIL_PORT`, `MAIL_USE_TLS`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_DEFAULT_SENDER`

> **Note on Scheduled Reminders & File Uploads:** Running Gunicorn with `--workers 1 --threads 4` ensures APScheduler runs once per instance without duplicate scheduler threads, and MongoDB's unique `reminder_key` index prevents duplicate notifications across restarts. Note that Render's free web tier sleeps after 15 minutes of inactivity (pausing background timers until woken by traffic), and local `uploads/` files are ephemeral unless you attach a Render Persistent Disk.

### 5. Deploy the React Frontend on Render (Static Site)

1. In Render, click **New +** → **Static Site** and connect `Pragul-S/VaxiCare-V1`.
2. Configure the Static Site settings:
   - **Root Directory:** `frontend`
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** `dist`
3. Add this Environment Variable:
   - `VITE_API_URL=https://YOUR-BACKEND-URL.onrender.com`
4. Under **Redirects/Rewrites**, add a client-side routing rewrite so refreshing React Router pages works cleanly:
   - **Source:** `/*`
   - **Destination:** `/index.html`
   - **Action:** `Rewrite`
5. Once the Static Site URL is created, verify `CORS_ORIGINS` and `FRONTEND_URL` on the Backend Web Service match your exact frontend `https://...onrender.com` URL.

### 6. Test the Deployed Application

1. Visit `https://YOUR-BACKEND-URL.onrender.com/api/health` and confirm it returns `{"database": "connected", "status": "ok"}`.
2. Open `https://YOUR-FRONTEND-URL.onrender.com` in your browser and verify login, role dashboards, child registration, parent invitation/OTP linking, vaccination scheduling, and CSV exports using synthetic test records.

---

## Application Screenshots

Screenshots will be added here once captured from a running local instance:

- **Login Page** – *Placeholder: Split healthcare login screen with role-based authentication*
- **Staff Dashboard** – *Placeholder: Daily immunization summary, parent linking statuses, and follow-up tables*
- **Parent Dashboard** – *Placeholder: Linked child profile cards, upcoming dose spotlight, and vaccination progress*
- **Child Registration Page** – *Placeholder: Child/parent form with live account verification check and invitation generator*
- **Vaccination Schedule** – *Placeholder: Filterable dose timeline with status badges and completion actions*

---

## Future Improvements

The following features are **not yet implemented** and are planned for future iterations:

- **SMS and WhatsApp Reminders:** Integrating a messaging gateway such as Twilio to notify parents who do not regularly check email.
- **QR-Code Digital Vaccination Certificates:** Generating downloadable immunization certificates with verifiable QR codes.
- **Multi-Language Support:** Translating parent-facing screens and reminder messages into regional languages.
- **Automated Email Verification Templates:** Adding HTML email templates and configurable clinic branding for parent invitations.

---

## Learning and Development

Working on VaxiCare helped me practice building and connecting all layers of a full-stack application:

- Designing REST APIs in Flask with clean separation between routes, controllers, services, and database indexes.
- Modeling relationships and enforcing uniqueness constraints in MongoDB with PyMongo.
- Implementing JWT authentication, role-based access control, and an invitation/OTP verification flow to keep patient records protected.
- Building a responsive React frontend with reusable components, protected routes, and live API state management.

---

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

# Campus Clinic Appointments

A full-stack campus healthcare appointment management system built with React.js, Node.js, Express.js, MongoDB, JWT Authentication, Nodemailer, and `node-cron`.

## Project Structure
- `frontend/`: React + Vite single-page application with role-based dashboards (Student, Doctor, Admin).
- `backend/`: Node.js + Express REST API, MongoDB Mongoose schemas, JWT middleware, Nodemailer templates, and `node-cron` reminder scheduler.

## Local Setup

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Update MONGO_URI, JWT_SECRET, and SMTP_USER/SMTP_PASS in .env
# Set EMAIL_ENABLED=true to send emails. For Gmail, SMTP_PASS must be a Google App Password.
# Set CLINIC_TIME_ZONE to the clinic's IANA timezone (for example, Asia/Kolkata)
node src/utils/seedAdmin.js
npm run dev
```

Today's availability hides slots that have already started, and the booking API rejects past slots. Configure `CLINIC_TIME_ZONE` for the clinic's local time; it defaults to `Asia/Kolkata`.

The fallback campus clinic location is Atria Institute of Technology, Anand Nagar, Hebbal, Bengaluru. Administrators configure each doctor's available weekdays and appointment slots; students can book only on dates when that doctor has availability.

### 2. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

### Default Seeded Admin Credentials
For a fresh database, set a private `ADMIN_SETUP_KEY` in `backend/.env`, start the backend, then open `/setup-admin` in the frontend and create the first admin. This setup page becomes unavailable after an admin exists. Regular `npm start` never creates or resets admin accounts.

Admins can select a staff title (Dr., Nurse, Miss, Ms., Mr., or Mrs.) when creating or editing a clinic staff profile. The selected title is used in the public directory and appointment communications.

## Password recovery

Students, doctors, and administrators can request a password reset using their registered email. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, and `SMTP_PASS` in `backend/.env`, then set `EMAIL_ENABLED=true`. The reset link expires after 30 minutes and can be used once. Keep email credentials private; reset tokens are never returned in API responses. The reset page provides a return link to sign in, and successful resets show a confirmation message.

Appointment booking sends a confirmation to the student and a new-request email to the assigned clinic staff member. If SMTP credentials are missing or delivery fails, the backend logs the reason and the booking page reports the email status. Restart the backend after changing email settings.

Set `CAMPUS_EMAIL_DOMAINS` to a comma-separated allowlist to restrict registration to campus email domains. Set `REQUIRE_STUDENT_APPROVAL=true` to have an administrator approve new student accounts in **Security & Activity** before sign-in. This is a domain check and manual approval workflow; campus single sign-on still requires an identity-provider integration from the institution.

The Clinic Operations page manages clinic closures, weekly opening hours, room/equipment reservations, supply stock alerts, appointment exports, and retention dates. Retention dates are advisory and records are never automatically deleted.

## Database backup and recovery

Install MongoDB Database Tools so `mongodump` and `mongorestore` are available on `PATH`. Set `MONGO_URI` in `backend/.env` before using these commands.

From `backend/`, create a timestamped backup:

```bash
npm run db:backup
```

Backups are written under `backend/backups/` and excluded from Git. To restore, pass the folder that contains the dumped database collections:

```bash
npm run db:restore -- "./backups/<backup-folder>/campus_clinic"
```

Restore replaces the target database collections. The script displays the configured destination and requires typing `RESTORE` before proceeding. Back up the current database first and verify backups before relying on them.

## Automated checks

Run backend utility and API checks:

```bash
cd backend
npm test
```

Build the frontend:

```bash
cd frontend
npm run build
```

## Docker deployment

Create a `.env` file in the project root with:

```env
JWT_SECRET=use_a_long_random_secret
ADMIN_SETUP_KEY=use_a_private_setup_key
CLIENT_URL=http://localhost:8080
APP_PORT=8080
EMAIL_ENABLED=false
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=
SMTP_PASS=
```

Start the complete stack:

```bash
docker compose up --build
```

Open `http://localhost:8080`. MongoDB data is stored in the `mongo_data` named volume.

## API hardening

- Authentication and contact submission endpoints have rate limits.
- Incoming auth and contact fields are validated and normalized.
- Security headers are enabled with Helmet.
- Admin doctor, appointment, and announcement lists support `page` and `limit` query parameters.

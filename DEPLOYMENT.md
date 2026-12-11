# Production deployment

This repository is configured for a Render Node API and a Vercel React/Vite frontend. The MongoDB database is hosted separately on MongoDB Atlas.

## 1. Put the database on Atlas

1. In MongoDB Atlas, create a project and a free or paid cluster.
2. Create a database user with a strong password. Add only the IP access needed for Render; `0.0.0.0/0` is convenient for hosted services but allows connection attempts from any address, so use it only with a dedicated strong database password.
3. In Atlas, open **Connect → Drivers** and copy the `mongodb+srv://` connection string. Replace the password placeholder and include `/campus_clinic` as the database name.
4. If current clinic records are in local MongoDB, back them up with MongoDB Database Tools (`mongodump`) and restore that dump to Atlas (`mongorestore`) before switching production traffic. Keep a private backup and never commit the connection string or dump to Git.
5. In MongoDB Compass, create a new connection with the Atlas URI and confirm the `campus_clinic` database and its collections are present.

The application does not seed users or appointments automatically. The startup sync for the medicine reference and clinic contact only inserts/configures those application reference records; it does not copy data from a local MongoDB instance.

## 2. Deploy the API on Render

1. Push this repository to GitHub, then in Render choose **New → Blueprint** and select the repository. Render reads `render.yaml` from the repository root.
2. Set `MONGO_URI` to the Atlas URI. Keep this value in Render's environment settings only.
3. After Vercel deploys the frontend, set `CLIENT_URL` to the exact Vercel site origin (for example, `https://campus-clinic.vercel.app`). Multiple origins can be comma-separated.
4. Wait for the service health check at `/api/health` to pass. Copy the Render service URL.
5. On Render Free, use Gmail API email over HTTPS: set `EMAIL_ENABLED=true`, `EMAIL_PROVIDER=gmail-api`, `GMAIL_SENDER_EMAIL`, `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, and `GMAIL_REFRESH_TOKEN`. The OAuth refresh token must include the `https://www.googleapis.com/auth/gmail.send` scope. Store credentials only in Render environment settings, never in source control. SMTP remains available for hosts that allow outbound SMTP on ports 465/587; Render Free blocks those ports.

## 3. Deploy the frontend on Vercel

1. Import the same GitHub repository in Vercel.
2. Set **Root Directory** to `frontend`. Vercel uses `npm run build` and the `dist` output; `frontend/vercel.json` keeps client-side routes working after refresh.
3. Add `VITE_API_URL` with the Render API URL followed by `/api` (for example, `https://campus-clinic-api.onrender.com/api`).
4. Deploy or redeploy, then add the final Vercel origin to Render's `CLIENT_URL` and redeploy the API if needed.

## 4. Verify production

- Open the Render health endpoint and confirm it returns `{ "success": true }`.
- Open the Vercel site, sign in, load the doctor list, and submit a test appointment using a non-production/test account.
- Confirm Render logs show a successful MongoDB connection and the database has the expected collections.
- Keep the initial MongoDB backup offline until the Atlas data and application flows have been verified.

### Secrets and student data

Never commit `.env` files, Atlas URIs, SMTP credentials, JWT secrets, database dumps, or real student/appointment data. Use TLS Atlas connections, restrict database access, and keep backups private. Treat the database as sensitive health and student data.

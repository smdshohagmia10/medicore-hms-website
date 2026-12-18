# MediCore HMS — MongoDB & Deployment Guide

## 1. Connecting MongoDB (Atlas or Local)

MediCore HMS includes full Mongoose models in `src/models/` (`User`, `Doctor`, `Patient`, `Receptionist`, `Department`, `DoctorSchedule`, `Appointment`, `Prescription`, `MedicalRecord`, `Payment`, `Notification`, `AuditLog`, `HospitalService`, `SystemSettings`).

1. Provision a MongoDB database (MongoDB Atlas M0/Dedicated cluster or local `mongod`).
2. Copy `.env.example` to `.env` or set secrets in the environment panel:
   ```env
   MONGODB_URI="mongodb+srv://<username>:<password>@<cluster>.mongodb.net/medicore_hms?retryWrites=true&w=majority"
   SESSION_SECRET="<64-char-random-hex-secret>"
   GEMINI_API_KEY="<your-gemini-api-key>"
   ```
3. Restart the server (`npm run dev` or `npm run start`).
   - On startup, `src/lib/db.ts` connects to MongoDB via Mongoose and `initializeRepository()` automatically seeds safe synthetic demo records if the `users` collection is empty.
   - When `MONGODB_URI` is omitted, MediCore HMS automatically operates in local persistent store mode (`data/medicore.json`) so all clinical workflows remain usable out of the box.

## 2. Demo Role Credentials (Synthetic Non-Real Data)

All four demo personas share the demonstration password `MediCore@2026`:

- **Admin**: `admin@medicore.demo`
- **Doctor**: `doctor@medicore.demo`
- **Patient**: `patient@medicore.demo`
- **Receptionist**: `receptionist@medicore.demo`

## 3. Production Build

```bash
npm run build
NODE_ENV=production npm run start
```

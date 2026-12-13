# MRCAS Bazaar

Handcrafted student marketplace & service booking platform for **Manikam Ramaswami College of Arts & Science (MRCAS), Madurai** — run collaboratively by Costume Designing & Fashion Technology (CDFT), Visual Communication, Computer Science, and BBA Digital Marketing.

## Architecture Overview
- **Frontend (`client/`):** React + Vite + Tailwind CSS v4 (`@tailwindcss/vite`) + React Router + Lucide React
- **Backend (`server/`):** Node.js + Express.js API gateway enforcing RBAC, Zod validation, rate limiting, and server-side business logic
- **Database & Auth (`supabase/`):** Supabase PostgreSQL with Row-Level Security (RLS), Supabase Auth, and Supabase Storage

## Phase 0 Setup

1. **Supabase Database & Storage**
   Run the SQL files in `supabase/migrations/` in numerical order (`001` through `004`) inside your Supabase SQL Editor, followed by `supabase/seed/001_categories.sql`.

2. **Backend (`server/`)**
   ```bash
   cd server
   cp .env.example .env
   npm install
   npm run dev
   ```
   Test health check: `GET http://localhost:5000/api/v1/health`

3. **Initial Super Admin Bootstrap (Secure CLI Only)**
   Public users cannot self-assign admin roles. Create the first Super Admin via the backend CLI script after configuring `server/.env`:
   ```bash
   cd server
   npm run seed:super-admin
   ```

4. **Frontend (`client/`)**
   ```bash
   cd client
   cp .env.example .env
   npm install
   npm run dev
   ```

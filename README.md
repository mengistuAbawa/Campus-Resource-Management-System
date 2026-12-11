# Campus Resource Management System

A campus-wide resource platform for managing users, roles, approvals, campuses, departments, buildings, floors, rooms, and resource operations. It includes role-based access, secure refresh sessions, account recovery, structure management, and role-specific dashboards.

## Technology

- Client: React, Vite, Tailwind CSS v4, React Router, Axios, React Hook Form, and Zod.
- Server: Node.js, Express, CommonJS, PostgreSQL, bcryptjs, and JWT.
- Session security: short-lived access tokens kept in browser memory and rotating refresh tokens in HttpOnly cookies.

## Requirements

- Node.js 20.19 or newer.
- PostgreSQL 13 or newer.
- SMTP credentials for password reset delivery in production. Development prints reset links to the server console.

## Windows CMD setup

Open two CMD windows in the project directory.

You can install both package sets from the project root with `npm run install:all`. The individual commands below are useful when setting up each service separately.

### 1. Configure PostgreSQL and the server

Create a PostgreSQL database named `campus_resource_management` (for example, with `psql -U postgres -c "CREATE DATABASE campus_resource_management;"`), then:

```cmd
cd /d D:\Campus-Resource-Management-System\server
npm install
```

Create `server\.env` from `server\.env.example` if it does not already exist. Set `DATABASE_URL`, `CLIENT_URL`, and two different random secrets for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`. Generate a secret with:

```cmd
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Run that command separately for each secret. Do not commit `.env` files.

Apply the schema and initial role/permission data:

```cmd
npm run db:migrate
npm run db:seed
```

Create the first administrator through the one-time setup script. Set the values in the same CMD window, run the command, then clear the password variable:

```cmd
set "SUPER_ADMIN_NAME=Campus Administrator"
set "SUPER_ADMIN_EMAIL=admin@your-campus.edu"
set "SUPER_ADMIN_PASSWORD=Use-A-Unique-Strong-Password1!"
npm run db:create-super-admin
set SUPER_ADMIN_PASSWORD=
```

Use your own unique password; the example is not a production credential. The script hashes it with bcryptjs and never prints it.

Start the API:

```cmd
npm run dev
```

The API health check is `http://localhost:5000/health`.

### 2. Configure and start the client

In the second CMD window:

```cmd
cd /d D:\Campus-Resource-Management-System\client
npm install
```

Create `client\.env` from `client\.env.example` if it does not already exist. Set `VITE_API_BASE_URL` to the API's `/api/v1` URL, then run:

```cmd
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`).

## Account flow

1. A visitor registers. Registration always assigns the non-privileged Student role and creates a `PENDING` account.
2. A Super Admin or Campus Admin reviews the request in **Account approvals** and approves or rejects it. A user cannot decide their own request.
3. Only an `APPROVED` account can sign in. The user's role determines the dashboard route.
4. The access token stays in application memory. A rotating refresh token is stored in an HttpOnly cookie; it is not written to localStorage.
5. Password reset links are single-use and expire. In development, the reset URL is printed to the server console. Production requires SMTP configuration.

## Tests and checks

```cmd
cd /d D:\Campus-Resource-Management-System\client
npm test
npm run lint
npm run build
```

```cmd
cd /d D:\Campus-Resource-Management-System\server
npm test
```

The backend integration suite is skipped unless `CRMS_TEST_DATABASE_URL` points to a dedicated disposable test database. In CMD, set it before `npm test`:

```cmd
set "CRMS_TEST_DATABASE_URL=postgresql://postgres:your_password@localhost:5432/crms_test"
npm test
set CRMS_TEST_DATABASE_URL=
```

The suite applies migrations and creates uniquely named test accounts. Do not point it at production or a database containing important data.

## Environment and production

See [server/.env.example](./server/.env.example) and [client/.env.example](./client/.env.example). For a real email provider, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `EMAIL_FROM` using the provider's SMTP settings. Production must use HTTPS, strong unique secrets, a specific trusted `CLIENT_URL`, and authenticated SMTP configuration. Set `COOKIE_SAME_SITE=none` only when the production client and API are cross-site and both are served over HTTPS. Configure the reverse proxy and database TLS as appropriate for the deployment.

## Deploy with Render and Vercel

The repository includes a Render Blueprint in [render.yaml](./render.yaml) for the API and a Vercel SPA fallback in [client/vercel.json](./client/vercel.json). The Blueprint uses Render's paid `0.5c-512mb` web-service plan because automatic pre-deploy migrations require a paid service. It expects a separately provisioned PostgreSQL database; check Render pricing before deploying.

Deployment order: deploy the Vercel client once to obtain its HTTPS origin, deploy the Render API using that origin, then set the API URL in Vercel and redeploy the client.

### Render API

1. Push the repository to GitHub and create a Render Blueprint from it using `render.yaml`.
2. Create a PostgreSQL database on Render (or use another hosted PostgreSQL service) and provide its connection string as `DATABASE_URL` when prompted. Keep the database and API in the same Render region when possible.
3. Set `CLIENT_URL` to the exact production Vercel origin, for example `https://your-crms.vercel.app` (no path). The Blueprint generates distinct JWT secrets and requires SMTP credentials.
4. Deploy the API. The Blueprint applies migrations and role/permission seeds before each deployment. Confirm the health check at `https://your-api.onrender.com/health`.
5. After migrations and seeds, create the initial administrator once from the Render Shell at the repository root. Set `SUPER_ADMIN_NAME`, `SUPER_ADMIN_EMAIL`, and a unique strong `SUPER_ADMIN_PASSWORD` in the shell environment, then run `npm --prefix server run db:create-super-admin`. Do not put the password in source control or the Blueprint.

The Vercel and Render default domains are cross-site. The Blueprint sets `COOKIE_SAME_SITE=none` so the secure refresh cookie can be sent between them. Some browsers restrict third-party cookies; for the most reliable sessions, use custom frontend and API domains under the same registrable domain (for example, `app.example.edu` and `api.example.edu`), and update Render's `CLIENT_URL` to the frontend origin.

### Vercel client

1. Import the same GitHub repository into Vercel and set the project **Root Directory** to `client`.
2. Use the Vite defaults: build command `npm run build`, output directory `dist`.
3. Deploy the frontend once to obtain its Vercel origin. Then configure Render's `CLIENT_URL` with that exact HTTPS origin and deploy the API.
4. Set the Vercel environment variable `VITE_API_BASE_URL` to the Render API URL ending in `/api/v1`, for example `https://your-api.onrender.com/api/v1`, then redeploy the frontend.
5. If you use a custom Vercel domain, update Render's `CLIENT_URL` to that exact HTTPS origin and redeploy the API.

See [docs/architecture.md](./docs/architecture.md), [docs/api-documentation.md](./docs/api-documentation.md), [docs/database-design.md](./docs/database-design.md), and [docs/user-manual.md](./docs/user-manual.md) for implementation and operator details.

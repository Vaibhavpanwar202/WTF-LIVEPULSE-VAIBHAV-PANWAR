# WTF LIVEPULSE

### Real-Time Gym Intelligence, Management & Analytics Platform

**Developed by:** Vaibhav Panwar

WTF LIVEPULSE is a real-time gym intelligence and management platform designed to help gym administrators monitor occupancy, manage membership activity, track revenue, analyze performance, and identify unusual gym activity.

The application combines React, Node.js, Express, PostgreSQL, WebSockets, and Docker Compose to provide a centralized dashboard with real-time updates and analytics.

---

## 1. Key Features

### 1.1 Real-Time Gym Monitoring

- Monitor gym occupancy and capacity.
- View active check-ins and current gym status.
- Monitor multiple gym locations from a centralized dashboard.
- Receive live updates through WebSocket communication.

### 1.2 Gym Network Management

- View the gym network.
- Search and select individual gym locations.
- View gym-specific occupancy and performance information.
- Monitor gym capacity and operational status.

### 1.3 Member Activity Simulation

- Start and pause the activity simulator.
- Reset simulator activity.
- Control simulation speed using supported speed options: 1x, 5x, and 10x.
- Generate demonstration check-in activity.

### 1.4 Payment Simulation

- Simulate demonstration payment transactions.
- Generate demo revenue.
- View payment and revenue updates.
- Use idempotency and database locking to help prevent duplicate demo revenue generation.

**Important:** Payment simulator transactions are demonstration data and are not actual financial transactions.

### 1.5 Anomaly Detection

The application identifies unusual gym activity, including:

- High occupancy and capacity breaches.
- Revenue drops.
- Zero-check-in activity.
- Other configured operational anomalies.

Administrators can review and dismiss anomalies. Dismissed and resolved anomalies are excluded from the active anomaly list.

### 1.6 Analytics Dashboard

The analytics module provides:

- Revenue analytics.
- Revenue by membership plan.
- Member mix analysis.
- Check-in activity heatmap.
- Churn-risk member information.
- Date-range selection for 7-day, 30-day, and 90-day reports.

### 1.7 Real-Time Communication

- WebSocket-based updates.
- Live dashboard connection status.
- Backend API communication.
- Database-backed application data.

---

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 |
| Build Tool | Vite |
| Styling | CSS |
| Charts | Recharts |
| Icons | Lucide React |
| HTTP Client | Axios |
| Backend | Node.js |
| API Framework | Express.js |
| Database | PostgreSQL 15 |
| Real-Time Communication | WebSocket |
| Testing | Jest, Supertest, Playwright |
| Containerization | Docker |
| Orchestration | Docker Compose |

---

## 3. System Architecture

The application follows a frontend-backend-database architecture.

```text
                 Administrator
                       |
                       v
              React Frontend
                 Port 3000
                       |
                       v
              Express Backend
                 Port 3001
                  /       \
                 /         \
                v           v
          PostgreSQL     WebSocket
           Database       Updates
                |
                v
        Gym and Business Data
```

### Frontend

The React application provides the dashboard, navigation, analytics, gym network, anomaly management, and simulator controls.

### Backend

The Express application provides REST API endpoints, business logic, database communication, simulator operations, and WebSocket communication.

### Database

PostgreSQL stores gym information, members, check-ins, payments, and other application data.

### Docker

Docker Compose runs the database, backend, and frontend services.

---

## 4. Project Structure

```text
wtf-livepulse/
|
|-- backend/
|   |-- src/
|   |   |-- app.js
|   |   |-- db/
|   |   |   |-- migrations/
|   |   |   |   |-- 001_initial.sql
|   |   |   |   |-- 002_indexes.sql
|   |   |   |   |-- 003_seed.sql
|   |   |   |   |-- 004_materialized_view.sql
|   |   |
|   |   |-- routes/
|   |   |   |-- api.js
|   |   |
|   |   |-- services/
|   |       |-- statsService.js
|   |       |-- simulatorService.js
|   |
|   |-- tests/
|   |   |-- unit/
|   |   |-- integration/
|   |
|   |-- package.json
|   |-- Dockerfile
|
|-- frontend/
|   |-- src/
|   |   |-- App.jsx
|   |   |-- main.jsx
|   |   |-- index.css
|   |
|   |-- tests/
|   |   |-- dashboard.spec.js
|   |
|   |-- package.json
|   |-- playwright.config.js
|   |-- Dockerfile
|
|-- benchmarks/
|   |-- queries.sql
|   |-- VALIDATION.sql
|   |-- repair_existing_data.sql
|   |-- screenshots/
|
|-- docker-compose.yml
|-- README.md
```

---

## 5. Prerequisites

Install the following software before running the application:

- Docker Desktop
- Node.js and npm
- Git

Verify installations:

```powershell
docker --version
docker compose version
node --version
npm --version
git --version
```

---

## 6. Quick Start — Docker Compose

### Step 1: Clone the repository

```powershell
git clone https://github.com/Vaibhavpanwar202/WTF-LIVEPULSE-VAIBHAV-PANWAR.git
```

### Step 2: Navigate to the project

```powershell
cd WTF-LIVEPULSE-VAIBHAV-PANWAR
```

### Step 3: Build and start the application

```powershell
docker compose up -d --build
```

Docker Compose starts the following services:

| Service | Container | Port |
|---|---|---|
| PostgreSQL | wtf-livepulse-db | 5432 |
| Backend | wtf-livepulse-backend | 3001 |
| Frontend | wtf-livepulse-frontend | 3000 |

The backend waits for PostgreSQL to become available before starting the API server.

### Step 4: Check running containers

```powershell
docker compose ps
```

### Step 5: Check backend logs

```powershell
docker compose logs backend
```

### Step 6: Open the application

Frontend:

http://localhost:3000

Backend health endpoint:

http://localhost:3001/api/health

---

## 7. Local Development Setup

### Backend

Open a terminal:

```powershell
cd backend
npm install
```

Configure the database connection for local development:

```powershell
$env:DATABASE_URL = "postgres://wtf:wtf_dev_password@localhost:5432/wtf_livepulse"
```

Start the backend:

```powershell
npm start
```

### Frontend

Open another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Vite starts the frontend development server.

---

## 8. Database Design and Migrations

The application uses PostgreSQL 15.

Database name:

`wtf_livepulse`

Database user:

`wtf`

The database initialization scripts are located in:

`backend/src/db/migrations/`

| Migration | Purpose |
|---|---|
| 001_initial.sql | Initial database schema |
| 002_indexes.sql | Database indexes |
| 003_seed.sql | Initial demonstration data |
| 004_materialized_view.sql | Materialized view for reporting |

The database contains information related to:

- Gyms
- Members
- Check-ins
- Payments
- Reporting and analytics

### Database Connection

Docker Compose configures the backend to connect to PostgreSQL using the internal Docker service hostname.

```text
postgres://wtf:wtf_dev_password@db:5432/wtf_livepulse
```

**Security note:** The credentials shown here are development credentials. Replace them with secure environment-specific credentials before deploying publicly.

---

## 9. Data Validation

The project includes a database validation script:

`benchmarks/VALIDATION.sql`

It contains ten validation queries covering:

| Validation | Description |
|---|---|
| V1 | Total gym count |
| V2 | Total member count |
| V3 | Active member count |
| V4 | Total check-in count |
| V5 | Open check-in count |
| V6 | Total payment count |
| V7 | Churn-risk member count |
| V8 | Bandra open check-ins |
| V9 | Velachery open check-ins |
| V10 | Bandra revenue over the last 30 days |

### Execute validation

Using PowerShell:

```powershell
docker exec -i wtf-livepulse-db psql -U wtf -d wtf_livepulse < .\benchmarks\VALIDATION.sql
```

The validation results depend on the current database state and simulator activity.

---

## 10. API Documentation

The backend exposes REST API endpoints under the `/api` prefix.

### Health

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Check API and database health |

### Gym Operations

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/gyms/:id/live` | Retrieve live gym information |
| GET | `/api/gyms/:id/analytics` | Retrieve gym analytics |

### Anomaly Operations

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/anomalies` | Retrieve active anomalies |

The anomaly endpoint supports an optional `gym_id` filter.

### Analytics Date Ranges

The analytics endpoint supports:

- `7d`
- `30d`
- `90d`

Example:

```text
GET /api/gyms/{gym_id}/analytics?dateRange=30d
```

Unsupported date ranges are rejected with HTTP 400.

### API Validation

Gym ID validation distinguishes between:

- Invalid UUID: HTTP 400.
- Valid UUID that does not identify an existing gym: HTTP 404.

### Payment Simulator

The backend includes a demonstration payment batch endpoint:

```text
POST /api/simulator/payment/demo-batch
```

This endpoint is intended for demonstration payment simulation, not actual payment processing.

---

## 11. Real-Time Communication

The application uses WebSocket communication to support real-time dashboard updates.

The frontend establishes a WebSocket connection with the backend.

The dashboard displays the connection status so administrators can identify whether the live connection is active.

Simulator and backend activity can trigger dashboard data updates.

---

## 12. Anomaly Detection

The anomaly detection functionality monitors configured operational conditions.

Examples include:

- Occupancy above the configured capacity threshold.
- Significant revenue decline.
- Zero-check-in activity.
- Other configured abnormal activity.

The application distinguishes between active, dismissed, and resolved anomalies.

Only active, non-dismissed anomalies are displayed in the active anomaly list.

---

## 13. Analytics

The analytics dashboard provides reporting for individual gym locations.

### Revenue Analytics

Displays revenue information for the selected reporting period.

### Revenue by Plan

Breaks down revenue according to membership plan.

### Member Mix

Displays the distribution of member categories.

### Check-in Heatmap

Shows check-in activity across days and hours.

### Churn Risk

Identifies active members whose latest check-in activity is older than the configured threshold.

### Reporting Periods

Administrators can switch between 7-day, 30-day, and 90-day analytics.

---

## 14. Simulator Operations

The project includes demonstration simulators for gym activity and payment activity.

### Activity Simulator

Administrators can start, pause, and reset the activity simulator.

Supported speed settings:

- 1x
- 5x
- 10x

### Payment Simulator

The payment simulator generates demonstration transactions and revenue updates.

The payment simulator includes database-backed protection against duplicate demo revenue generation.

Simulator data is demonstration data and should not be treated as actual business transactions.

---

## 15. Benchmarking

Benchmark SQL queries are available in:

`benchmarks/queries.sql`

The project also includes:

`benchmarks/VALIDATION.sql`

These files support database query evaluation and data validation.

### Query Performance

Use PostgreSQL execution plans to evaluate query performance:

```sql
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT * FROM gyms;
```

Run the benchmark queries against the seeded database and record the actual execution output.

The folder `benchmarks/screenshots/` is intended for genuine screenshots of `EXPLAIN (ANALYZE, BUFFERS)` results.

Do not use fabricated execution times or performance screenshots.

### Existing Data Repair

The project includes `benchmarks/repair_existing_data.sql`.

This is a data-modifying maintenance script intended to repair existing demonstration data.

**Important:** Back up the database before executing any data-modifying maintenance script. Do not run it as part of ordinary application startup.

---

## 16. Testing

The project includes backend unit tests, backend integration tests, and frontend end-to-end tests.

### Backend Tests

Navigate to the backend directory:

```powershell
cd backend
npm install
```

Run all backend tests:

```powershell
npm test
```

Run unit tests only:

```powershell
npm run test:unit
```

Run integration tests only:

```powershell
npm run test:integration
```

For local integration tests, configure the database connection:

```powershell
$env:DATABASE_URL = "postgres://wtf:wtf_dev_password@localhost:5432/wtf_livepulse"
```

The integration tests use the running PostgreSQL database.

### Frontend Build

Navigate to the frontend directory:

```powershell
cd frontend
npm install
npm run build
```

### Frontend End-to-End Tests

Install Playwright Chromium if it is not already installed:

```powershell
npx playwright install chromium
```

Run the tests:

```powershell
npm run test:e2e
```

The Playwright tests cover:

- Dashboard loading.
- Gym Network navigation and search.
- Analytics navigation and reporting ranges.
- Anomaly Center navigation.

### Verified Test Results

During project verification, the following automated test results were recorded:

| Test Category | Test Suites | Tests | Result |
|---|---:|---:|---|
| Backend unit and integration | 4 | 18 | Passed |
| Frontend Playwright E2E | 1 | 4 | Passed |

These are recorded verification results. Rerun the commands after making changes to confirm the current project state.

---

## 17. Error Handling and Reliability

The backend includes:

- Database connection retry logic during startup.
- Database health checking.
- UUID validation for gym endpoints.
- HTTP 400 responses for invalid identifiers.
- HTTP 404 responses for valid but nonexistent gym identifiers.
- Analytics date-range validation.
- Filtering of dismissed and resolved anomalies.

Docker Compose uses a PostgreSQL health check and starts the backend after the database becomes healthy.

---

## 18. Security Considerations

This project is configured for local development and demonstration purposes.

Before public or production deployment:

- Replace development database credentials.
- Store secrets in environment variables.
- Restrict database network access.
- Configure appropriate API authentication and authorization.
- Use HTTPS.
- Review CORS settings.
- Configure secure logging and monitoring.
- Protect administrative simulator operations.
- Review database backup and recovery procedures.

Payment simulator transactions are demonstration data, not actual financial transactions.

---

## 19. Stopping the Application

To stop the application containers without deleting the persistent database volume:

```powershell
docker compose stop
```

To start the existing containers again:

```powershell
docker compose start
```

To view container logs:

```powershell
docker compose logs -f
```

**Important:** Avoid using `docker compose down -v` when you need to preserve the PostgreSQL database volume.

---

## 20. Future Enhancements

Potential improvements include:

- Role-based authentication and authorization.
- Advanced member retention analytics.
- More configurable anomaly detection.
- Enhanced reporting and export functionality.
- Production-grade monitoring and observability.
- Cloud deployment and automated CI/CD.
- Further automated integration and performance testing.

---

## 21. Author

**Vaibhav Panwar**

WTF LIVEPULSE — Real-Time Gym Intelligence, Management and Analytics Platform.

**GitHub Repository:**

https://github.com/Vaibhavpanwar202/WTF-LIVEPULSE-VAIBHAV-PANWAR

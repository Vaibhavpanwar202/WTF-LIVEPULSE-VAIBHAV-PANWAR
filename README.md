# WTF LIVEPULSE
### Real-Time Gym Intelligence, Management & Analytics Platform

**Developed by:** Vaibhav Panwar

WTF LIVEPULSE is a real-time gym intelligence and management platform designed to help gym administrators monitor gym occupancy, manage membership activity, track revenue, analyze performance, and detect unusual member behavior.

The platform combines React, Node.js, Express, PostgreSQL, WebSockets, and Docker Compose to provide a centralized dashboard with real-time updates and analytics.

---

## 1. Key Features

### 1. Real-Time Gym Monitoring
- Monitor multiple gyms from one dashboard.
- Track current gym occupancy.
- View gym capacity and operational status.
- Receive live check-in and check-out updates.
- Monitor gym activity through WebSockets.

### 2. Member Check-In / Check-Out Simulator
- Simulate member check-ins and check-outs.
- Generate activity using existing gym members.
- Update member's last check-in information.
- Broadcast real-time events to the dashboard.
- Support configurable simulation speeds.

### 3. Payment Simulator & Revenue Tracking
- Generate controlled membership payment transactions.
- Select a gym and simulate a payment for an active member.
- Support monthly, quarterly, and annual membership plans.
- Store payment transactions in PostgreSQL.
- Calculate today's revenue using the Asia/Kolkata timezone.
- Update the dashboard after successful payments.
- Broadcast payment events using WebSockets.

**Membership plan prices used by the simulator:**

| Plan | Price |
|---|---:|
| Monthly | ₹1,499 |
| Quarterly | ₹3,999 |
| Annual | ₹11,999 |

*These are simulated transactions for demonstration purposes, not actual payment gateway transactions.*

### 4. Anomaly Detection & Alerts
- Detect unusual gym activity.
- Identify potentially suspicious member patterns.
- Display anomaly severity.
- View unresolved anomalies.
- Dismiss eligible anomalies.
- Receive anomaly-related updates.

### 5. Analytics & Reporting
- Gym-wise performance analytics.
- Revenue comparison across gyms.
- Revenue breakdown by membership plan.
- Member distribution and membership mix.
- Historical activity and occupancy analytics.
- Churn-risk identification.
- Query optimization using PostgreSQL indexes and materialized views.

---

## 2. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 18 |
| Build Tool | Vite |
| UI Icons | Lucide React |
| Charts | Recharts |
| Backend | Node.js 20 |
| API Framework | Express.js |
| Real-Time Communication | WebSocket (ws) |
| Database | PostgreSQL 15 |
| Database Optimization | Indexes, Materialized Views |
| Containerization | Docker |
| Orchestration | Docker Compose |
| Web Server | Nginx |
| Version Control | Git & GitHub |

---

## 3. System Architecture

```text
                  ADMIN USERS
                      |
                      v
              REACT DASHBOARD
                      |
                      v
                  NGINX
                      |
             +--------+--------+
             |                 |
             v                 v
         REST APIs         WEBSOCKET
             |                 |
             +--------+--------+
                      |
                      v
              NODE.JS / EXPRESS
                      |
          +-----------+-----------+
          |           |           |
          v           v           v
       GYM DATA   SIMULATORS   ANALYTICS
          |           |           |
          +-----------+-----------+
                      |
                      v
                POSTGRESQL 15
                      |
                      v
              REAL-TIME DASHBOARD
```

### Architecture Decisions

- PostgreSQL acts as the primary source of truth.
- Express provides REST API endpoints.
- WebSockets broadcast real-time simulator and payment events.
- Background timers handle simulation and anomaly detection.
- Materialized views support analytical queries.
- Docker Compose runs the database, backend, and frontend services.

---

## 4. Quick Start (Windows, Linux & macOS)

### Prerequisites

- Docker Desktop
- Docker Compose
- Git
- PowerShell or terminal

### Step 1: Clone the repository

```bash
git clone https://github.com/Vaibhavpanwar202/WTF-LIVEPULSE-VAIBHAV-PANWAR.git
cd WTF-LIVEPULSE-VAIBHAV-PANWAR
```

### Step 2: Build and start the application

```bash
docker compose up --build
```

To run in the background:

```bash
docker compose up --build -d
```

### Step 3: Access the application

| Service | URL |
|---|---|
| Frontend Dashboard | http://localhost:3000 |
| Backend API | http://localhost:3001 |
| API Health Check | http://localhost:3001/api/health |
| Gym API | http://localhost:3001/api/gyms |

### Step 4: Verify running containers

```bash
docker compose ps
```

### Step 5: View logs

```bash
docker compose logs -f
```

### Step 6: Stop the application

```bash
docker compose down
```

**Important:** Running `docker compose down -v` deletes the local PostgreSQL database volume. Do not use it unless you intentionally want to reset the database.

---

## 5. API Documentation

The backend exposes REST APIs through Express.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Check backend and database health |
| GET | `/api/gyms` | Get gym information and occupancy |
| GET | `/api/gyms/:id/live` | Get live gym information |
| GET | `/api/gyms/:id/analytics` | Get gym analytics |
| GET | `/api/anomalies` | Get unresolved anomalies |
| PATCH | `/api/anomalies/:id/dismiss` | Dismiss an eligible anomaly |
| GET | `/api/analytics/cross-gym` | Compare gym revenue |
| POST | `/api/simulator/start` | Start activity simulator |
| POST | `/api/simulator/stop` | Stop activity simulator |
| POST | `/api/simulator/reset` | Reset simulator |
| POST | `/api/simulator/payment` | Generate simulated payment |

### Payment API Example

**Request:**

```http
POST /api/simulator/payment
Content-Type: application/json
```

**Request body:**

```json
{
  "gym_id": "YOUR_GYM_UUID"
}
```

**Successful response structure:**

```json
{
  "status": "success",
  "data": {
    "id": "PAYMENT_UUID",
    "member_id": "MEMBER_UUID",
    "gym_id": "GYM_UUID",
    "amount": "1499.00",
    "plan_type": "monthly",
    "payment_type": "new"
  }
}
```

The actual payment amount depends on the selected active member's membership plan.

---

## 6. Database & Dataset

PostgreSQL is used to store gym, member, check-in, payment, and anomaly information.

### Dataset Targets

| Metric | Target |
|---|---:|
| Gyms | 10 |
| Members | 5,000 |
| Historical Period | 90 days |
| Database | PostgreSQL 15 |

### Main Database Tables

- `gyms` – Gym information and capacity.
- `members` – Member profiles and membership details.
- `checkins` – Check-in and check-out records.
- `payments` – Membership payment transactions.
- `anomalies` – Detected unusual activity.
- `simulator_state` – Simulator configuration and status.

### Database Verification

Check total gyms:

```sql
SELECT COUNT(*) FROM gyms;
```

Check total members:

```sql
SELECT COUNT(*) FROM members;
```

Check members by status:

```sql
SELECT status, COUNT(*)
FROM members
GROUP BY status;
```

Check recent payments:

```sql
SELECT *
FROM payments
ORDER BY paid_at DESC
LIMIT 10;
```

Check today's revenue using Indian timezone:

```sql
SELECT COALESCE(SUM(amount), 0) AS today_revenue
FROM payments
WHERE paid_at >= (
    (NOW() AT TIME ZONE 'Asia/Kolkata')::date::timestamp
    AT TIME ZONE 'Asia/Kolkata'
)
AND paid_at < (
    ((NOW() AT TIME ZONE 'Asia/Kolkata')::date + 1)::timestamp
    AT TIME ZONE 'Asia/Kolkata'
);
```

---

## 7. Real-Time Communication

The application uses WebSockets for live communication between the backend and frontend.

Supported event types include:

- `CONNECTION_ESTABLISHED`
- `CHECKIN_EVENT`
- `CHECKOUT_EVENT`
- `PAYMENT_EVENT`

When a payment is successfully saved, the backend broadcasts a `PAYMENT_EVENT`. The frontend receives the event and refreshes the relevant dashboard information.

---

## 8. Performance & Query Benchmarks

The project includes benchmark query templates in:

```text
benchmarks/
    queries.sql
    screenshots/
```

Run query
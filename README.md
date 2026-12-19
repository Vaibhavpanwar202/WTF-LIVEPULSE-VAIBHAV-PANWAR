<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
# WTF LIVEPULSE

Real-time gym intelligence dashboard built with PostgreSQL 15, Node.js 20/Express/WebSocket, React 18/Vite, and Docker Compose.

## Quick Start (Windows 11 + Docker Desktop)

1. Install and start Docker Desktop.
2. Extract this project ZIP.
3. Open PowerShell in the extracted `wtf-livepulse` folder.
4. Run:

   ```powershell
   docker compose up --build
   ```

5. Open http://localhost:3000 and check http://localhost:3001/api/health.

The PostgreSQL container runs numbered SQL files in `backend/src/db/migrations` on its first initialization. No host-side npm installation is required.

To reset the development database and rerun all migrations/seeds (THIS DELETES THE LOCAL DATABASE VOLUME):

```powershell
docker compose down -v
docker compose up --build
```

## Architecture Decisions

- Exactly three Compose services: `db`, `backend`, and `frontend`.
- PostgreSQL is the source of truth. SQL migrations create tables, indexes, seed data and a seven-day materialized view.
- Express exposes REST endpoints. A `ws` server broadcasts simulator and anomaly events.
- Simulator and anomaly detector run as background timers inside the backend container.
- Nginx serves the React build and proxies `/api` and `/ws` to the backend.
- Check-in history uses a BRIN time index and a partial occupancy index; payments use gym/date and date indexes.

## AI Tools Used

ChatGPT was used to help interpret the supplied technical assignment and data specification, design the implementation, generate initial code, and prepare setup and validation instructions. The code should be reviewed, tested, and understood by the candidate before submission.

## Query Benchmarks

Run the six query templates in `benchmarks/queries.sql` using `EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)`. Save screenshots of the actual output in `benchmarks/screenshots/`. Do not report target timings as measured results. The assignment targets are aspirational and depend on the machine and query planner.

## Known Limitations

- This is a complete runnable foundation, not a production-hardened SaaS: authentication, authorization, tenant isolation, rate limiting, and observability need production implementation.
- The supplied seed validation requirements conflict: Bandra alone requires 270–300 open sessions while the global V5 limit is 100–350; other per-gym open-session ranges cannot all be added without exceeding V5. The seed prioritizes V5 and the mandatory Bandra/Velachery anomaly scenarios.
- Anomaly detection starts at backend startup and checks every configured interval. Revenue comparison uses the same weekday in the prior week.
- Materialized-view refresh runs in the backend every 15 minutes.
- Simulator behavior is synthetic and intended for demonstration.

## Project Structure

See the `backend/`, `frontend/`, and `benchmarks/` directories. Use `docker compose up --build` for a cold start.
=======
# WTF-LIVEPULSE-VAIBHAV-PANWAR
# WTF LIVEPULSE
### Real-Time Gym Management, Analytics & Anomaly Detection Platform

**Developed by:** Vaibhav Panwar

WTF LIVEPULSE is a real-time gym management and analytics platform designed to help gym administrators monitor memberships, track check-ins, analyze gym performance, and identify unusual member activity.

The platform uses a modern web architecture with React, Node.js, PostgreSQL, WebSockets, and Docker.

---

## 1. Quick Start

### Prerequisites

- Docker Desktop
- Docker Compose
- Git (optional)
- Windows 10/11, Linux, or macOS

### Step 1: Clone the repository

```bash
git clone https:/Vaibhavpanwar202/github.com//WTF-LIVEPULSE.git
cd WTF-LIVEPULSE
```

### Step 2: Start the application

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
| PostgreSQL | localhost:5432 |

### Step 4: Verify containers

```bash
docker compose ps
```

### Step 5: View application logs

```bash
docker compose logs -f
```

### Step 6: Stop the application

```bash
docker compose down
```

---

## 2. Architecture

### Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 |
| Build Tool | Vite |
| Backend | Node.js 20 |
| API Framework | Express.js 4 |
| Real-Time Communication | WebSocket (ws) |
| Database | PostgreSQL 15 |
| Database Optimization | Indexes and Materialized Views |
| Containerization | Docker |
| Container Orchestration | Docker Compose |
| Web Server | Nginx |

### Architecture Flow

```text
                 USERS
                   |
                   v
          REACT FRONTEND
             (Vite)
                   |
                   v
           NGINX SERVER
                   |
                   v
          NODE.JS BACKEND
             (Express)
             /       \
            /         \
           v           v
      REST APIs    WEBSOCKET
           |           |
           v           v
        POSTGRESQL DATABASE
              |
              v
       ANALYTICS & REPORTS
              |
              v
       ANOMALY DETECTION
```

### Main Components

**Frontend**
- Gym analytics dashboard
- Member information
- Gym performance visualization
- Real-time updates

**Backend**
- REST API endpoints
- Business logic
- Database operations
- WebSocket communication
- Anomaly detection

**Database**
- Gym records
- Member records
- Membership information
- Historical check-in data
- Analytics data

**Docker**
- Separate containers for frontend, backend, and database
- Consistent development environment
- Simplified deployment

---

## 3. Architecture Decisions

The following decisions describe the intended technical approach of the project.

### 1. React for Frontend

React provides a component-based architecture that makes the dashboard easier to maintain and extend.

### 2. Node.js and Express for Backend

Node.js supports asynchronous operations and Express provides a lightweight framework for developing REST APIs.

### 3. PostgreSQL for Database

PostgreSQL provides relational data management, transactions, indexing, and efficient querying for gym and membership records.

### 4. WebSockets for Real-Time Communication

WebSockets support persistent, two-way communication between the frontend and backend, enabling live dashboard updates.

### 5. Docker Compose for Containerization

Docker Compose runs the frontend, backend, and database services together, simplifying local setup and deployment.

### 6. Materialized Views and Indexing

Materialized views can reduce repeated aggregation work, while database indexes improve frequently used queries.

### 7. Anomaly Detection

The platform includes logic to identify unusual member activity and flag potentially high-risk patterns for further review.

---

## 4. AI Tools Used

AI-assisted development tools can support implementation, debugging, documentation, and learning.

| Tool | Intended Use |
|---|---|
| ChatGPT | Architecture planning, code assistance, debugging, and documentation |
| GitHub Copilot (if used) | Code completion and development assistance |
| AI-assisted code review (if used) | Reviewing code and identifying possible issues |

**AI Usage Note:** AI tools were used as development assistants where applicable. Generated code and recommendations should be reviewed, tested, and validated before production use.

---

## 5. Queries & Benchmarks

### Database Verification Queries

**Total Gyms**

```sql
SELECT COUNT(*) FROM gyms;
```

**Total Members**

```sql
SELECT COUNT(*) FROM members;
```

**Members by Gym**

```sql
SELECT gym_id, COUNT(*)
FROM members
GROUP BY gym_id
ORDER BY gym_id;
```

**Members by Status**

```sql
SELECT status, COUNT(*)
FROM members
GROUP BY status;
```

**Historical Check-ins**

```sql
SELECT COUNT(*) FROM checkins;
```

**Recent Check-ins**

```sql
SELECT COUNT(*)
FROM checkins
WHERE checkin_at >= NOW() - INTERVAL '7 days';
```

### Dataset Targets

| Metric | Target |
|---|---:|
| Gyms | 10 |
| Members | 5,000 |
| Historical Period | 90 days |
| Historical Check-ins | Approximately 270,000 |
| Backend | Node.js + Express |
| Database | PostgreSQL |

### Benchmarking Methodology

Performance should be measured using:

- API response time
- Database query execution time
- Dashboard loading time
- WebSocket update latency
- Database indexing effectiveness
- Concurrent request handling

Use PostgreSQL's `EXPLAIN ANALYZE` to inspect query execution:

```sql
EXPLAIN ANALYZE
SELECT *
FROM members
LIMIT 100;
```

**Benchmark Results:** Actual measured performance numbers should be added after running repeatable tests on the target machine. No unmeasured performance claims are made here.

---

## 6. Known Limitations

1. Performance depends on the machine's CPU, memory, disk, and Docker configuration.
2. Local Docker Compose deployment is intended for development and demonstration, not automatically production-ready deployment.
3. WebSocket reliability depends on network connectivity and backend availability.
4. Anomaly detection results should be treated as indicators for investigation, not definitive evidence of suspicious behavior.
5. The generated dataset is intended for development and testing, not real customer operations.
6. Production deployment would require stronger authentication, authorization, monitoring, backups, secrets management, and security hardening.
7. Performance benchmarks need to be measured under controlled conditions before making scalability claims.

---

## 7. Project Structure

```text
WTF-LIVEPULSE/
│
├── backend/
│   ├── src/
│   ├── package.json
│   └── Dockerfile
│
├── frontend/
│   ├── src/
│   ├── package.json
│   └── Dockerfile
│
├── database/
│   └── migrations and seed scripts
│
├── docker-compose.yml
├── .gitignore
└── README.md
```

*Note: The exact directory structure may differ depending on the source files in the repository.*

---

## 8. Useful Docker Commands

```bash
# Build and start all services
docker compose up --build

# Start in background
docker compose up -d

# Check running containers
docker compose ps

# View logs
docker compose logs -f

# Restart services
docker compose restart

# Stop containers
docker compose down

# Rebuild images
docker compose build --no-cache
```

---

## 9. Future Improvements

- Role-based authentication and authorization
- Advanced analytics and reporting
- Automated anomaly alert notifications
- Cloud deployment using AWS
- CI/CD pipeline with GitHub Actions
- Application monitoring and centralized logging
- Automated database backups
- Load testing and performance optimization

---

## 10. Author

**Vaibhav Panwar**

Computer Science & Engineering | DevOps | Full-Stack Development

GitHub: https://github.com/Vaibhavpanwar202

---

### License

This project is intended for educational, development, and demonstration purposes. Add an appropriate license before allowing reuse or redistribution.
>>>>>>> 5e707d8b9679bcbab7efe1879ee6872f09985bcf
=======
h
>>>>>>> 1c604d36e4b1e603c537d4e04cddd7d95207ac70
=======

>>>>>>> origin/main
=======
# WTF-LIVEPULSE-VAIBHAV-PANWAR
>>>>>>> origin/main

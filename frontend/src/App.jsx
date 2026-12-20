
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Activity,
  AlertTriangle,
  Building2,
  CircleDollarSign,
  Gauge,
  Radio,
  RefreshCw,
  Users,
  CreditCard
} from "lucide-react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

const api = axios.create({ baseURL: "/api" });

const money = value =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value || 0));

function Stat({ icon: Icon, label, value, sub }) {
  return (
    <div className="stat">
      <div className="stat-top">
        <span>{label}</span>
        <Icon size={18} />
      </div>
      <strong>{value}</strong>
      <small>{sub}</small>
    </div>
  );
}

export default function App() {
  const [gyms, setGyms] = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  const [crossGym, setCrossGym] = useState([]);
  const [selected, setSelected] = useState("");
  const [live, setLive] = useState(null);
  const [connected, setConnected] = useState(false);

  const [speed, setSpeed] = useState(1);
  const [busy, setBusy] = useState(false);
  const [paymentBusy, setPaymentBusy] = useState(false);

  const [error, setError] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");

  async function load() {
    try {
      const [g, a, c] = await Promise.all([
        api.get("/gyms"),
        api.get("/anomalies"),
        api.get("/analytics/cross-gym")
      ]);

      setGyms(g.data.data);
      setAnomalies(a.data.data);
      setCrossGym(c.data.data);

      if (!selected && g.data.data.length) {
        setSelected(g.data.data[0].id);
      }

      setError("");
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    }
  }

  async function loadLive(id) {
    if (!id) return;

    try {
      const response = await api.get(`/gyms/${id}/live`);
      setLive(response.data.data);
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    }
  }

  useEffect(() => {
    load();

    const interval = setInterval(load, 10000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    loadLive(selected);
  }, [selected]);

  // WebSocket: refresh dashboard whenever a live event arrives.
  useEffect(() => {
    const protocol = location.protocol === "https:" ? "wss" : "ws";

    const ws = new WebSocket(
      `${protocol}://${location.host}/ws`
    );

    ws.onopen = () => setConnected(true);

    ws.onclose = () => setConnected(false);

    ws.onerror = () => setConnected(false);

    ws.onmessage = event => {
      try {
        const message = JSON.parse(event.data);

        if (message.type === "PAYMENT_EVENT") {
          setPaymentMessage(
            `New payment received: ${money(message.payment?.amount ?? message.amount)}`
          );
        }
      } catch {
        // Ignore invalid WebSocket messages.
      }

      load();
      loadLive(selected);
    };

    return () => ws.close();
  }, [selected]);

  const totalOccupancy = useMemo(
    () =>
      gyms.reduce(
        (sum, gym) => sum + Number(gym.current_occupancy),
        0
      ),
    [gyms]
  );

  const totalRevenue = useMemo(
    () =>
      gyms.reduce(
        (sum, gym) => sum + Number(gym.today_revenue),
        0
      ),
    [gyms]
  );

  // Existing check-in/check-out simulator.
  async function simulator(action) {
    setBusy(true);
    setError("");

    try {
      if (action === "start") {
        await api.post("/simulator/start", { speed });
      } else {
        await api.post(`/simulator/${action}`);
      }

      await load();

      if (selected) {
        await loadLive(selected);
      }
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    } finally {
      setBusy(false);
    }
  }

  // New controlled payment simulator.
  async function simulatePayment() {
    if (!selected) {
      setError("Please select a gym first.");
      return;
    }

    setPaymentBusy(true);
    setError("");
    setPaymentMessage("");

    try {
      const response = await api.post("/simulator/payment", {
        gym_id: selected
      });

      const payment = response.data.data;

      setPaymentMessage(
        `Payment successful: ${money(payment.amount)} | ${payment.plan_type} plan`
      );

      // Immediately refresh revenue and selected gym details.
      await load();
      await loadLive(selected);
    } catch (e) {
      setError(
        e.response?.data?.error ||
        e.message ||
        "Unable to generate payment."
      );
    } finally {
      setPaymentBusy(false);
    }
  }

  async function dismiss(id) {
    try {
      await api.patch(`/anomalies/${id}/dismiss`);
      await load();
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    }
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">W</div>
          <div>
            <b>WTF</b>
            <span>LIVEPULSE</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <div className="nav active">
          <Activity size={17} /> Overview
        </div>

        <div className="nav">
          <Building2 size={17} /> Gym Network
        </div>

        <div className="nav">
          <AlertTriangle size={17} /> Anomaly Center
        </div>

        <div className="nav">
          <Gauge size={17} /> Analytics
        </div>

        <div className="sidebar-bottom">
          <span className={connected ? "dot" : "dot off"}></span>
          {connected ? "Live connection" : "Connecting..."}
        </div>
      </aside>

      <main className="main">
        <header>
          <div>
            <div className="eyebrow">
              NETWORK INTELLIGENCE / OVERVIEW
            </div>
            <h1>
              Good day. <em>Here's your network.</em>
            </h1>
            <p>
              Real-time operational pulse across your fitness locations.
            </p>
          </div>

          <button className="refresh" onClick={load}>
            <RefreshCw size={16} /> Refresh
          </button>
        </header>

        {error && (
          <div className="error">
            {error}
          </div>
        )}

        {paymentMessage && (
          <div className="payment-success">
            <CreditCard size={16} />
            {paymentMessage}
            <button
              onClick={() => setPaymentMessage("")}
              aria-label="Dismiss payment message"
            >
              ×
            </button>
          </div>
        )}

        <section className="stats">
          <Stat
            icon={Building2}
            label="Active locations"
            value={gyms.length}
            sub="Across India"
          />

          <Stat
            icon={Users}
            label="Members in gym"
            value={totalOccupancy.toLocaleString("en-IN")}
            sub="Live occupancy"
          />

          <Stat
            icon={CircleDollarSign}
            label="Today's revenue"
            value={money(totalRevenue)}
            sub="Network total"
          />

          <Stat
            icon={AlertTriangle}
            label="Active anomalies"
            value={anomalies.length}
            sub="Requires attention"
          />
        </section>

        {/* Existing activity simulator */}
        <section className="panel simulator">
          <div>
            <div className="eyebrow">LIVE SIMULATION</div>
            <h2>Activity simulator</h2>
            <p>
              Generate check-in and check-out events across the network.
            </p>
          </div>

          <div className="sim-controls">
            <select
              value={speed}
              onChange={e => setSpeed(Number(e.target.value))}
            >
              <option value="1">1× speed</option>
              <option value="5">5× speed</option>
              <option value="10">10× speed</option>
            </select>

            <button
              disabled={busy}
              onClick={() => simulator("start")}
            >
              Start
            </button>

            <button
              className="secondary"
              disabled={busy}
              onClick={() => simulator("stop")}
            >
              Pause
            </button>

            <button
              className="secondary"
              disabled={busy}
              onClick={() => simulator("reset")}
            >
              Reset
            </button>
          </div>
        </section>

        {/* New payment simulator */}
        <section className="panel payment-simulator">
          <div>
            <div className="eyebrow">REVENUE SIMULATION</div>
            <h2>Payment simulator</h2>
            <p>
              Generate a test membership payment for the selected gym.
              Revenue updates automatically.
            </p>
            <small>
              Selected gym: {live?.name || "Select a gym below"}
            </small>
          </div>

          <button
            className="payment-button"
            disabled={paymentBusy || !selected}
            onClick={simulatePayment}
          >
            <CreditCard size={16} />
            {paymentBusy ? "Processing..." : "Simulate Payment"}
          </button>
        </section>

        <div className="content-grid">
          <section className="panel gyms-panel">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">
                  LOCATION PERFORMANCE
                </div>
                <h2>Gym network</h2>
              </div>

              <span className="live-pill">
                <i /> LIVE
              </span>
            </div>

            <div className="gym-list">
              {gyms.map(g => (
                <button
                  className={`gym-row ${
                    selected === g.id ? "chosen" : ""
                  }`}
                  key={g.id}
                  onClick={() => setSelected(g.id)}
                >
                  <div className="gym-icon">
                    <Building2 size={18} />
                  </div>

                  <div className="gym-name">
                    <b>
                      {g.name.replace("WTF Gyms — ", "")}
                    </b>
                    <small>{g.city}</small>
                  </div>

                  <div className="occupancy">
                    <b>
                      {g.current_occupancy}
                      <small> / {g.capacity}</small>
                    </b>

                    <div className="meter">
                      <i
                        style={{
                          width: `${Math.min(
                            100,
                            Number(g.current_occupancy) /
                              g.capacity *
                              100
                          )}%`
                        }}
                      />
                    </div>
                  </div>

                  <div className="gym-revenue">
                    <b>{money(g.today_revenue)}</b>
                    <small>Today</small>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="panel detail-panel">
            <div className="eyebrow">SELECTED LOCATION</div>

            <h2>{live?.name || "Select a gym"}</h2>

            {live && (
              <>
                <div className="detail-number">
                  {live.current_occupancy}
                  <small>
                    {" "} / {live.capacity} members inside
                  </small>
                </div>

                <div className="detail-meta">
                  <span>{live.city}</span>
                  <span>{money(live.today_revenue)} today</span>
                </div>

                <h3>Recent check-ins</h3>

                {live.recent_events?.slice(0, 6).map(e => (
                  <div className="event" key={e.id}>
                    <span className="event-dot" />
                    <span>Member check-in</span>
                    <time>
                      {new Date(e.checked_in).toLocaleTimeString()}
                    </time>
                  </div>
                ))}
              </>
            )}
          </section>
        </div>

        <div className="bottom-grid">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">NETWORK REVENUE</div>
                <h2>30-day comparison</h2>
              </div>
            </div>

            <div className="chart">
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={crossGym}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#252d40"
                  />

                  <XAxis
                    dataKey="gym_name"
                    tick={{ fill: "#8e9ab1", fontSize: 10 }}
                    tickFormatter={v =>
                      v.replace("WTF Gyms — ", "")
                    }
                    interval={0}
                    angle={-18}
                    textAnchor="end"
                    height={55}
                  />

                  <YAxis
                    tick={{ fill: "#8e9ab1", fontSize: 10 }}
                  />

                  <Tooltip formatter={v => money(v)} />

                  <Bar
                    dataKey="total_revenue"
                    fill="#8b7cff"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">NEEDS ATTENTION</div>
                <h2>Anomaly center</h2>
              </div>

              <span className="count">{anomalies.length}</span>
            </div>

            {anomalies.length === 0 ? (
              <p className="empty">
                No active anomalies detected.
              </p>
            ) : (
              anomalies.map(a => (
                <div className="anomaly" key={a.id}>
                  <div className={`severity ${a.severity}`}></div>

                  <div className="anomaly-copy">
                    <b>{a.gym_name}</b>
                    <p>{a.message}</p>
                    <small>{a.type.replace("_", " ")}</small>
                  </div>

                  {a.severity === "warning" && (
                    <button
                      className="dismiss"
                      onClick={() => dismiss(a.id)}
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              ))
            )}
          </section>
        </div>

        <footer>
          <span>WTF LIVEPULSE · INTERNAL OPERATIONS</span>
          <span>
            <Radio size={13} /> REAL-TIME DATA STREAM
          </span>
        </footer>
      </main>
    </div>
  );
}

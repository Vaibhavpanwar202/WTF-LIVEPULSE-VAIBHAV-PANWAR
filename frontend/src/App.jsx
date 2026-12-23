
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  Activity,
  AlertTriangle,
  Building2,
  CircleDollarSign,
  Radio,
  RefreshCw,
  Users,
  CreditCard,
  LayoutDashboard,
  BarChart3,
  Search,
  MapPin,
  Clock,
  Wifi,
  WifiOff,
  X,
  TrendingUp,
  UserCheck,
  Filter,
  CheckCircle2
} from "lucide-react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";

const api = axios.create({
  baseURL: "/api",
  timeout: 15000
});

const money = value =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value || 0));

const shortMoney = value => {
  const number = Number(value || 0);

  if (number >= 10000000) return `₹${(number / 10000000).toFixed(1)}Cr`;
  if (number >= 100000) return `₹${(number / 100000).toFixed(1)}L`;
  if (number >= 1000) return `₹${(number / 1000).toFixed(1)}K`;

  return money(number);
};

const cleanGymName = name =>
  String(name || "")
    .replace("WTF Gyms — ", "")
    .replace("WTF Gyms â€” ", "")
    .replace("WTF Gyms Ã¢â‚¬â€ ", "");

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const PIE_COLORS = ["#8b7cff", "#46c9a0", "#e9ad60"];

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

function SectionHeading({ eyebrow, title, children }) {
  return (
    <div className="panel-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h2>{title}</h2>
      </div>
      {children}
    </div>
  );
}

function EmptyState({ message }) {
  return <div className="empty">{message}</div>;
}

function Heatmap({ data = [] }) {
  const max = Math.max(
    1,
    ...data.map(item => Number(item.checkin_count || 0))
  );

  const lookup = new Map(
    data.map(item => [
      `${item.day_of_week}-${item.hour_of_day}`,
      Number(item.checkin_count || 0)
    ])
  );

  return (
    <div className="heatmap-wrap">
      <div className="heatmap">
        <div className="heatmap-hours">
          <span></span>
          {Array.from({ length: 24 }, (_, hour) => (
            <span key={hour}>{hour % 3 === 0 ? hour : ""}</span>
          ))}
        </div>

        {DAYS.map((day, dayIndex) => (
          <div className="heatmap-row" key={day}>
            <span className="heatmap-day">{day}</span>

            {Array.from({ length: 24 }, (_, hour) => {
              const count = lookup.get(`${dayIndex}-${hour}`) || 0;
              const intensity = count / max;

              return (
                <div
                  key={hour}
                  className="heat-cell"
                  title={`${day}, ${hour}:00 — ${count} check-ins`}
                  style={{
                    background:
                      count === 0
                        ? "#202b40"
                        : `rgba(139, 124, 255, ${0.18 + intensity * 0.82})`
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>

      <div className="heatmap-legend">
        <span>Less activity</span>
        <i style={{ opacity: 0.2 }} />
        <i style={{ opacity: 0.45 }} />
        <i style={{ opacity: 0.7 }} />
        <i style={{ opacity: 1 }} />
        <span>More activity</span>
      </div>
    </div>
  );
}

function App() {
  const [page, setPage] = useState("overview");

  const [gyms, setGyms] = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  const [crossGym, setCrossGym] = useState([]);

  const [selected, setSelected] = useState("");
  const [live, setLive] = useState(null);

  const [analytics, setAnalytics] = useState(null);
  const [dateRange, setDateRange] = useState("7d");
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const [connected, setConnected] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [busy, setBusy] = useState(false);
  const [paymentBusy, setPaymentBusy] = useState(false);

  const [error, setError] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");

  const [gymSearch, setGymSearch] = useState("");
  const [anomalyFilter, setAnomalyFilter] = useState("all");
  const [mobileMenu, setMobileMenu] = useState(false);

  const selectedRef = useRef(selected);
  const dateRangeRef = useRef(dateRange);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    dateRangeRef.current = dateRange;
  }, [dateRange]);

  const load = useCallback(async () => {
    try {
      const [g, a, c] = await Promise.all([
        api.get("/gyms"),
        api.get("/anomalies"),
        api.get("/analytics/cross-gym")
      ]);

      const gymRows = g.data?.data || [];

      setGyms(gymRows);
      setAnomalies(a.data?.data || []);
      setCrossGym(c.data?.data || []);

      setSelected(current => {
        if (current && gymRows.some(gym => gym.id === current)) {
          return current;
        }

        return gymRows[0]?.id || "";
      });

      setError("");
    } catch (e) {
      setError(
        e.response?.data?.error ||
        e.message ||
        "Unable to load dashboard."
      );
    }
  }, []);

  const loadLive = useCallback(async id => {
    if (!id) {
      setLive(null);
      return;
    }

    try {
      const response = await api.get(`/gyms/${id}/live`);
      setLive(response.data?.data || null);
    } catch (e) {
      setError(
        e.response?.data?.error ||
        e.message ||
        "Unable to load gym details."
      );
    }
  }, []);

  const loadAnalytics = useCallback(async (id, range) => {
    if (!id) {
      setAnalytics(null);
      return;
    }

    setAnalyticsLoading(true);

    try {
      const response = await api.get(
        `/gyms/${id}/analytics?dateRange=${range}`
      );

      setAnalytics(response.data?.data || null);
    } catch (e) {
      setAnalytics(null);

      setError(
        e.response?.data?.error ||
        e.message ||
        "Unable to load analytics."
      );
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();

    const interval = setInterval(load, 15000);

    return () => clearInterval(interval);
  }, [load]);

  useEffect(() => {
    loadLive(selected);
    loadAnalytics(selected, dateRange);
  }, [selected, dateRange, loadLive, loadAnalytics]);

  // One stable WebSocket connection for the lifetime of the component.
  useEffect(() => {
    let ws;

    try {
      const protocol =
        window.location.protocol === "https:" ? "wss" : "ws";

      ws = new WebSocket(
        `${protocol}://${window.location.host}/ws`
      );

      ws.onopen = () => {
        setConnected(true);
        console.log("WTF LIVEPULSE WebSocket connected.");
      };

      ws.onclose = event => {
        setConnected(false);

        console.warn(
          "WTF LIVEPULSE WebSocket disconnected.",
          event.code,
          event.reason
        );
      };

      ws.onerror = errorEvent => {
        setConnected(false);
        console.error("WTF LIVEPULSE WebSocket error:", errorEvent);
      };

      ws.onmessage = event => {
        try {
          const message = JSON.parse(event.data);

          if (message.type === "CONNECTION_ESTABLISHED") {
            setConnected(true);
            return;
          }

          if (message.type === "PAYMENT_EVENT") {
            const amount =
              message.payment?.amount ?? message.amount;

            setPaymentMessage(
              `New payment received: ${money(amount)}`
            );

            load();
            loadLive(selectedRef.current);

            loadAnalytics(
              selectedRef.current,
              dateRangeRef.current
            );
          } else if (
            message.type === "CHECKIN_EVENT" ||
            message.type === "CHECKOUT_EVENT" ||
            message.type === "GYM_UPDATE"
          ) {
            load();
            loadLive(selectedRef.current);
          }
        } catch (messageError) {
          console.error(
            "Invalid WebSocket message:",
            messageError
          );
        }
      };
    } catch (connectionError) {
      setConnected(false);
      console.error(
        "Unable to create WebSocket connection:",
        connectionError
      );
    }

    return () => {
      if (ws) {
        ws.onopen = null;
        ws.onclose = null;
        ws.onerror = null;
        ws.onmessage = null;

        if (
          ws.readyState === WebSocket.CONNECTING ||
          ws.readyState === WebSocket.OPEN
        ) {
          ws.close();
        }
      }
    };
  }, [load, loadLive, loadAnalytics]);

  const totalOccupancy = useMemo(
    () =>
      gyms.reduce(
        (sum, gym) =>
          sum + Number(gym.current_occupancy || 0),
        0
      ),
    [gyms]
  );

  const totalRevenue = useMemo(
    () =>
      gyms.reduce(
        (sum, gym) =>
          sum + Number(gym.today_revenue || 0),
        0
      ),
    [gyms]
  );

  const filteredGyms = useMemo(() => {
    const term = gymSearch.trim().toLowerCase();

    return gyms.filter(gym =>
      `${gym.name} ${gym.city}`.toLowerCase().includes(term)
    );
  }, [gyms, gymSearch]);

  const filteredAnomalies = useMemo(() => {
    if (anomalyFilter === "all") return anomalies;

    return anomalies.filter(
      item => item.severity === anomalyFilter
    );
  }, [anomalies, anomalyFilter]);

  const revenueByPlan = analytics?.revenue_by_plan || [];
  const churnRisk = analytics?.churn_risk || [];
  const memberMix = analytics?.member_mix || [];
  const heatmap = analytics?.heatmap || [];

  const totalPlanRevenue = revenueByPlan.reduce(
    (sum, item) => sum + Number(item.revenue || 0),
    0
  );

  const totalMemberMix = memberMix.reduce(
    (sum, item) => sum + Number(item.count || 0),
    0
  );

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
      await loadLive(selectedRef.current);
    } catch (e) {
      setError(
        e.response?.data?.error ||
        e.message ||
        "Simulator operation failed."
      );
    } finally {
      setBusy(false);
    }
  }

  async function simulatePayment() {
    if (!selectedRef.current) {
      setError("Please select a gym first.");
      return;
    }

    setPaymentBusy(true);
    setError("");
    setPaymentMessage("");

    try {
      const response = await api.post("/simulator/payment", {
        gym_id: selectedRef.current
      });

      const payment = response.data?.data || {};

      setPaymentMessage(
        `Payment successful: ${money(payment.amount)} | ${
          payment.plan_type || "membership"
        } plan`
      );

      await load();
      await loadLive(selectedRef.current);

      await loadAnalytics(
        selectedRef.current,
        dateRangeRef.current
      );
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
      setError(
        e.response?.data?.error ||
        e.message ||
        "Unable to dismiss anomaly."
      );
    }
  }

  function navigate(nextPage) {
    setPage(nextPage);
    setMobileMenu(false);
    setError("");
  }

  function selectGym(id) {
    setSelected(id);
    setPage("gyms");
  }

  const navigation = [
    {
      id: "overview",
      label: "Overview",
      icon: LayoutDashboard
    },
    {
      id: "gyms",
      label: "Gym Network",
      icon: Building2
    },
    {
      id: "anomalies",
      label: "Anomaly Center",
      icon: AlertTriangle
    },
    {
      id: "analytics",
      label: "Analytics",
      icon: BarChart3
    }
  ];

  const selectedGym = gyms.find(
    gym => gym.id === selected
  );

  return (
    <div className="shell">
      {mobileMenu && (
        <button
          className="mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMobileMenu(false)}
        />
      )}

      <aside
        className={`sidebar ${
          mobileMenu ? "sidebar-open" : ""
        }`}
      >
        <div className="brand">
          <div className="brand-mark">W</div>

          <div>
            <b>WTF</b>
            <span>LIVEPULSE</span>
          </div>

          <button
            className="mobile-close"
            onClick={() => setMobileMenu(false)}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="nav-label">WORKSPACE</div>

        {navigation.map(item => {
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              className={`nav ${
                page === item.id ? "active" : ""
              }`}
              onClick={() => navigate(item.id)}
            >
              <Icon size={17} />
              {item.label}

              {item.id === "anomalies" &&
                anomalies.length > 0 && (
                  <span className="nav-count">
                    {anomalies.length}
                  </span>
                )}
            </button>
          );
        })}

        <div className="sidebar-bottom">
          <span
            className={connected ? "dot" : "dot off"}
          />

          {connected
            ? "Live connection"
            : "Connection unavailable"}
        </div>
      </aside>

      <main className="main">
        <header>
          <div className="header-title">
            <button
              className="mobile-menu-button"
              onClick={() => setMobileMenu(true)}
              aria-label="Open navigation"
            >
              <Activity size={19} />
            </button>

            <div>
              <div className="eyebrow">
                NETWORK INTELLIGENCE / {page.toUpperCase()}
              </div>

              <h1>
                {page === "overview" && (
                  <>
                    Good day. <em>Here's your network.</em>
                  </>
                )}

                {page === "gyms" && (
                  <>
                    Gym <em>Network.</em>
                  </>
                )}

                {page === "anomalies" && (
                  <>
                    Anomaly <em>Center.</em>
                  </>
                )}

                {page === "analytics" && (
                  <>
                    Network <em>Analytics.</em>
                  </>
                )}
              </h1>

              <p>
                {page === "overview" &&
                  "Real-time operational pulse across your fitness locations."}

                {page === "gyms" &&
                  "Explore location performance and live occupancy."}

                {page === "anomalies" &&
                  "Monitor and manage operational alerts across your network."}

                {page === "analytics" &&
                  "Understand check-in patterns, revenue and member retention."}
              </p>
            </div>
          </div>

          <div className="header-actions">
            <span
              className={`connection-label ${
                connected ? "online" : "offline"
              }`}
            >
              {connected ? (
                <Wifi size={14} />
              ) : (
                <WifiOff size={14} />
              )}

              {connected ? "LIVE" : "OFFLINE"}
            </span>

            <button
              className="refresh"
              onClick={() => {
                load();
                loadLive(selectedRef.current);

                if (page === "analytics") {
                  loadAnalytics(
                    selectedRef.current,
                    dateRangeRef.current
                  );
                }
              }}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>
        </header>

        {error && (
          <div className="error">
            <AlertTriangle size={15} />
            {error}

            <button
              onClick={() => setError("")}
              aria-label="Dismiss error"
            >
              <X size={15} />
            </button>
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
              <X size={16} />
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

        {page === "overview" && (
          <>
            <section className="panel simulator">
              <div>
                <div className="eyebrow">
                  LIVE SIMULATION
                </div>

                <h2>Activity simulator</h2>

                <p>
                  Generate check-in and check-out events
                  across the network.
                </p>
              </div>

              <div className="sim-controls">
                <select
                  value={speed}
                  onChange={e =>
                    setSpeed(Number(e.target.value))
                  }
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

            <section className="panel payment-simulator">
              <div>
                <div className="eyebrow">
                  REVENUE SIMULATION
                </div>

                <h2>Payment simulator</h2>

                <p>
                  Generate a test membership payment for
                  the selected gym.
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

                {paymentBusy
                  ? "Processing..."
                  : "Simulate Payment"}
              </button>
            </section>

            <div className="content-grid">
              <section className="panel gyms-panel">
                <SectionHeading
                  eyebrow="LOCATION PERFORMANCE"
                  title="Gym network"
                >
                  <button
                    className="text-link"
                    onClick={() => navigate("gyms")}
                  >
                    View all →
                  </button>
                </SectionHeading>

                <div className="gym-list">
                  {gyms.slice(0, 6).map(g => (
                    <button
                      className={`gym-row ${
                        selected === g.id ? "chosen" : ""
                      }`}
                      key={g.id}
                      onClick={() => selectGym(g.id)}
                    >
                      <div className="gym-icon">
                        <Building2 size={18} />
                      </div>

                      <div className="gym-name">
                        <b>{cleanGymName(g.name)}</b>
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
                              width: `${
                                Math.min(
                                  100,
                                  Number(g.current_occupancy || 0) /
                                    Math.max(
                                      1,
                                      Number(g.capacity || 1)
                                    ) *
                                    100
                                )
                              }%`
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

                  {gyms.length === 0 && (
                    <EmptyState message="No gym data available." />
                  )}
                </div>
              </section>

              <section className="panel detail-panel">
                <div className="eyebrow">
                  SELECTED LOCATION
                </div>

                <h2>{live?.name || "Select a gym"}</h2>

                {live && (
                  <>
                    <div className="detail-number">
                      {live.current_occupancy}
                      <small>
                        {" "}
                        / {live.capacity} members inside
                      </small>
                    </div>

                    <div className="detail-meta">
                      <span>{live.city}</span>
                      <span>
                        {money(live.today_revenue)} today
                      </span>
                    </div>

                    <h3>Recent check-ins</h3>

                    {live.recent_events?.slice(0, 6).map(e => (
                      <div className="event" key={e.id}>
                        <span className="event-dot" />
                        <span>Member check-in</span>
                        <time>
                          {new Date(
                            e.checked_in
                          ).toLocaleTimeString()}
                        </time>
                      </div>
                    ))}

                    {(!live.recent_events ||
                      live.recent_events.length === 0) && (
                      <EmptyState message="No recent check-ins." />
                    )}
                  </>
                )}
              </section>
            </div>

            <div className="bottom-grid">
              <section className="panel">
                <SectionHeading
                  eyebrow="NETWORK REVENUE"
                  title="30-day comparison"
                />

                <div className="chart">
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={crossGym}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#252d40"
                      />

                      <XAxis
                        dataKey="gym_name"
                        tick={{
                          fill: "#8e9ab1",
                          fontSize: 10
                        }}
                        tickFormatter={cleanGymName}
                        interval={0}
                        angle={-18}
                        textAnchor="end"
                        height={55}
                      />

                      <YAxis
                        tick={{
                          fill: "#8e9ab1",
                          fontSize: 10
                        }}
                        tickFormatter={shortMoney}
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
                <SectionHeading
                  eyebrow="NEEDS ATTENTION"
                  title="Anomaly center"
                >
                  <span className="count">
                    {anomalies.length}
                  </span>
                </SectionHeading>

                {anomalies.slice(0, 4).map(a => (
                  <div className="anomaly" key={a.id}>
                    <div className={`severity ${a.severity}`} />

                    <div className="anomaly-copy">
                      <b>{a.gym_name}</b>
                      <p>{a.message}</p>
                      <small>
                        {String(a.type || "").replaceAll("_", " ")}
                      </small>
                    </div>

                    <button
                      className="dismiss"
                      onClick={() => dismiss(a.id)}
                    >
                      Dismiss
                    </button>
                  </div>
                ))}

                {anomalies.length === 0 && (
                  <EmptyState message="No active anomalies detected." />
                )}

                <button
                  className="text-link"
                  onClick={() => navigate("anomalies")}
                >
                  Open anomaly center →
                </button>
              </section>
            </div>
          </>
        )}

        {page === "gyms" && (
          <section className="panel">
            <SectionHeading
              eyebrow="ALL LOCATIONS"
              title="Gym directory"
            >
              <span className="count">
                {gyms.length} locations
              </span>
            </SectionHeading>

            <div className="toolbar">
              <div className="search-box">
                <Search size={16} />

                <input
                  value={gymSearch}
                  onChange={e => setGymSearch(e.target.value)}
                  placeholder="Search gym or city..."
                />
              </div>

              <span className="toolbar-note">
                Select a location to inspect live details.
              </span>
            </div>

            <div className="gym-directory">
              {filteredGyms.map(g => (
                <button
                  key={g.id}
                  className={`directory-card ${
                    selected === g.id ? "chosen" : ""
                  }`}
                  onClick={() => {
                    setSelected(g.id);
                    loadLive(g.id);
                  }}
                >
                  <div className="directory-top">
                    <div className="gym-icon">
                      <Building2 size={19} />
                    </div>

                    {selected === g.id && (
                      <CheckCircle2
                        size={17}
                        className="selected-check"
                      />
                    )}
                  </div>

                  <h3>{cleanGymName(g.name)}</h3>

                  <p>
                    <MapPin size={13} />
                    {g.city}
                  </p>

                  <div className="directory-metric">
                    <span>Occupancy</span>
                    <b>
                      {g.current_occupancy || 0} / {g.capacity}
                    </b>
                  </div>

                  <div className="meter">
                    <i
                      style={{
                        width: `${
                          Math.min(
                            100,
                            Number(g.current_occupancy || 0) /
                              Math.max(1, Number(g.capacity || 1)) *
                              100
                          )
                        }%`
                      }}
                    />
                  </div>

                  <div className="directory-footer">
                    <span>Today's revenue</span>
                    <b>{money(g.today_revenue)}</b>
                  </div>
                </button>
              ))}

              {filteredGyms.length === 0 && (
                <EmptyState message="No gyms match your search." />
              )}
            </div>

            {live && (
              <div className="selected-gym-details">
                <div className="eyebrow">
                  LIVE LOCATION DETAILS
                </div>

                <h2>{live.name}</h2>

                <div className="detail-meta">
                  <span>{live.city}</span>
                  <span>
                    {live.current_occupancy} / {live.capacity} inside
                  </span>
                  <span>{money(live.today_revenue)} today</span>
                </div>

                <h3>Recent activity</h3>

                {(live.recent_events || [])
                  .slice(0, 8)
                  .map(event => (
                    <div className="event" key={event.id}>
                      <span className="event-dot" />
                      <span>Member check-in</span>
                      <time>
                        {new Date(
                          event.checked_in
                        ).toLocaleString()}
                      </time>
                    </div>
                  ))}

                {(!live.recent_events ||
                  live.recent_events.length === 0) && (
                  <EmptyState message="No recent activity for this gym." />
                )}
              </div>
            )}
          </section>
        )}

        {page === "anomalies" && (
          <section className="panel">
            <SectionHeading
              eyebrow="OPERATIONAL MONITORING"
              title="Anomaly center"
            >
              <span className="count">
                {anomalies.length} active
              </span>
            </SectionHeading>

            <div className="toolbar">
              <div className="filter-box">
                <Filter size={15} />

                <select
                  value={anomalyFilter}
                  onChange={e => setAnomalyFilter(e.target.value)}
                >
                  <option value="all">All severities</option>
                  <option value="critical">Critical</option>
                  <option value="warning">Warning</option>
                </select>
              </div>

              <span className="toolbar-note">
                Dismissed alerts are hidden by the API.
              </span>
            </div>

            <div className="anomaly-list">
              {filteredAnomalies.map(a => (
                <div
                  className="anomaly anomaly-large"
                  key={a.id}
                >
                  <div className={`severity ${a.severity}`} />

                  <div className="anomaly-copy">
                    <div className="anomaly-title-row">
                      <b>{a.gym_name}</b>

                      <span
                        className={`severity-label ${a.severity}`}
                      >
                        {a.severity}
                      </span>
                    </div>

                    <p>{a.message}</p>

                    <small>
                      {String(a.type || "").replaceAll("_", " ")}
                    </small>

                    {a.detected_at && (
                      <small className="anomaly-time">
                        <Clock size={11} />
                        {new Date(
                          a.detected_at
                        ).toLocaleString()}
                      </small>
                    )}
                  </div>

                  <button
                    className="dismiss"
                    onClick={() => dismiss(a.id)}
                  >
                    Dismiss
                  </button>
                </div>
              ))}

              {filteredAnomalies.length === 0 && (
                <EmptyState message="No anomalies match this filter." />
              )}
            </div>
          </section>
        )}

        {page === "analytics" && (
          <>
            <section className="panel analytics-toolbar">
              <div>
                <div className="eyebrow">
                  ANALYTICS CONFIGURATION
                </div>

                <h2>
                  {selectedGym?.name || "Selected gym"}
                </h2>

                <p>
                  Choose a reporting window to update the analytics.
                </p>
              </div>

              <div className="analytics-controls">
                <select
                  value={selected}
                  onChange={e => setSelected(e.target.value)}
                >
                  {gyms.map(g => (
                    <option value={g.id} key={g.id}>
                      {cleanGymName(g.name)}
                    </option>
                  ))}
                </select>

                <div className="range-switch">
                  {["7d", "30d", "90d"].map(range => (
                    <button
                      key={range}
                      className={
                        dateRange === range ? "active" : ""
                      }
                      onClick={() => setDateRange(range)}
                    >
                      {range}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {analyticsLoading ? (
              <section className="panel loading-panel">
                <RefreshCw size={20} className="spin" />
                Loading analytics...
              </section>
            ) : (
              <>
                <div className="analytics-kpis">
                  <div className="mini-stat">
                    <Activity size={18} />
                    <span>Heatmap data points</span>
                    <b>{heatmap.length}</b>
                  </div>

                  <div className="mini-stat">
                    <TrendingUp size={18} />
                    <span>Revenue by plan</span>
                    <b>{money(totalPlanRevenue)}</b>
                  </div>

                  <div className="mini-stat">
                    <AlertTriangle size={18} />
                    <span>Churn-risk members</span>
                    <b>{churnRisk.length}</b>
                  </div>

                  <div className="mini-stat">
                    <UserCheck size={18} />
                    <span>Members in mix</span>
                    <b>
                      {totalMemberMix.toLocaleString("en-IN")}
                    </b>
                  </div>
                </div>

                <section className="panel">
                  <SectionHeading
                    eyebrow="VISIT PATTERNS"
                    title={`Check-in activity heatmap · ${dateRange}`}
                  />

                  {heatmap.length > 0 ? (
                    <Heatmap data={heatmap} />
                  ) : (
                    <EmptyState message="No heatmap data available for this period." />
                  )}
                </section>

                <div className="analytics-grid">
                  <section className="panel">
                    <SectionHeading
                      eyebrow="REVENUE INTELLIGENCE"
                      title="Revenue by membership plan"
                    />

                    {revenueByPlan.length > 0 ? (
                      <>
                        <div className="chart">
                          <ResponsiveContainer
                            width="100%"
                            height={245}
                          >
                            <BarChart data={revenueByPlan}>
                              <CartesianGrid
                                strokeDasharray="3 3"
                                stroke="#252d40"
                              />

                              <XAxis
                                dataKey="plan_type"
                                tick={{
                                  fill: "#9ba7bf",
                                  fontSize: 11
                                }}
                              />

                              <YAxis
                                tick={{
                                  fill: "#9ba7bf",
                                  fontSize: 10
                                }}
                                tickFormatter={shortMoney}
                              />

                              <Tooltip
                                formatter={value => money(value)}
                              />

                              <Bar
                                dataKey="revenue"
                                fill="#8b7cff"
                                radius={[5, 5, 0, 0]}
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>

                        {revenueByPlan.map(item => (
                          <div
                            className="data-row"
                            key={item.plan_type}
                          >
                            <span>{item.plan_type}</span>
                            <b>{money(item.revenue)}</b>
                          </div>
                        ))}
                      </>
                    ) : (
                      <EmptyState message="No plan revenue data available." />
                    )}
                  </section>

                  <section className="panel">
                    <SectionHeading
                      eyebrow="MEMBERSHIP COMPOSITION"
                      title="Member mix"
                    />

                    {memberMix.length > 0 ? (
                      <>
                        <div className="chart">
                          <ResponsiveContainer
                            width="100%"
                            height={245}
                          >
                            <PieChart>
                              <Pie
                                data={memberMix}
                                dataKey="count"
                                nameKey="member_type"
                                cx="50%"
                                cy="48%"
                                outerRadius={82}
                                innerRadius={48}
                                paddingAngle={4}
                              >
                                {memberMix.map((item, index) => (
                                  <Cell
                                    key={item.member_type}
                                    fill={
                                      PIE_COLORS[
                                        index % PIE_COLORS.length
                                      ]
                                    }
                                  />
                                ))}
                              </Pie>

                              <Tooltip />
                              <Legend />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>

                        {memberMix.map(item => (
                          <div
                            className="data-row"
                            key={item.member_type}
                          >
                            <span>{item.member_type}</span>

                            <b>
                              {Number(item.count).toLocaleString("en-IN")}
                            </b>
                          </div>
                        ))}
                      </>
                    ) : (
                      <EmptyState message="No member mix data available." />
                    )}
                  </section>
                </div>

                <section className="panel">
                  <SectionHeading
                    eyebrow="RETENTION INTELLIGENCE"
                    title="Members at churn risk"
                  >
                    <span className="count">
                      {churnRisk.length} members
                    </span>
                  </SectionHeading>

                  {churnRisk.length > 0 ? (
                    <div className="table-wrap">
                      <table className="risk-table">
                        <thead>
                          <tr>
                            <th>Member</th>
                            <th>Last check-in</th>
                            <th>Risk level</th>
                          </tr>
                        </thead>

                        <tbody>
                          {churnRisk.map(member => (
                            <tr key={member.id}>
                              <td>{member.name}</td>

                              <td>
                                {member.last_checkin_at
                                  ? new Date(
                                      member.last_checkin_at
                                    ).toLocaleDateString()
                                  : "No recorded check-in"}
                              </td>

                              <td>
                                <span
                                  className={`risk-badge ${
                                    String(member.risk).toLowerCase()
                                  }`}
                                >
                                  {member.risk}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <EmptyState message="No members currently appear in the churn-risk list." />
                  )}
                </section>
              </>
            )}
          </>
        )}

        <footer>
          <span>WTF LIVEPULSE · INTERNAL OPERATIONS</span>

          <span>
            <Radio size={13} />
            REAL-TIME DATA STREAM
          </span>
        </footer>
      </main>
    </div>
  );
}

export default App;

const pool = require("../db/pool");
const { broadcast } = require("../websocket/hub");
let timer = null;
let speed = 1;

async function tick() {
  const gyms = await pool.query("SELECT id,name FROM gyms WHERE status='active'");
  if (!gyms.rowCount) return;
  const gym = gyms.rows[Math.floor(Math.random() * gyms.rowCount)];
  const open = await pool.query(
    "SELECT id,member_id FROM checkins WHERE gym_id=$1 AND checked_out IS NULL ORDER BY random() LIMIT 1",
    [gym.id]
  );
  if (open.rowCount && Math.random() < 0.55) {
    const session = open.rows[0];
    const result = await pool.query(
      "UPDATE checkins SET checked_out=NOW() WHERE id=$1 RETURNING *", [session.id]
    );
    broadcast("CHECKOUT_EVENT", { gym_id: gym.id, checkin: result.rows[0] });
  } else {
    const member = await pool.query(
      "SELECT id FROM members WHERE gym_id=$1 AND status='active' ORDER BY random() LIMIT 1",
      [gym.id]
    );
    if (!member.rowCount) return;
    const result = await pool.query(
      "INSERT INTO checkins(member_id,gym_id,checked_in) VALUES($1,$2,NOW()) RETURNING *",
      [member.rows[0].id, gym.id]
    );
    await pool.query("UPDATE members SET last_checkin_at=NOW() WHERE id=$1", [member.rows[0].id]);
    broadcast("CHECKIN_EVENT", { gym_id: gym.id, checkin: result.rows[0] });
  }
}

async function start(requestedSpeed = 1) {
  const nextSpeed = Number(requestedSpeed);
  if (![1,5,10].includes(nextSpeed)) throw new Error("Speed must be 1, 5, or 10");
  speed = nextSpeed;
  if (timer) clearInterval(timer);
  await pool.query("UPDATE simulator_state SET is_running=true,speed=$1,updated_at=NOW() WHERE id=1", [speed]);
  timer = setInterval(() => {
    for (let i=0; i<speed; i++) tick().catch(err => console.error("Simulator tick:", err.message));
  }, Number(process.env.SIMULATOR_INTERVAL_MS || 2000));
  return { status: "running", speed };
}

async function stop() {
  if (timer) clearInterval(timer);
  timer = null;
  await pool.query("UPDATE simulator_state SET is_running=false,updated_at=NOW() WHERE id=1");
  return { status: "stopped" };
}

async function reset() {
  await stop();
  return { status: "reset", speed: 1 };
}

module.exports = { start, stop, reset };

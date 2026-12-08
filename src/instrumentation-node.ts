import { runScheduled } from "./lib/scheduler";

if (process.env.NODE_ENV === "production" && !process.env.DISABLE_SCHEDULER) {
  const tick = () => runScheduled().catch((e) => console.error("scheduler", e));
  setTimeout(tick, 60_000);
  setInterval(tick, 10 * 60_000);
}

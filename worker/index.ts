import { frequent, hourly } from "./tasks";

/**
 * Entry point for `npm run worker` and the `worker` service in docker-compose.
 * The work itself lives in ./tasks so it can be tested without starting timers.
 */

const FIVE_MINUTES = 5 * 60_000;
const ONE_HOUR = 60 * 60_000;

async function run(name: string, task: () => Promise<void>) {
  try {
    await task();
  } catch (error) {
    // One failed pass must not end the process; the next tick tries again.
    console.error(`[worker] ${name} failed`, error);
  }
}

console.log("[worker] started");
await run("frequent", frequent);
await run("hourly", hourly);

setInterval(() => void run("frequent", frequent), FIVE_MINUTES);
setInterval(() => void run("hourly", hourly), ONE_HOUR);

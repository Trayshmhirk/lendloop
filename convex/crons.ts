import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Picks up notifications a crash or a deploy left waiting; normal delivery starts straight away.
crons.interval("deliver waiting notifications", { minutes: 5 }, internal.outbox.sweep, {});

export default crons;

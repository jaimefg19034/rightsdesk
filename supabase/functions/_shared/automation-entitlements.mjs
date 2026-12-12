/**
 * Validate the result returned by the transactional automation-usage RPC.
 * Quotas themselves are read and enforced only by Postgres; this module never
 * derives a plan from browser input or attempts to override a database denial.
 */
export function evaluateAutomationUsageReservation(result) {
  if (!result || typeof result !== "object" || result.ok !== true) {
    return {
      allowed: false,
      reason: "The database did not confirm an automation usage reservation"
    };
  }
  const alreadyReserved = result.already_reserved === true;
  const usage = {
    planKey: typeof result.plan_key === "string" ? result.plan_key : null,
    runsUsed: Number.isInteger(result.runs_used) ? result.runs_used : null,
    runsLimit: Number.isInteger(result.runs_limit) ? result.runs_limit : null,
    tasksUsed: Number.isInteger(result.tasks_used) ? result.tasks_used : null,
    tasksLimit: Number.isInteger(result.tasks_limit) ? result.tasks_limit : null,
    maxTasksPerRun: Number.isInteger(result.max_tasks_per_run) ? result.max_tasks_per_run : null,
    periodStart: typeof result.period_start === "string" ? result.period_start : null,
    periodEnd: typeof result.period_end === "string" ? result.period_end : null,
    alreadyReserved
  };
  if (!alreadyReserved && (!usage.planKey || usage.runsUsed === null || usage.tasksUsed === null)) {
    return {
      allowed: false,
      reason: "The database returned an incomplete automation usage reservation"
    };
  }
  return { allowed: true, code: alreadyReserved ? "already_reserved" : "reserved", usage };
}

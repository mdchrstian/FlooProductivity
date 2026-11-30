// Progress report for an Activity or one of its parts: share of its Tasks marked done.
export function progress(tasks: { status: string }[]) {
  const done = tasks.filter((t) => t.status === "done").length,
    total = tasks.length;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}

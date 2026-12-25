import { useEffect, useState } from "react";
import { hospitalDate } from "./demo";
import { hospitalLogin, loadManagementOverview } from "./hospital";

type OverviewState = Awaited<ReturnType<typeof loadManagementOverview>> | { kind: "loading" | "error" };

const signIn = import.meta.env.DEV ? "/staff-sign-in?next=admin" : hospitalLogin;

function Overview({ date }: { date: string }) {
  const [overview, setOverview] = useState<OverviewState>({ kind: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    loadManagementOverview(date, controller.signal).then(result => {
      if (!controller.signal.aborted) setOverview(result);
    }).catch(() => {
      if (!controller.signal.aborted) setOverview({ kind: "error" });
    });
    return () => controller.abort();
  }, [date]);

  if (overview.kind === "loading") return <p role="status">Loading hospital activity…</p>;
  if (overview.kind === "error") return <div role="alert" className="feedback error">Could not load hospital activity. Refresh to try again.</div>;
  if (overview.kind !== "ready") return <div className="notice" role="status">
    {overview.kind === "sign-in" ? "Sign in with a hospital Admin account to view this dashboard."
      : "This dashboard requires an Admin account with no branch filter."} <a href={signIn}>Admin sign-in</a>
  </div>;

  const data = overview.data;
  const statuses = Object.entries(data.appointments).sort(([a], [b]) => a.localeCompare(b));
  const total = statuses.reduce((sum, [, count]) => sum + count, 0);
  return <>
    <p className="muted admin-timezone">Hospital time zone · {data.timezone}</p>
    <div className="metrics">
      <div className="metric"><span>Appointments</span><strong>{total}</strong><small>Visit date · all statuses</small></div>
      <div className="metric"><span>Declined requests</span><strong>{data.declinedRequests}</strong><small>Requested for this date</small></div>
      <div className="metric"><span>Prescriptions</span><strong>{data.prescriptions}</strong><small>Issued on this date</small></div>
      <div className="metric"><span>Dispensed</span><strong>{data.dispensed}</strong><small>Dispensed on this date</small></div>
    </div>
    <div className="split">
      <section className="panel form-panel">
        <h2>Appointment sync</h2>
        <p>{data.awaitingSync} {data.awaitingSync === 1 ? "decision" : "decisions"} awaiting sync across all dates.</p>
      </section>
      <section className="panel">
        <div className="panel-head"><h2>Appointment statuses</h2></div>
        {total === 0 ? <div className="empty">No appointments on this date.</div> : <div className="table-wrap">
          <table>
            <thead><tr><th scope="col">Status</th><th scope="col">Appointments</th></tr></thead>
            <tbody>{statuses.map(([status, count]) =>
              <tr key={status}><th scope="row" className="admin-status">{status.replaceAll("_", " ")}</th><td>{count}</td></tr>)}</tbody>
          </table>
        </div>}
      </section>
    </div>
  </>;
}

export function AdminDashboard() {
  const [date, setDate] = useState(hospitalDate);
  const [revision, setRevision] = useState(0);
  return <main className="workspace">
    <header className="topbar admin-topbar"><a href="/">Back to front desk</a></header>
    <div className="content">
      <div className="heading"><h1>Management dashboard</h1></div>
      <div className="date-toolbar admin-date-toolbar">
        <label htmlFor="overview-date">Reporting date</label>
        <input id="overview-date" type="date" value={date} onChange={event => {
          if (event.target.value) setDate(event.target.value);
        }} />
        <button className="secondary" type="button" onClick={() => setRevision(value => value + 1)}>Refresh</button>
      </div>
      <Overview key={`${date}/${revision}`} date={date} />
    </div>
  </main>;
}

import { useState, type FormEvent } from "react";
import { hospitalDate } from "./demo";

const url: string | undefined = import.meta.env.VITE_SUPABASE_URL;
const publishableKey: string | undefined = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const remoteAppointmentsConfigured = Boolean(url && publishableKey);

type AppointmentRequest = {
  id: string;
  preferred_date: string;
  preferred_time: string;
  status: "pending" | "accepted" | "declined";
};

async function cloudRequest(path: string, token?: string, body?: object) {
  if (!url || !publishableKey) throw new Error("Remote requests are unavailable.");
  const response = await fetch(`${url}${path}`, {
    headers: {
      apikey: publishableKey,
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && { "Content-Type": "application/json" }),
    },
    ...(body && { method: "POST", body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    if (error?.code === "23505") throw new Error("You already requested this date and time.");
    throw new Error(response.status === 401
      ? "Check your sign-in details or sign in again."
      : "The request could not be completed.");
  }
  return response.status === 204 || (body && token) ? null : response.json();
}

const requestPath = "/rest/v1/oynx_appointment_requests";
const listPath = `${requestPath}?select=id,preferred_date,preferred_time,status&order=created_at.desc`;

export function RemoteAppointments() {
  const [token, setToken] = useState("");
  const [requests, setRequests] = useState<AppointmentRequest[]>([]);
  const [message, setMessage] = useState("");
  const [working, setWorking] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setMessage("");
    setWorking(true);
    try {
      let accessToken = token;
      if (accessToken) {
        await cloudRequest(requestPath, accessToken, {
          preferred_date: fields.get("date"), preferred_time: fields.get("time"),
        });
        setMessage("Request submitted. The hospital still needs to confirm the appointment.");
      } else {
        const session = await cloudRequest("/auth/v1/token?grant_type=password", undefined, {
          email: fields.get("email"), password: fields.get("password"),
        });
        accessToken = session.access_token;
        setToken(accessToken);
      }
      setRequests(await cloudRequest(listPath, accessToken));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The request could not be completed.");
    } finally {
      setWorking(false);
    }
  }

  return <main className="workspace">
    <div className="content">
      <section className="panel form-panel">
        <h1>Remote appointment requests</h1>
        <p>Development preview. Use a test account and synthetic data.</p>
        {!remoteAppointmentsConfigured ? <p>Remote requests are unavailable.</p> :
          <form key={token ? "request" : "sign-in"} onSubmit={submit}>
            {token ? <>
              <label>Preferred date<input name="date" type="date" min={hospitalDate()} required /></label>
              <label>Preferred time (Pakistan time)<input name="time" type="time" required /></label>
            </> : <>
              <label>Email<input name="email" type="email" autoComplete="username" required /></label>
              <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
            </>}
            <button className="primary" type="submit" disabled={working}>{token ? "Submit request" : "Sign in"}</button>
          </form>}
        <p role="status">{message}</p>
        {token && <>
          <h2>Your requests</h2>
          {requests.length ? <ul>{requests.map(item => <li key={item.id}>
            {item.preferred_date} at {item.preferred_time.slice(0, 5)} · {item.status}
          </li>)}</ul> : <p>No requests yet.</p>}
          <button className="secondary" disabled={working} onClick={() => {
            setToken(""); setRequests([]); setMessage("");
          }}>Sign out</button>
        </>}
        <a href="/">Back to front desk</a>
      </section>
    </div>
  </main>;
}

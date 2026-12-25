import { useState, type FormEvent } from "react";
import { hospitalDate } from "./demo";

export function StaffSignIn() {
  const admin = new URLSearchParams(location.search).get("next") === "admin";
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setNotice("");
    try {
      // Clear any old session so invalid credentials cannot reuse an earlier login.
      await fetch("/users/logout", { redirect: "manual", cache: "no-store" });
      const page = await fetch("/staff-login-token", { cache: "no-store" });
      if (!page.ok) throw new Error("The staff sign-in service is unavailable.");
      const document = new DOMParser().parseFromString(await page.text(), "text/html");
      const token = document.querySelector<HTMLInputElement>('input[name="_token"]')?.value;
      if (!token) throw new Error("Could not start a staff session.");
      const result = await fetch("/users/login", {
        method: "POST",
        body: new URLSearchParams({
          _token: token, login: String(data.get("login")), password: String(data.get("password")),
        }),
        redirect: "manual",
      });
      if (result.status === 429) throw new Error("Too many sign-in attempts. Wait a minute and try again.");
      const verificationPath = admin ? "/management/overview" : `/front-desk/snapshot?date=${hospitalDate()}`;
      const session = await fetch(verificationPath, {
        headers: { Accept: "application/json" }, cache: "no-store",
      });
      if (session.status === 403) {
        throw new Error(admin ? "The management dashboard requires an Admin account with no branch filter."
          : "This staff account does not have front desk access.");
      }
      if (session.status === 401) throw new Error("Sign-in failed. Check your login and password.");
      if (!session.ok) throw new Error("Could not verify the staff session. Try again.");
      location.assign(admin ? "/admin" : "/requests-review");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not sign in.");
    } finally {
      form.reset();
      setBusy(false);
    }
  }

  return <main className="workspace">
    <div className="content">
      <form className="panel form-panel" onSubmit={signIn}>
        <a href="/">Back to front desk</a>
        <h1>{admin ? "Admin sign-in" : "Staff sign-in"}</h1>
        <label htmlFor="staff-login">Login</label>
        <input id="staff-login" name="login" autoComplete="username" required />
        <label htmlFor="staff-password">Password</label>
        <input id="staff-password" name="password" type="password" autoComplete="current-password" required />
        <button className="primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        {notice && <p role="alert">{notice}</p>}
      </form>
    </div>
  </main>;
}

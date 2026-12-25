import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ZodError } from "zod";
import type { Appointment, AppointmentStatus, Snapshot } from "@oynx/contracts";
import { availableTimes, bookAppointment, cancelAppointment, hospitalDate, initialSnapshot, registerPatient } from "./demo";
import { bookHospitalAppointment, cancelHospitalAppointment, hospitalConnected, hospitalLogin, hospitalSlots, loadHospital, registerHospitalPatient, remoteAppointmentPortal } from "./hospital";
import { RescheduleAppointment } from "./RescheduleAppointment";
import { remoteAppointmentsConfigured } from "./RemoteAppointments";

type Screen = "Overview" | "Patients" | "Appointments" | "Doctors";
type StatusMessage = { kind: "success" | "error"; text: string };

const sections: Screen[] = ["Overview", "Patients", "Appointments", "Doctors"];
const statusLabel: Record<AppointmentStatus, string> = {
  scheduled: "Scheduled", arrived: "Arrived", in_consultation: "In consultation",
  completed: "Completed", cancelled: "Cancelled",
};

function errorMessage(error: unknown): string {
  if (error instanceof ZodError) return error.issues[0]?.message ?? "Please check the form.";
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

function AppointmentsTable({ appointments, snapshot, onCancel, onReschedule, actionsDisabled }: { appointments: Appointment[]; snapshot: Snapshot; onCancel?: (id: string) => void; onReschedule?: (appointment: Appointment) => void; actionsDisabled?: boolean }) {
  return <div className="table-wrap">
    <table>
      <thead><tr><th>Patient</th><th>Doctor</th><th>Time</th><th>Status</th>{onCancel && <th><span className="sr-only">Actions</span></th>}</tr></thead>
      <tbody>
        {appointments.length === 0 ? <tr><td colSpan={onCancel ? 5 : 4} className="empty">No appointments match this date.</td></tr> :
          appointments.map(a => {
            const patient = snapshot.patients.find(p => p.id === a.patientId);
            const doctor = snapshot.doctors.find(d => d.id === a.doctorId);
            return <tr key={a.id}>
              <td><strong>{patient?.name ?? "Unknown patient"}</strong><small>{patient?.mrn ?? ""}</small></td>
              <td>{doctor?.name ?? "Unknown doctor"}<small>{doctor?.department ?? ""}</small></td>
              <td>{a.time}</td><td><span className={`status status-${a.status}`}>{statusLabel[a.status]}</span></td>
              {onCancel && <td>{a.status === "scheduled" && <>
                {onReschedule && <button className="text-button" disabled={actionsDisabled} onClick={() => onReschedule(a)}>Reschedule</button>}
                <button className="text-button danger" disabled={actionsDisabled} onClick={() => onCancel(a.id)}>Cancel</button>
              </>}</td>}
            </tr>;
          })}
      </tbody>
    </table>
  </div>;
}

export function App() {
  const today = hospitalDate();
  const [snapshot, setSnapshot] = useState<Snapshot>(() => hospitalConnected
    ? { patients: [], doctors: [], appointments: [] } : initialSnapshot(today));
  const [screen, setScreen] = useState<Screen>("Overview");
  const [date, setDate] = useState(today);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<StatusMessage | null>(null);
  const [patientName, setPatientName] = useState("");
  const [phone, setPhone] = useState("");
  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [time, setTime] = useState("");
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [hospitalAvailability, setHospitalAvailability] = useState<Record<string, Awaited<ReturnType<typeof hospitalSlots>>>>({});
  const [readyDate, setReadyDate] = useState("");
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!hospitalConnected) return;
    let active = true;
    setReadyDate("");
    loadHospital(date).then(data => {
      if (active) {
        setSnapshot(data);
        setReadyDate(date);
      }
    }).catch(error => {
      if (active) setMessage({ kind: "error", text: errorMessage(error) });
    });
    return () => { active = false; };
  }, [date, revision]);

  useEffect(() => {
    if (!hospitalConnected || !doctorId || date !== readyDate) return;
    let active = true;
    hospitalSlots(doctorId, date).then(times => {
      if (active) setHospitalAvailability(current => ({ ...current, [doctorId]: times }));
    }).catch(error => {
      if (active) setMessage({ kind: "error", text: errorMessage(error) });
    });
    return () => { active = false; };
  }, [doctorId, date, readyDate, revision]);
  const appointments = useMemo(() => snapshot.appointments.filter(a => a.date === date).sort((a, b) => a.time.localeCompare(b.time)), [snapshot, date]);
  const slots = hospitalConnected ? (hospitalAvailability[doctorId] ?? []).map(slot => slot.start)
    : doctorId ? availableTimes(snapshot, doctorId, date) : [];
  const patients = useMemo(() => snapshot.patients.filter(p => `${p.name} ${p.mrn} ${p.phone}`.toLowerCase().includes(query.toLowerCase().trim())), [snapshot, query]);

  const navigate = (next: Screen) => { setScreen(next); setMessage(null); setCancelId(null); setRescheduling(null); };
  const register = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (hospitalConnected && (saving || date !== readyDate)) return;
    setSaving(true);
    try {
      const input = { name: patientName, phone };
      const result = hospitalConnected ? null : registerPatient(snapshot, input);
      const patient = result ? result.patient : await registerHospitalPatient(input);
      if (result) setSnapshot(result.snapshot);
      else setRevision(value => value + 1);
      setPatientId(patient.id);
      setPatientName(""); setPhone("");
      setMessage({ kind: "success", text: `Registered ${patient.name} · ${patient.mrn}` });
    } catch (error) { setMessage({ kind: "error", text: errorMessage(error) }); }
    finally { setSaving(false); }
  };
  const book = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (hospitalConnected && (saving || date !== readyDate)) return;
    setSaving(true);
    try {
      if (hospitalConnected) {
        const slot = hospitalAvailability[doctorId]?.find(item => item.start === time);
        if (!slot) throw new Error("Select an available time.");
        await bookHospitalAppointment(patientId, doctorId, date, time, slot.minutes);
        setHospitalAvailability({});
        setRevision(value => value + 1);
      } else {
        setSnapshot(bookAppointment(snapshot, { patientId, doctorId, date, time }, today).snapshot);
      }
      setTime("");
      setMessage({ kind: "success", text: `Appointment booked for ${formatDate(date)} at ${time}.` });
    } catch (error) { setMessage({ kind: "error", text: errorMessage(error) }); }
    finally { setSaving(false); }
  };
  const cancel = async () => {
    if (!cancelId || saving) return;
    setSaving(true);
    try {
      if (hospitalConnected) {
        await cancelHospitalAppointment(cancelId);
        setHospitalAvailability({});
        setRevision(value => value + 1);
      } else setSnapshot(cancelAppointment(snapshot, cancelId));
      setCancelId(null);
      setMessage({ kind: "success", text: "Appointment cancelled. The schedule is being refreshed." });
    } catch (error) { setMessage({ kind: "error", text: errorMessage(error) }); setCancelId(null); }
    finally { setSaving(false); }
  };
  const selectDate = (value: string) => { if (value) { setDate(value); setTime(""); setHospitalAvailability({}); setCancelId(null); setRescheduling(null); } };

  return <div className="shell">
    <aside className="sidebar">
      <a className="brand" href="#" onClick={e => { e.preventDefault(); navigate("Overview"); }}>
        <span className="brand-mark" aria-hidden="true">+</span><span>Oynx <b>Hospital</b><small>Front desk</small></span>
      </a>
      <nav aria-label="Primary navigation">{sections.map((section, index) => <button key={section} aria-current={screen === section ? "page" : undefined} className={screen === section ? "nav-item active" : "nav-item"} onClick={() => navigate(section)}>
        <span className="nav-symbol" aria-hidden="true">{["◫", "◉", "▦", "✚"][index]}</span>{section}
      </button>)}</nav>
      {hospitalConnected && <a className="nav-item" href="/requests-review">Review remote requests</a>}
      {hospitalConnected && <a className="nav-item" href="/admin">Management dashboard</a>}
      {remoteAppointmentsConfigured && <a className="nav-item" href={remoteAppointmentPortal}>Request an appointment</a>}
      <div className="sidebar-bottom"><span className="avatar">FD</span><div>Front desk<small>{hospitalConnected ? "ICTHospital" : "Demo workspace"}</small></div></div>
    </aside>
    <main className="workspace">
      <header className="topbar"><span>Hospital operations / {screen}</span>{hospitalConnected
        ? <a href={hospitalLogin}>ICTHospital staff sign-in</a>
        : <span className="demo-pill"><i/>Synthetic demo</span>}</header>
      <div className="content">
        <div className="heading"><div><p className="eyebrow">FRONT DESK</p><h1>{screen === "Overview" ? "Good to see you." : screen}</h1><p className="muted">{screen === "Overview" ? "Your hospital activity at a glance." : screen === "Patients" ? "Register and find patient records." : screen === "Appointments" ? "Manage the daily schedule and reserve a slot." : "Browse doctors and check availability."}</p></div>
          <button className="primary" onClick={() => navigate(screen === "Patients" ? "Appointments" : "Patients")}>{screen === "Patients" ? "Book appointment" : "+ Register patient"}</button></div>
        {hospitalConnected ? <div className="notice">ICTHospital development database. Use synthetic records only.</div> : <div className="notice"><strong>Demo mode</strong> — sample data resets on refresh.</div>}
        {message && <div role={message.kind === "error" ? "alert" : "status"} className={`feedback ${message.kind}`}>{message.text}<button aria-label="Dismiss message" onClick={() => setMessage(null)}>×</button></div>}
        {(screen === "Overview" || screen === "Appointments" || screen === "Doctors") && <div className="date-toolbar"><label htmlFor="date">Schedule date</label><input id="date" type="date" value={date} min={screen === "Appointments" ? today : undefined} onChange={e => selectDate(e.target.value)} /></div>}
        {screen === "Overview" && <>
          <div className="metrics">
            <div className="metric"><span>Registered patients</span><strong>{snapshot.patients.length}</strong><small>{hospitalConnected ? "Local directory" : "Demo directory"}</small></div>
            <div className="metric"><span>Appointments</span><strong>{appointments.length}</strong><small>{formatDate(date)}</small></div>
            <div className="metric"><span>Awaiting visit</span><strong>{appointments.filter(a => a.status === "scheduled" || a.status === "arrived").length}</strong><small>Scheduled and arrived</small></div>
            <div className="metric"><span>Completed</span><strong>{appointments.filter(a => a.status === "completed").length}</strong><small>Selected date</small></div>
          </div>
          <section className="panel"><div className="panel-head"><div><h2>Daily appointments</h2><p>{formatDate(date)}</p></div><button className="secondary" onClick={() => navigate("Appointments")}>Manage appointments</button></div><AppointmentsTable snapshot={snapshot} appointments={appointments} /></section>
        </>}
        {screen === "Patients" && <div className="split">
          <section className="panel form-panel"><h2>Patient registration</h2><p>Create a synthetic patient to test booking.</p>
            <form onSubmit={register}><label htmlFor="patientName">Patient name</label><input id="patientName" required minLength={2} maxLength={100} value={patientName} onChange={e => setPatientName(e.target.value)} placeholder="Sample patient name" />
            <label htmlFor="phone">Phone (optional)</label><input id="phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Test number only" maxLength={30} />
            <button className="primary" type="submit" disabled={saving || (hospitalConnected && date !== readyDate)}>Register patient</button></form>
          </section>
          <section className="panel"><div className="panel-head"><div><h2>Patient directory</h2><p>{patients.length} sample records</p></div><input aria-label="Search patients" className="search" placeholder="Search patients" value={query} onChange={e => setQuery(e.target.value)}/></div>
            <div className="table-wrap"><table><thead><tr><th>Patient</th><th>MRN</th><th>Action</th></tr></thead><tbody>{patients.length ? patients.map(p => <tr key={p.id}><td><strong>{p.name}</strong></td><td>{p.mrn}</td><td><button className="text-button" onClick={() => { setPatientId(p.id); navigate("Appointments"); }}>Book</button></td></tr>) : <tr><td colSpan={3} className="empty">No matching patients.</td></tr>}</tbody></table></div>
          </section>
        </div>}
        {screen === "Appointments" && <div className="split">
          <section className="panel form-panel"><h2>New appointment</h2><p>Select an available slot.</p><form onSubmit={book}>
            <label htmlFor="patient">Patient</label><select id="patient" required value={patientId} onChange={e => setPatientId(e.target.value)}><option value="">Select patient</option>{snapshot.patients.map(p => <option key={p.id} value={p.id}>{p.name} · {p.mrn}</option>)}</select>
            <label htmlFor="doctor">Doctor</label><select id="doctor" required value={doctorId} onChange={e => { setDoctorId(e.target.value); setTime(""); }}><option value="">Select doctor</option>{snapshot.doctors.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
            <label htmlFor="slot">Available time</label><select id="slot" required value={time} disabled={!doctorId || slots.length === 0} onChange={e => setTime(e.target.value)}><option value="">{!doctorId ? "Choose a doctor first" : slots.length ? "Choose a slot" : "No slots available"}</option>{slots.map(t => <option key={t}>{t}</option>)}</select>
            <button className="primary" type="submit" disabled={!patientId || !doctorId || !time || saving}>{hospitalConnected ? "Confirm booking" : "Confirm demo booking"}</button></form>
          </section>
          <section className="panel"><div className="panel-head"><div><h2>Appointments</h2><p>{appointments.length} for {formatDate(date)}</p></div></div>
            {rescheduling && <RescheduleAppointment key={rescheduling.id} appointment={rescheduling}
              patientName={snapshot.patients.find(patient => patient.id === rescheduling.patientId)?.name}
              onClose={() => setRescheduling(null)} onSaved={(newDate, start) => {
                selectDate(newDate);
                setRevision(value => value + 1);
                setMessage({ kind: "success", text: `Appointment moved to ${formatDate(newDate)} at ${start}.` });
              }} />}
            {cancelId && <div className="confirm" role="group" aria-label="Confirm cancellation"><span>Cancel this scheduled appointment?</span><button className="secondary" disabled={saving} onClick={() => setCancelId(null)}>Keep it</button><button className="danger-button" disabled={saving} onClick={cancel}>Confirm cancel</button></div>}
            <AppointmentsTable snapshot={snapshot} appointments={appointments} actionsDisabled={saving || !!rescheduling || (hospitalConnected && date !== readyDate)}
              onCancel={setCancelId} onReschedule={hospitalConnected ? appointment => {
                setCancelId(null);
                setRescheduling(appointment);
              } : undefined}/></section>
        </div>}
        {screen === "Doctors" && <section className="doctor-grid">{snapshot.doctors.map(d => {
          const free = hospitalConnected ? [] : availableTimes(snapshot, d.id, date);
          return <article key={d.id} className="panel doctor-card"><span className="doctor-avatar">{d.name.replace("Dr. ", "").slice(0, 1)}</span><h2>{d.name}</h2><p>{d.department}</p>{!hospitalConnected && <><div className="slot-summary"><strong>{free.length}</strong> free demo slots</div><div className="slot-list">{free.slice(0, 6).map(t => <span key={t}>{t}</span>)}</div></>}<button className="secondary" onClick={() => { setDoctorId(d.id); setTime(""); navigate("Appointments"); }}>{hospitalConnected ? "View availability" : "Book with doctor"}</button></article>;
        })}</section>}
        <footer>Oynx Interactive · Development preview</footer>
      </div>
    </main>
  </div>;
}

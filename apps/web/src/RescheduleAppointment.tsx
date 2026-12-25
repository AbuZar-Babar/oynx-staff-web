import { useEffect, useState, type FormEvent } from "react";
import type { Appointment } from "@oynx/contracts";
import { hospitalDate } from "./demo";
import { hospitalSlots, rescheduleHospitalAppointment } from "./hospital";

export function RescheduleAppointment({ appointment, patientName, onSaved, onClose }: {
  appointment: Appointment;
  patientName?: string;
  onSaved: (date: string, start: string) => void;
  onClose: () => void;
}) {
  const today = hospitalDate();
  const lastDay = new Date(`${today}T00:00:00Z`);
  lastDay.setUTCDate(lastDay.getUTCDate() + 90);
  const maxDate = lastDay.toISOString().slice(0, 10);
  const [date, setDate] = useState(appointment.date < today ? today : appointment.date);
  const [start, setStart] = useState("");
  const [slots, setSlots] = useState<Awaited<ReturnType<typeof hospitalSlots>>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const validDate = date >= today && date <= maxDate;

  useEffect(() => {
    if (!validDate) return;
    let active = true;
    hospitalSlots(appointment.doctorId, date).then(result => {
      if (active) setSlots(result);
    }).catch((error: unknown) => {
      if (active) setError(error instanceof Error ? error.message : "Could not load available times.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [appointment.doctorId, date, revision, validDate]);

  function refreshSlots(nextDate: string) {
    setDate(nextDate);
    setStart("");
    setSlots([]);
    setError("");
    setLoading(nextDate >= today && nextDate <= maxDate);
    setRevision(value => value + 1);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || loading || !validDate || !slots.some(slot => slot.start === start)) return;
    setSaving(true);
    setError("");
    try {
      await rescheduleHospitalAppointment(appointment.id, date, start);
      onSaved(date, start);
    } catch (error) {
      setSlots([]);
      setStart("");
      setError(error instanceof Error ? error.message : "Could not reschedule the appointment.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="form-panel" aria-labelledby="move-title">
    <h3 id="move-title">Reschedule {patientName ? `for ${patientName}` : "appointment"}</h3>
    <p>Current visit · {appointment.date} at {appointment.time}. Choose a new time with the same doctor.</p>
    <form onSubmit={save}>
      <label htmlFor="move-date">New date</label>
      <input id="move-date" type="date" min={today} max={maxDate} value={date} required
        disabled={saving} onChange={event => refreshSlots(event.target.value)} />
      <label htmlFor="move-start">New time (Pakistan time)</label>
      <select id="move-start" value={start} disabled={saving || loading || !slots.length} required
        onChange={event => setStart(event.target.value)}>
        <option value="">{loading ? "Checking availability…" : slots.length ? "Select a time" : "No times to select"}</option>
        {slots.map(slot => <option key={slot.start}>{slot.start}</option>)}
      </select>
      {error && <div role="alert" className="feedback error">{error}</div>}
      {!loading && validDate && (error || !slots.length) &&
        <button type="button" className="secondary" disabled={saving} onClick={() => refreshSlots(date)}>Refresh available times</button>}
      <div className="confirm">
        <button type="button" className="secondary" disabled={saving} onClick={onClose}>Keep current time</button>
        <button className="primary" type="submit" disabled={!start || loading || saving}>{saving ? "Saving…" : "Confirm new time"}</button>
      </div>
    </form>
  </section>;
}

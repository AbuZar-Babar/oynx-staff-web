import { useEffect, useState, type FormEvent } from "react";
import type { Snapshot } from "@oynx/contracts";
import { hospitalDate } from "./demo";
import { approveRemoteRequest, declineRemoteRequest, linkVerifiedPatient, hospitalLogin, loadHospital, loadRemoteRequests, type RemoteRequest } from "./hospital";

type QueueRequest = RemoteRequest & { notes?: string | null };

export function RequestQueue() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [requests, setRequests] = useState<QueueRequest[]>([]);
  const [selected, setSelected] = useState("");
  const [patient, setPatient] = useState("");
  const [doctor, setDoctor] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDecline, setConfirmDecline] = useState(false);
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const chosen = requests.find(item => item.id === selected);
  const [verified, setVerified] = useState(false);
  const preferredDoctor = chosen?.preferred_doctor_id;
  const requestedDoctor = preferredDoctor && snapshot?.doctors.find(item => item.id === preferredDoctor);
  const doctorForApproval = preferredDoctor ? requestedDoctor && requestedDoctor.id : doctor;
  const chosenNotes = typeof chosen?.notes === "string" ? chosen.notes.trim() : "";

  useEffect(() => {
    let active = true;
    Promise.all([loadHospital(hospitalDate()), loadRemoteRequests()])
      .then(([records, queue]) => {
        if (!active) return;
        setSnapshot(records);
        setRequests(queue);
      }).catch((error: unknown) => {
        if (active) {
          setSnapshot(null);
          setRequests([]);
          setNotice(error instanceof Error ? error.message : "Could not load requests.");
        }
      }).finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [revision]);

  async function link() {
    if (!verified || !chosen || !patient || chosen.linkedPatientId || saving) return;
    setSaving(true);
    try {
      const { patientId } = await linkVerifiedPatient(chosen.id, patient);
      setRequests(current => current.map(item => item.id === chosen.id
        ? { ...item, linkedPatientId: patientId } : item));
      setNotice(chosen.preferred_doctor_id ? "Patient record linked. Review the requested doctor before approving."
        : "Patient record linked. Choose a doctor to book the visit.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not link patient.");
    } finally {
      setVerified(false);
      setSaving(false);
    }
  }

  async function approve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!chosen || !patient || chosen.linkedPatientId !== patient || !doctorForApproval || saving || confirmDecline) return;
    setSaving(true);
    setNotice("");
    try {
      const booking = await approveRemoteRequest(chosen.id, patient, doctorForApproval);
      setRequests(current => current.filter(item => item.id !== chosen.id));
      setSelected("");
      setPatient("");
      setDoctor("");
      setNotice(`Appointment ${booking.appointmentId} booked. The requester can see the confirmation.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Approval failed. Try again.");
    } finally {
      setSaving(false);
    }
  }

  async function decline() {
    if (!chosen || !confirmDecline || saving) return;
    setSaving(true);
    setNotice("");
    try {
      await declineRemoteRequest(chosen.id);
      setRequests(current => current.filter(item => item.id !== chosen.id));
      setSelected("");
      setPatient("");
      setDoctor("");
      setVerified(false);
      setNotice("Request declined. The requester can see the decision.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not decline the request.");
    } finally {
      setConfirmDecline(false);
      setSaving(false);
    }
  }

  return <main className="workspace">
    <div className="content">
      <section className="panel form-panel">
        <a href="/">Back to front desk</a>
        <h1>Remote appointment requests</h1>
        <p>Link a verified hospital patient record before approval, or decline the request.</p>
        <a href={hospitalLogin}>ICTHospital staff sign-in</a>
        <p role="status">{loading ? "Loading requests…" : notice}</p>
        <button className="secondary" disabled={loading || saving} onClick={() => {
          setSelected("");
          setConfirmDecline(false);
          setPatient("");
          setDoctor("");
          setVerified(false);
          setLoading(true);
          setNotice("");
          setRevision(value => value + 1);
        }}>Refresh queue</button>
        {!loading && snapshot && (requests.length === 0 ? <p>No pending requests.</p> :
          <form onSubmit={approve}>
            <label htmlFor="request-id">Request</label>
            <select id="request-id" value={selected} required disabled={saving} onChange={event => {
              setSelected(event.target.value);
              setConfirmDecline(false);
              setPatient(requests.find(item => item.id === event.target.value)?.linkedPatientId ?? "");
              setVerified(false);
              setDoctor("");
            }}>
              <option value="">Select a request</option>
              {requests.map(item => <option key={item.id} value={item.id}>
                {item.requester_email} · {item.preferred_date} at {item.preferred_time}
              </option>)}
            </select>
            {chosenNotes ? <div role="note" aria-label="Reason / notes">
              <strong>Reason / notes:</strong>
              <p>{chosenNotes}</p>
            </div> : null}
            <label htmlFor="request-patient">Patient</label>
            <select id="request-patient" value={patient} required disabled={!chosen || saving || !!chosen.linkedPatientId} onChange={event => { setPatient(event.target.value); setVerified(false); }}>
              <option value="">Select the matching patient</option>
              {snapshot.patients.map(item => <option key={item.id} value={item.id}>{item.name} · {item.mrn}</option>)}
            </select>
            {chosen && patient && !chosen.linkedPatientId && <>
              <label>
                <input type="checkbox" checked={verified} disabled={saving} onChange={e => setVerified(e.target.checked)} />
                I verified this person’s identity in person and checked the selected hospital record.
              </label>
              <button type="button" className="secondary" disabled={saving || !verified} onClick={link}>Link verified patient</button>
            </>}
            {preferredDoctor ? <p><strong>Requested doctor</strong><br />
              {requestedDoctor ? requestedDoctor.name : "This doctor is unavailable to the desk. Contact the patient or decline the request."}
            </p> : <>
              <label htmlFor="request-doctor">Doctor</label>
              <select id="request-doctor" value={doctor} required disabled={!chosen || saving} onChange={event => setDoctor(event.target.value)}>
                <option value="">Select a doctor</option>
                {snapshot.doctors.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </>}
            <button className="primary" type="submit" disabled={!chosen || !patient || chosen.linkedPatientId !== patient || !doctorForApproval || saving || confirmDecline}>
              Approve and book
            </button>
            {chosen && (confirmDecline
              ? <div className="confirm" role="group" aria-label="Confirm request decline">
                  <span>Decline the request for {chosen.preferred_date} at {chosen.preferred_time}?</span>
                  <button type="button" className="secondary" disabled={saving} onClick={() => setConfirmDecline(false)}>Keep pending</button>
                  <button type="button" className="danger-button" disabled={saving} onClick={decline}>{saving ? "Declining…" : "Confirm decline"}</button>
                </div>
              : <button type="button" className="secondary" disabled={saving} onClick={() => setConfirmDecline(true)}>Decline request</button>)}
          </form>)}
      </section>
    </div>
  </main>;
}

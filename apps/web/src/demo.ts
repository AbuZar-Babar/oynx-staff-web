import { bookAppointmentSchema, registerPatientSchema, type Appointment, type BookAppointment, type Patient, type RegisterPatient, type Snapshot } from "@oynx/contracts";

export function hospitalDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const find = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? "";
  return `${find("year")}-${find("month")}-${find("day")}`;
}

export const SLOT_TIMES = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "14:00", "14:30", "15:00", "15:30"] as const;

export function initialSnapshot(date = hospitalDate()): Snapshot {
  return {
    patients: [
      { id: "p-1", mrn: "DEMO-001", name: "Sample Patient A", phone: "" },
      { id: "p-2", mrn: "DEMO-002", name: "Sample Patient B", phone: "" },
      { id: "p-3", mrn: "DEMO-003", name: "Sample Patient C", phone: "" },
    ],
    doctors: [
      { id: "d-1", name: "Dr. Amina (Demo)", department: "General Medicine" },
      { id: "d-2", name: "Dr. Ali (Demo)", department: "Pediatrics" },
      { id: "d-3", name: "Dr. Sara (Demo)", department: "Orthopedics" },
    ],
    appointments: [
      { id: "a-1", patientId: "p-1", doctorId: "d-1", date, time: "09:00", status: "completed" },
      { id: "a-2", patientId: "p-2", doctorId: "d-2", date, time: "10:00", status: "scheduled" },
      { id: "a-3", patientId: "p-3", doctorId: "d-1", date, time: "10:30", status: "arrived" },
    ],
  };
}

export function registerPatient(snapshot: Snapshot, input: RegisterPatient): { snapshot: Snapshot; patient: Patient } {
  const data = registerPatientSchema.parse(input);
  const patient: Patient = {
    id: crypto.randomUUID(),
    mrn: `DEMO-${String(snapshot.patients.length + 1).padStart(3, "0")}`,
    ...data,
  };
  return { patient, snapshot: { ...snapshot, patients: [...snapshot.patients, patient] } };
}

export function availableTimes(snapshot: Snapshot, doctorId: string, date: string): string[] {
  const occupied = new Set(snapshot.appointments.filter(a => a.doctorId === doctorId && a.date === date && a.status !== "cancelled").map(a => a.time));
  return SLOT_TIMES.filter(time => !occupied.has(time));
}

export function bookAppointment(snapshot: Snapshot, input: BookAppointment, today = hospitalDate()): { snapshot: Snapshot; appointment: Appointment } {
  const data = bookAppointmentSchema.parse(input);
  if (!snapshot.patients.some(p => p.id === data.patientId)) throw new Error("The patient no longer exists.");
  if (!snapshot.doctors.some(d => d.id === data.doctorId)) throw new Error("The doctor no longer exists.");
  if (data.date < today) throw new Error("Select today or a future date.");
  if (!availableTimes(snapshot, data.doctorId, data.date).includes(data.time)) throw new Error("That time is no longer available. Select another time.");
  const appointment: Appointment = { ...data, id: crypto.randomUUID(), status: "scheduled" };
  return { appointment, snapshot: { ...snapshot, appointments: [...snapshot.appointments, appointment] } };
}

export function cancelAppointment(snapshot: Snapshot, id: string): Snapshot {
  const existing = snapshot.appointments.find(a => a.id === id);
  if (!existing || existing.status !== "scheduled") throw new Error("Only a scheduled appointment can be cancelled.");
  return { ...snapshot, appointments: snapshot.appointments.map(a => a.id === id ? { ...a, status: "cancelled" } : a) };
}

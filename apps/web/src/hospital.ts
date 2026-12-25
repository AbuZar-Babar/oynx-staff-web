import { z } from "zod";
import { appointmentSchema, doctorSchema, patientSchema } from "@oynx/contracts";

export const hospitalConnected = import.meta.env.VITE_HOSPITAL_LOCAL === "true";
export const hospitalLogin = import.meta.env.DEV ? "/staff-sign-in" : "http://127.0.0.1:8000/";
export const remoteAppointmentPortal = "https://oynx-hospital-backend-dev.onrender.com/remote-appointments";

const remoteRequestSchema = z.object({
  id: z.uuid(),
  requester_email: z.string(),
  preferred_doctor_id: z.string().regex(/^[1-9]\d*$/).nullable().optional(),
  linkedPatientId: z.string().nullable().optional(),
  preferred_date: z.iso.date(),
  preferred_time: z.string(),
  status: z.enum(["pending", "accepted", "declined", "cancelled"]),
  notes: z.string().nullable().optional(),
});
export type RemoteRequest = z.infer<typeof remoteRequestSchema>;

const snapshotSchema = z.object({
  patients: z.array(patientSchema),
  doctors: z.array(doctorSchema),
  appointments: z.array(appointmentSchema),
  csrf: z.string(),
});

let csrf = "";

async function request(path: string, data?: object) {
  const response = await fetch(`/front-desk/${path}`, {
    headers: {
      Accept: "application/json",
      ...(data && { "Content-Type": "application/json", "X-CSRF-TOKEN": csrf }),
    },
    ...(data && { method: "POST", body: JSON.stringify(data) }),
  });
  if (response.status === 401 || response.status === 419) {
    throw new Error("Sign in to ICTHospital, then reload this page.");
  }
  if (response.status === 403) {
    throw new Error("Your staff account does not have permission for this action.");
  }
  if (response.status === 503) {
    throw new Error("The hospital service could not confirm this action. Refresh and check the current status before retrying.");
  }
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.message ?? `ICTHospital returned HTTP ${response.status}.`);
  }
  return response.status === 204 ? null : response.json();
}

export async function loadHospital(date: string) {
  const { csrf: token, ...snapshot } = snapshotSchema.parse(await request(`snapshot?date=${encodeURIComponent(date)}`));
  csrf = token;
  return snapshot;
}

export async function hospitalSlots(doctor: string, date: string) {
  const params = new URLSearchParams({ doctor, date });
  return z.array(z.object({ start: z.string(), minutes: z.number() })).parse(await request(`slots?${params}`));
}

export async function registerHospitalPatient(data: { name: string; phone: string }) {
  return patientSchema.parse(await request("patients", data));
}

export async function bookHospitalAppointment(patient: string, doctor: string, date: string, start: string, minutes: number) {
  await request("appointments", { patient, doctor, date, start, minutes, status: "scheduled" });
}

export async function cancelHospitalAppointment(id: string) {
  await request(`appointments/${encodeURIComponent(id)}/cancel`, {});
}

export async function rescheduleHospitalAppointment(id: string, date: string, start: string) {
  await request(`appointments/${encodeURIComponent(id)}/reschedule`, { date, start });
}

export async function declineRemoteRequest(id: string) {
  return z.object({ status: z.literal("declined") }).parse(await request(
    `remote-requests/${encodeURIComponent(id)}/decline`, {},
  ));
}

export async function loadRemoteRequests() {
  return z.array(remoteRequestSchema).parse(await request("remote-requests"));
}

export async function approveRemoteRequest(id: string, patient: string, doctor: string) {
  return z.object({ appointmentId: z.string() }).parse(await request(
    `remote-requests/${encodeURIComponent(id)}/approve`, { patient, doctor },
  ));
}

export async function linkVerifiedPatient(requestId: string, patient: string) {
  return z.object({ patientId: z.string() }).parse(await request(
    `remote-requests/${encodeURIComponent(requestId)}/link`, { patient, verified_in_person: true },
  ));
}

const managementOverviewSchema = z.object({
  date: z.iso.date(),
  timezone: z.string().min(1),
  appointments: z.record(z.string(), z.number().int().nonnegative()),
  prescriptions: z.number().int().nonnegative(),
  dispensed: z.number().int().nonnegative(),
  declinedRequests: z.number().int().nonnegative(),
  awaitingSync: z.number().int().nonnegative(),
});

export async function loadManagementOverview(date: string, signal: AbortSignal) {
  const response = await fetch(`/management/overview?date=${encodeURIComponent(date)}`, {
    headers: { Accept: "application/json" }, cache: "no-store", signal,
  });
  if (response.status === 401) return { kind: "sign-in" } as const;
  if (response.status === 403) return { kind: "forbidden" } as const;
  if (!response.ok) throw new Error("Could not load hospital activity.");
  const data = managementOverviewSchema.parse(await response.json());
  if (data.date !== date) throw new Error("The hospital returned activity for a different date.");
  return { kind: "ready", data } as const;
}

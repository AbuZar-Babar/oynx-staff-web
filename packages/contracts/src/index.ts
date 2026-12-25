import { z } from "zod";

export const patientSchema = z.object({
  id: z.string().min(1),
  mrn: z.string().min(1),
  name: z.string().min(1),
  phone: z.string(),
});
export type Patient = z.infer<typeof patientSchema>;

export const registerPatientSchema = z.object({
  name: z.string().trim().min(2, "Enter a name with at least two characters.").max(100),
  phone: z.string().trim().max(30).regex(/^[\d+() -]*$/, "Enter a valid phone number."),
});
export type RegisterPatient = z.infer<typeof registerPatientSchema>;

export const doctorSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  department: z.string().min(1),
});
export type Doctor = z.infer<typeof doctorSchema>;

export const appointmentStatusSchema = z.enum(["scheduled", "arrived", "in_consultation", "completed", "cancelled"]);
export type AppointmentStatus = z.infer<typeof appointmentStatusSchema>;

const dateSchema = z.iso.date();
const timeSchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, "Select a valid time.");

export const appointmentSchema = z.object({
  id: z.string(),
  patientId: z.string().min(1),
  doctorId: z.string().min(1),
  date: dateSchema,
  time: timeSchema,
  status: appointmentStatusSchema,
});
export type Appointment = z.infer<typeof appointmentSchema>;

export const bookAppointmentSchema = appointmentSchema.pick({ patientId: true, doctorId: true, date: true, time: true });
export type BookAppointment = z.infer<typeof bookAppointmentSchema>;

export interface Snapshot {
  patients: Patient[];
  doctors: Doctor[];
  appointments: Appointment[];
}

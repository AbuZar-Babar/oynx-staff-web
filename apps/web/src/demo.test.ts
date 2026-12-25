import { describe, expect, it } from "vitest";
import { availableTimes, bookAppointment, cancelAppointment, hospitalDate, initialSnapshot, registerPatient } from "./demo";

const date = "2026-12-22";
describe("front-desk demo flow", () => {
  it("registers a new patient without mutating the original snapshot", () => {
    const initial = initialSnapshot(date);
    const result = registerPatient(initial, { name: "Sample Test", phone: "" });
    expect(result.snapshot.patients).toHaveLength(4);
    expect(initial.patients).toHaveLength(3);
    expect(result.patient.mrn).toBe("DEMO-004");
  });
  it("rejects an invalid patient name", () => {
    expect(() => registerPatient(initialSnapshot(date), { name: " ", phone: "" })).toThrow();
  });
  it("books a new patient and prevents a second booking in the same slot", () => {
    const result = registerPatient(initialSnapshot(date), { name: "Sample Test", phone: "" });
    const booking = { patientId: result.patient.id, doctorId: "d-1", date, time: "11:30" };
    const booked = bookAppointment(result.snapshot, booking, date);
    expect(availableTimes(booked.snapshot, "d-1", date)).not.toContain("11:30");
    expect(() => bookAppointment(booked.snapshot, booking, date)).toThrow("no longer available");
    expect(availableTimes(booked.snapshot, "d-2", date)).toContain("11:30");
  });
  it("frees a scheduled slot after cancellation without deleting history", () => {
    const initial = initialSnapshot(date);
    const cancelled = cancelAppointment(initial, "a-2");
    expect(cancelled.appointments.find(a => a.id === "a-2")?.status).toBe("cancelled");
    expect(availableTimes(cancelled, "d-2", date)).toContain("10:00");
  });
  it("rejects past dates and unknown patient IDs", () => {
    const initial = initialSnapshot(date);
    expect(() => bookAppointment(initial, { patientId: "p-1", doctorId: "d-1", date: "2026-12-21", time: "11:00" }, date)).toThrow("future date");
    expect(() => bookAppointment(initial, { patientId: "missing", doctorId: "d-1", date, time: "11:00" }, date)).toThrow("patient no longer exists");
  });
  it("uses the hospital's local calendar date", () => {
    expect(hospitalDate(new Date("2026-12-21T20:00:00Z"))).toBe("2026-12-22");
  });
});

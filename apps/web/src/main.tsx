import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AdminDashboard } from "./AdminDashboard";
import { App } from "./App";
import { hospitalConnected } from "./hospital";
import { RemoteAppointments } from "./RemoteAppointments";
import { RequestQueue } from "./RequestQueue";
import { StaffSignIn } from "./StaffSignIn";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Application root is missing.");
const pages = new Map([["/remote-appointments", RemoteAppointments], ["/requests-review", RequestQueue]]);
if (hospitalConnected) pages.set("/admin", AdminDashboard);
if (import.meta.env.DEV) pages.set("/staff-sign-in", StaffSignIn);
const Page = pages.get(location.pathname) ?? App;
createRoot(root).render(<StrictMode><Page /></StrictMode>);

import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const target = env.HOSPITAL_PROXY_TARGET || "http://127.0.0.1:8000";
  const hospital = { target, changeOrigin: true };
  return {
    plugins: [react()],
    server: {
      proxy: {
        "/front-desk": hospital,
        "/management/overview": hospital,
        "/staff-login-token": { ...hospital, rewrite: () => "/" },
        "/users/login": hospital,
        "/users/logout": hospital,
      },
    },
  };
});

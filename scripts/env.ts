// Loads .env when it exists. On the VPS the env vars may come from the process instead.
try {
  process.loadEnvFile?.();
} catch {}

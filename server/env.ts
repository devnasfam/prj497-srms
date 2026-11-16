/** Local runs only (dev server and scripts): read .env if there is one. Vercel supplies its own environment. */
export function loadLocalEnv(): void {
  try {
    process.loadEnvFile();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

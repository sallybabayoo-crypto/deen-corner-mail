import { defineConfig, loadEnv, mergeConfig } from 'vite';
import base from './vite.config';
import { devApi } from './dev/dev-api';

// Local preview only: `npm run dev`. Loads .env secrets into the local server and adds
// the /api router + Paystack simulator. Never used by Netlify.
export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''), { ...process.env });
  return mergeConfig(base, { plugins: [devApi()] });
});

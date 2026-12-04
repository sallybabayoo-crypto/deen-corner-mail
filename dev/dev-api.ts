import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { paystackSimulator } from './paystack-simulator';

// LOCAL PREVIEW ONLY. Runs the real files in netlify/functions inside the Vite dev server,
// routed by each function's exported `config.path`, exactly like Netlify does in production.
export function devApi(): Plugin {
  return {
    name: 'dcm-dev-api',
    configureServer(server: ViteDevServer) {
      const port = server.config.server.port ?? 5173;
      const origin = `http://localhost:${port}`;
      process.env.PUBLIC_SITE_URL ||= origin;
      if (process.env.PAYSTACK_SIMULATOR === 'true') {
        process.env.PAYSTACK_API_BASE = `${origin}/__paystack-sim/api`;
        process.env.PAYSTACK_SECRET_KEY = 'sk_test_local_simulator';
        process.env.PAYSTACK_WEBHOOK_SECRET = 'whsec_local_simulator';
        server.middlewares.use(paystackSimulator(origin));
        console.log('\n  ⚠  Paystack SIMULATOR active — local preview only, no real payments.\n');
      }
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        if (!req.url?.startsWith('/api/')) return next();
        try {
          const dir = join(process.cwd(), 'netlify/functions');
          const url = new URL(req.url, origin);
          for (const f of readdirSync(dir).filter(f => /\.m?ts$/.test(f))) {
            const mod = await server.ssrLoadModule(join(dir, f));
            const paths: string[] = [].concat(mod.config?.path ?? []);
            if (!paths.some(p => new URLPattern({ pathname: p }).test({ pathname: url.pathname }))) continue;
            const chunks: Buffer[] = [];
            for await (const c of req) chunks.push(c as Buffer);
            const headers = new Headers();
            for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
            const request = new Request(url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method!) ? undefined : Buffer.concat(chunks) });
            const response: Response = await mod.default(request, {});
            res.statusCode = response.status;
            response.headers.forEach((v, k) => res.setHeader(k, v));
            res.end(Buffer.from(await response.arrayBuffer()));
            return;
          }
          res.statusCode = 404; res.end(JSON.stringify({ error: 'No function for ' + url.pathname }));
        } catch (e: any) {
          if (e?.code === 'ECONNRESET') return; // browser aborted the request
          console.error(e); res.statusCode = 500; res.end(JSON.stringify({ error: e.message }));
        }
      });
    },
  };
}

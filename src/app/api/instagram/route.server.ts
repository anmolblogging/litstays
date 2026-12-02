import { instagramResponse } from '../../../../server/instagram';

// Built only on Vercel (see pageExtensions in next.config.ts); scripts/serve.mjs serves it elsewhere.
export const dynamic = 'force-dynamic';

export function GET() {
  return instagramResponse();
}

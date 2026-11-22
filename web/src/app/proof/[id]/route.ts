import { connection } from 'next/server';
import { readProof } from '@/lib/proof';

/** Serves a price-report screenshot. Only ids created by saveProof are readable. */
export async function GET(_req: Request, ctx: RouteContext<'/proof/[id]'>) {
  await connection();
  const { id } = await ctx.params;
  const proof = readProof(id);
  if (!proof) return new Response('Not found', { status: 404 });
  return new Response(Buffer.from(proof.bytes), {
    headers: {
      'Content-Type': proof.contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    },
  });
}

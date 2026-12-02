import type { AnnexKey } from "@/lib/cahier";
import { saveAnnex } from "../../actions";

/**
 * Saves an annex at a fixed URL. A Server Action's id changes with every build, so a page opened before
 * a deploy could no longer save (and the team lost what it had typed); this URL survives deploys.
 */
export async function POST(req: Request, ctx: { params: Promise<{ annex: string }> }) {
  // same origin only, as Server Actions check (the session cookie is SameSite=Lax as well)
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return new Response(null, { status: 403 });
  const annex = (await ctx.params).annex.toUpperCase() as AnnexKey;
  return Response.json(await saveAnnex(annex, await req.formData()));
}

import { createClient } from "@/lib/supabase/server";
import { proofImage } from "@/lib/proof";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cross-Origin-Resource-Policy": "same-origin",
  };
  const missing = () =>
    new Response("Resit tidak tersedia.", { status: 404, headers });
  const db = await createClient();
  if (!(await db.auth.getUser()).data.user) return missing();
  const { data, error } = await db.rpc("bm_proof", { p_id: id });
  if (error || !data) return missing();
  try {
    const jpeg = await proofImage(Buffer.from(data, "base64"));
    return new Response(new Uint8Array(jpeg), {
      headers: {
        ...headers,
        "Content-Type": "image/jpeg",
        "Content-Disposition": "inline; filename=resit.jpg",
      },
    });
  } catch {
    return missing();
  }
}

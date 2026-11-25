import { type NextRequest, NextResponse } from "next/server";
import { ackEmails, isRelayRequest } from "@/lib/lecturas/cola";

// POST - Confirmación del relé: { sent: [id], failed: [{ id, error }] }.
export async function POST(req: NextRequest) {
  if (!isRelayRequest(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const body = await req.json().catch(() => ({}));
    const sent = Array.isArray(body.sent)
      ? body.sent.filter((x: unknown): x is string => typeof x === "string")
      : [];
    const failed = Array.isArray(body.failed)
      ? body.failed.filter(
          (x: unknown): x is { id: string; error: string } =>
            typeof (x as { id?: unknown })?.id === "string",
        )
      : [];
    await ackEmails(sent, failed);
    return NextResponse.json({
      ok: true,
      sent: sent.length,
      failed: failed.length,
    });
  } catch (error) {
    console.error("Error confirmando correos:", error);
    return NextResponse.json(
      { error: "Error confirmando correos" },
      { status: 500 },
    );
  }
}

import { type NextRequest, NextResponse } from "next/server";
import {
  claimEmails,
  isRelayRequest,
  purgeSentEmails,
} from "@/lib/lecturas/cola";
import { advanceAll, launchDue, recoverWeights } from "@/lib/lecturas/proceso";

// POST - Tick del relé de Apps Script (cada ~5 min), en reemplazo de los
// triggers y de planificadorDiario: aplica vencimientos de turnos y fases
// abiertas, lanza los sorteos programados cuya fecha llegó, recupera pesos una
// vez al día, purga correos viejos y devuelve el lote de correos a enviar.
export async function POST(req: NextRequest) {
  if (!isRelayRequest(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const now = new Date();
    const advanced = await advanceAll(now);
    const launched = await launchDue(now);
    const recovered = await recoverWeights(now);
    const purged = await purgeSentEmails(now);
    const emails = await claimEmails(now);
    return NextResponse.json({
      advanced,
      launched,
      recovered,
      purged,
      emails,
    });
  } catch (error) {
    console.error("Error en el tick de lecturas:", error);
    return NextResponse.json(
      { error: "Error en el tick de lecturas" },
      { status: 500 },
    );
  }
}

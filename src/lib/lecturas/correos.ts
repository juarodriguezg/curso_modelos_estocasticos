import { formatDeadline } from "./plazos";

// Plantillas de los correos de lecturas. Todo valor variable pasa por
// escapeHtml: un nombre con "<" o "&" no rompe el correo ni inyecta código.

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function appUrl(path = ""): string {
  const base = (process.env.APP_URL || "http://localhost:3000").replace(
    /\/$/,
    "",
  );
  return `${base}${path}`;
}

export interface Email {
  subject: string;
  html: string;
}

const BUTTON =
  "display:inline-block;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;margin:4px 8px 4px 0";

function layout(title: string, body: string): string {
  return `<div style="font-family:Arial,sans-serif;max-width:560px;color:#222">
<h2 style="color:#4a2c5e">${escapeHtml(title)}</h2>
${body}
<p style="font-size:12px;color:#777;margin-top:24px">Curso de Modelos Estocásticos · <a href="${appUrl("/lecturas")}">Mis lecturas</a></p>
</div>`;
}

function button(href: string, label: string, color: string): string {
  return `<a href="${escapeHtml(href)}" style="${BUTTON};background:${color};color:#fff">${escapeHtml(label)}</a>`;
}

export interface ChapterInfo {
  courseLabel: string;
  chapterName: string;
  pages: string; // "pp. 12–30"
}

function chapterLine(c: ChapterInfo): string {
  return `<p><strong>${escapeHtml(c.chapterName)}</strong> (${escapeHtml(c.pages)})<br>${escapeHtml(c.courseLabel)}</p>`;
}

export function listPublishedEmail(
  c: ChapterInfo,
  candidates: { name: string; deadline: Date }[],
): Email {
  const rows = candidates
    .map(
      (x, i) =>
        `<li>${i + 1}. ${escapeHtml(x.name)} — plazo: ${escapeHtml(formatDeadline(x.deadline))}</li>`,
    )
    .join("");
  return {
    subject: `Lista de candidatos: ${c.chapterName}`,
    html: layout(
      "Lista de candidatos para la lectura",
      `${chapterLine(c)}<p>Se sorteó la lista de candidatos, en orden:</p><ol style="list-style:none;padding:0">${rows}</ol>
<p>Cada candidato tiene turno hasta su plazo. Si ninguno acepta, el capítulo queda abierto 24 horas para todo el curso.</p>
<p>${button(appUrl("/lecturas"), "Ver en la página", "#4a2c5e")}</p>`,
    ),
  };
}

export function yourTurnEmail(
  c: ChapterInfo,
  name: string,
  deadline: Date,
  links: { accept: string | null; reject: string | null },
): Email {
  const actions =
    links.accept && links.reject
      ? `${button(links.accept, "Acepto", "#2e7d32")}${button(links.reject, "No acepto", "#9e9e9e")}
<p style="font-size:12px;color:#777">Los botones abren una página donde confirmas tu respuesta. También puedes responder desde <a href="${appUrl("/lecturas")}">Mis lecturas</a>.</p>`
      : button(appUrl("/lecturas"), "Responder en la página", "#4a2c5e");
  return {
    subject: `Es tu turno: ${c.chapterName}`,
    html: layout(
      `Hola, ${name}: es tu turno`,
      `${chapterLine(c)}<p>Tienes hasta el <strong>${escapeHtml(formatDeadline(deadline))}</strong> para aceptar o rechazar esta lectura. Si no respondes, el turno pasa al siguiente candidato.</p>
<p>${actions}</p>`,
    ),
  };
}

export function chapterOpenEmail(c: ChapterInfo, openUntil: Date): Email {
  return {
    subject: `Capítulo disponible: ${c.chapterName}`,
    html: layout(
      "Capítulo disponible para todo el curso",
      `${chapterLine(c)}<p>Ningún candidato aceptó este capítulo. Cualquier estudiante del curso puede tomarlo hasta el <strong>${escapeHtml(formatDeadline(openUntil))}</strong>; lo obtiene el primero que acepte.</p>
<p>${button(appUrl("/lecturas"), "Tomar el capítulo", "#2e7d32")}</p>`,
    ),
  };
}

export function assignedEmail(
  c: ChapterInfo,
  name: string,
  bookUrl: string,
): Email {
  return {
    subject: `Lectura asignada: ${c.chapterName}`,
    html: layout(
      `Hola, ${name}: la lectura es tuya`,
      `${chapterLine(c)}<p>Quedó asignada a ti. El libro está aquí: <a href="${escapeHtml(bookUrl)}">${escapeHtml(bookUrl)}</a></p>`,
    ),
  };
}

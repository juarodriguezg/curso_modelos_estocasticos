import { EMAIL_SIGNATURE } from "./config";
import { formatDeadline, withPeriod } from "./plazos";

// Correos de lecturas, portados de aut-sorteo-lecturas/Correos.gs (mismos
// asuntos y textos). Todo valor variable pasa por escapeHtml.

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

const P = "margin:0 0 12px;line-height:1.5";
const BUTTON =
  "display:inline-block;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;margin:4px 8px 4px 0;color:#fff";

function layout(body: string): string {
  return `<div style="font-family:Arial,sans-serif;max-width:600px;color:#222;font-size:14px">${body}
<p style="${P}">— ${escapeHtml(EMAIL_SIGNATURE)}</p></div>`;
}

function link(href: string, label = href): string {
  return `<a href="${escapeHtml(href)}" style="color:#467886">${escapeHtml(label)}</a>`;
}

function button(href: string, label: string, color: string): string {
  return `<a href="${escapeHtml(href)}" style="${BUTTON};background:${color}">${escapeHtml(label)}</a>`;
}

// Botones Acepto / No acepto (enlaces firmados) o, si están desactivados, el
// enlace a Mis lecturas. Reemplazan al enlace del Google Form.
function responseBlock(links: {
  accept: string | null;
  reject: string | null;
}) {
  return links.accept && links.reject
    ? `<p style="${P}">${button(links.accept, "Acepto", "#2e7d32")}${button(links.reject, "No acepto", "#757575")}</p>
<p style="${P};font-size:12px;color:#666">Los botones abren una página donde confirmas tu respuesta. También puedes responder en ${link(appUrl("/lecturas"), "Mis lecturas")}.</p>`
    : `<p style="${P}">Responde en ${link(appUrl("/lecturas"), "Mis lecturas")}.</p>`;
}

export interface ReadingInfo {
  name: string;
}

const lectura = (r: ReadingInfo) => `«${escapeHtml(r.name)}»`;

// enviarCorreoSorteo: al ganador.
export function selectedEmail(
  r: ReadingInfo,
  deadline: Date,
  links: { accept: string | null; reject: string | null },
): Email {
  return {
    subject: `[Lecturas] Fuiste seleccionado — ${r.name}`,
    html: layout(`<p style="${P}">Hola,</p>
<p style="${P}">Fuiste seleccionado como ganador del sorteo para la lectura ${lectura(r)}.</p>
<p style="${P}">Tienes hasta el <strong>${escapeHtml(formatDeadline(deadline))}</strong> para aceptar o rechazar.</p>
${responseBlock(links)}
<p style="${P}">Si no respondes antes del plazo, la oportunidad pasará al siguiente estudiante.</p>`),
  };
}

// enviarCorreoSorteo: a los elegibles (lista de espera).
export function waitingEmail(
  r: ReadingInfo,
  position: 2 | 3,
  previousDeadline: Date,
  ownDeadline: Date,
): Email {
  const intro =
    position === 2
      ? `Estás en posición 1 (primera lista de espera) para la lectura ${lectura(r)}.`
      : `Estás en posición 2 (segunda lista de espera) para la lectura ${lectura(r)}.`;
  const when =
    position === 2
      ? `Si el ganador no acepta antes del ${escapeHtml(formatDeadline(previousDeadline))}, recibirás un correo con tu turno.`
      : "Si los dos estudiantes anteriores no aceptan, recibirás un correo con tu turno.";
  return {
    subject: `[Lecturas] Estás en lista de espera — ${r.name}`,
    html: layout(`<p style="${P}">Hola,</p>
<p style="${P}">${intro}</p>
<p style="${P}">${when}<br>Tu plazo sería hasta el ${escapeHtml(withPeriod(formatDeadline(ownDeadline)))}</p>`),
  };
}

// enviarAnuncioSorteoGeneral: anuncio ME01 al curso (secciones A, B, C, D).
export function announcementEmail(
  r: ReadingInfo,
  v: {
    winner: string;
    eligible1: string;
    eligible2: string;
    deliveryAt: Date;
    guidelinesUrl: string | null;
    passagesUrl: string | null;
  },
): Email {
  const base = `${P};margin-left:36px;text-align:justify`;
  const item = `${P};margin-left:72px`;
  const sections = [
    v.guidelinesUrl
      ? `<p style="${base}">A.&nbsp;&nbsp;El lector debe <b><i><span style="color:#EE0000">cumplir todas las directrices</span></i></b> presentadas en la sección <b><i>3.2.3 Lectura</i></b> del documento <b><i>lineamientos operativos del curso</i></b>: ${link(v.guidelinesUrl)}. (<span style="background:yellow">Respetado estudiante: insisto, ¡por favor <b><i><span style="color:#EE0000">lea cuidadosa y completamente la sección 3.2.3!</span></i></b> y asegúrese de cumplir todo lo que allí se establece</span>).</p>`
      : "",
    `<p style="${base}">B.&nbsp;&nbsp;<i>Ganador y elegibles</i>:</p>
<p style="${item}">1.&nbsp;&nbsp;${escapeHtml(v.winner)}.</p>
<p style="${item}">2.&nbsp;&nbsp;${escapeHtml(v.eligible1)}.</p>
<p style="${item}">3.&nbsp;&nbsp;${escapeHtml(v.eligible2)}.</p>`,
    v.passagesUrl
      ? `<p style="${base}">C.&nbsp;&nbsp;Para determinar el <b><i>pasaje</i></b> que le corresponde leer debe consultar el archivo: ${link(v.passagesUrl)}.</p>`
      : "",
    `<p style="${base}">D.&nbsp;&nbsp;<b><i>Fecha máxima de entrega</i></b> del enlace (respondiendo únicamente a este correo): <b><i><span style="color:#EE0000">${escapeHtml(withPeriod(formatDeadline(v.deliveryAt)))}</span></i></b></p>`,
  ];
  return {
    subject: `ME01: Ganador y elegibles — ${r.name}`,
    html: layout(`<p style="${P}">Respetados estudiantes:</p>
<p style="${P}">Con relación a la lectura del asunto me permito informarles:</p>
${sections.join("\n")}
<p style="${P}">Quedo atento.</p><p style="${P}">Saludos,</p>`),
  };
}

// enviarEscalamiento: al siguiente elegible cuando le llega el turno.
export function turnEmail(
  r: ReadingInfo,
  deadline: Date,
  links: { accept: string | null; reject: string | null },
): Email {
  return {
    subject: `[Lecturas] Ahora es tu turno — ${r.name}`,
    html: layout(`<p style="${P}">Hola,</p>
<p style="${P}">La oportunidad de leer ha llegado a ti. Lectura: ${lectura(r)}.</p>
<p style="${P}">Tienes hasta el <strong>${escapeHtml(formatDeadline(deadline))}</strong> para responder.</p>
${responseBlock(links)}
<p style="${P}">Si no respondes antes del plazo, la oportunidad pasará al siguiente estudiante o la lectura quedará abierta al curso.</p>`),
  };
}

// enviarConfirmacion: al asignado.
export function confirmedEmail(
  r: ReadingInfo,
  v: { deliveryAt: Date; bookUrl: string; passagesUrl: string | null },
): Email {
  return {
    subject: `[Lecturas] Confirmado — ${r.name}`,
    html: layout(`<p style="${P}">Hola,</p>
<p style="${P}">Tu participación en la lectura ${lectura(r)} ha sido confirmada.</p>
<p style="${P}">Libro: ${link(v.bookUrl)}${v.passagesUrl ? `<br>Pasajes: ${link(v.passagesUrl)}` : ""}<br>Fecha máxima de entrega: <strong>${escapeHtml(withPeriod(formatDeadline(v.deliveryAt)))}</strong></p>
<p style="${P}">Prepárate para presentar en clase. ¡Mucho éxito!</p>`),
  };
}

// enviarAvisoCurso: al curso.
export function assignedCourseEmail(
  r: ReadingInfo,
  studentName: string,
): Email {
  return {
    subject: `[Lecturas] Lector asignado — ${r.name}`,
    html: layout(`<p style="${P}">Hola a todos,</p>
<p style="${P}">La lectura ${lectura(r)} ha sido asignada a ${escapeHtml(studentName)}.</p>`),
  };
}

// enviarAperturaCurso: al curso.
export function openCourseEmail(r: ReadingInfo, openUntil: Date): Email {
  return {
    subject: `[Lecturas] Lectura abierta al curso — ${r.name}`,
    html: layout(`<p style="${P}">Hola a todos,</p>
<p style="${P}">La lectura ${lectura(r)} quedó sin asignar en las ventanas prioritarias.</p>
<p style="${P}">Ahora está abierta: el primer estudiante que la acepte queda asignado. Disponible hasta el ${escapeHtml(withPeriod(formatDeadline(openUntil)))}</p>
<p style="${P}">${button(appUrl("/lecturas"), "Tomar la lectura", "#2e7d32")}</p>`),
  };
}

// Nombre como en el anuncio ME01: "Apellidos, Nombres" (_nombreEstiloApellidos).
export function lastNameFirst(u: {
  firstName: string | null;
  lastName: string | null;
  name: string | null;
  email: string;
}): string {
  if (u.firstName && u.lastName) return `${u.lastName}, ${u.firstName}`;
  return u.name || u.email;
}

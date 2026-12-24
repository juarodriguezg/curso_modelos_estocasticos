// Textos de las ayudas «?» (componente HelpTip). Un solo lugar para
// corregirlos sin tocar las páginas; deben coincidir con docs/MANUAL_USUARIO.md.
// Cada párrafo es una línea corta: la burbuja mide unos 280 px.

export interface Ayuda {
  title: string;
  body: string[];
}

export const AYUDA = {
  lecturaDatos: {
    title: "Datos de lectura del curso",
    body: [
      "Un libro por curso. El nombre y el enlace al PDF son obligatorios y salen en el anuncio que recibe el curso en cada sorteo.",
      "Pasajes y lineamientos son opcionales y también aparecen en ese anuncio.",
    ],
  },
  correoGrupo: {
    title: "Correo del grupo",
    body: [
      "La lista de correo del curso. Los avisos para todos (anuncio del sorteo, lectura abierta, lector asignado) se envían a esa dirección.",
      "Si queda vacío, cada estudiante los recibe en copia oculta.",
    ],
  },
  comoAvanza: {
    title: "Cómo avanza una lectura",
    body: [
      "Es automático; el sistema revisa cada ~5 minutos.",
      "1. Sorteo: en su fecha se eligen un ganador y dos elegibles según el peso de cada estudiante.",
      "2. Turnos: si el del turno rechaza o deja vencer su plazo, pasa al siguiente. Solo vale la respuesta de quien tiene el turno.",
      "3. Abierta: si nadie acepta, la toma el primero del curso que acepte, hasta el siguiente sorteo.",
      "4. Asignada: llegan la confirmación, el aviso al curso y el correo guía.",
      "Máximo 2 sorteos en curso a la vez; un tercero espera.",
    ],
  },
  plazos: {
    title: "Plazos de una lectura",
    body: [
      "Cada candidato tiene su propio plazo para responder: primero el elegido, luego el 1.er y el 2.º elegible.",
      "Al elegir la fecha del sorteo se proponen: elegido hasta las 11:59 p. m., 1.er elegible hasta el mediodía siguiente, 2.º elegible hasta las 6:00 p. m. y entrega a los 6 días. Se pueden cambiar.",
      "Deben ir en orden: sorteo < elegido < 1.er elegible < 2.º elegible < entrega. Hora de Bogotá.",
    ],
  },
  correoGuia: {
    title: "Correo guía",
    body: [
      "Se envía al estudiante cuando la lectura queda asignada: el asunto que escribas y el contenido del archivo de Google Drive.",
      "Es opcional; sin él, solo recibe la confirmación.",
    ],
  },
  cronogramaCsv: {
    title: "Importar el cronograma",
    body: [
      "Programa todo el semestre de una vez. Usa las columnas de la hoja Planificación; «Plantilla CSV» descarga un ejemplo.",
      "Solo son obligatorios el nombre y la fecha del sorteo; los plazos vacíos toman los sugeridos.",
      "Antes de crear nada verás una vista previa por fila. Importar dos veces el mismo archivo no duplica.",
    ],
  },
  sortearAhora: {
    title: "Acciones sobre una lectura",
    body: [
      "Sortear ahora: lanza el sorteo antes de su fecha, con los plazos que tenga.",
      "Abrir al curso: salta los turnos y deja que cualquiera la tome.",
      "Cumplió / No cumplió: al presentarse la lectura. «No cumplió» baja el peso del estudiante a la mitad.",
    ],
  },
  pesos: {
    title: "Pesos",
    body: [
      "Cada estudiante empieza con peso 1. A mayor peso, más probable salir en el sorteo.",
      "Rechazar o dejar vencer el turno: ×0,5. Aceptar: ×0,7. No cumplir: ×0,5. Nunca baja de 0,1.",
      "Tras 3 semanas sin salir ni ser penalizado se recupera ×1,1 por día, hasta 1.",
    ],
  },
} satisfies Record<string, Ayuda>;

export type AyudaId = keyof typeof AYUDA;

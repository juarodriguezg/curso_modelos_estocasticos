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

  // ─── Asignaturas y temas ───────────────────────────────────────────────
  asignatura: {
    title: "Asignaturas y cursos",
    body: [
      "Una asignatura agrupa un temario. Un curso es esa asignatura en un periodo y un grupo: tiene sus estudiantes, qué temas ven y sus lecturas.",
      "Orden para empezar: asignatura → periodo (pestaña Periodos) → curso (pestaña Cursos).",
    ],
  },
  jerarquiaTemas: {
    title: "Parte, capítulo y sección",
    body: [
      "Parte: solo un título que agrupa capítulos en el menú lateral (p. ej. «Parte I»).",
      "Capítulo: un tema sin tema padre. Sección: un tema con tema padre. No hay más niveles.",
      "Un capítulo y sus secciones siempre están en la misma asignatura: al asociar o quitar un capítulo se mueven también sus secciones.",
    ],
  },
  rutaTema: {
    title: "Ruta del tema",
    body: [
      "Es la dirección que ven los estudiantes: /temas/<ruta>. Solo minúsculas, números y guiones; se normaliza al guardar.",
      "Debe ser única entre todos los temas. No cambia si después editas el título.",
    ],
  },
  sincronizarTemas: {
    title: "Sincronizar",
    body: [
      "Compara con la lista fija del temario original de Modelos Estocásticos (incluida en el código).",
      "Crea los temas que falten (sin asignatura) y devuelve el título y el orden de los que existen a los de esa lista. No toca contenidos, visibilidad ni asignatura.",
      "Si cambiaste a mano el título de uno de esos temas, se pierde ese cambio.",
    ],
  },
  asociarTemas: {
    title: "Asociar temas existentes",
    body: [
      "Trae a esta asignatura temas que ya existen, con su contenido, sin copiarlos.",
      "Al asociar una sección también se trae su capítulo; al asociar un capítulo vienen sus secciones.",
      "Un tema pertenece a una sola asignatura a la vez.",
    ],
  },
  visibilidadTemas: {
    title: "Botones de visibilidad",
    body: [
      "En temas de una asignatura, cada botón es un curso activo: un clic oculta o muestra el tema a los estudiantes de ese curso.",
      "G1 y G2 solo aplican a temas sin asignatura (regla anterior por grupo).",
    ],
  },
  visibleCurso: {
    title: "Visible y publicación",
    body: [
      "Visible: si está apagado, los estudiantes de este curso no ven el tema en el menú ni pueden abrir su página.",
      "Publicación: fecha informativa (aparece como referencia). No oculta el tema antes de esa fecha.",
    ],
  },
  bloquesContenido: {
    title: "Bloques de contenido",
    body: [
      "Texto: admite HTML básico y fórmulas LaTeX con $…$ en línea o $$…$$ en bloque.",
      "Video: la dirección que se inserta en la página (https). YouTube: https://www.youtube.com/embed/…; Google Drive: el enlace terminado en /preview, no en /view.",
      "Material: un PDF o archivo, con enlace https o ruta del sitio (/documents/…).",
      "Guardar reemplaza todos los bloques del tema por los que ves aquí.",
    ],
  },
  enlacesTema: {
    title: "Tareas y enlaces",
    body: [
      "Aparecen al final del tema como lista de enlaces: tareas, guías, formularios.",
      "Cada uno necesita título y dirección (https o ruta del sitio).",
    ],
  },

  // ─── Periodos y cursos ─────────────────────────────────────────────────
  periodo: {
    title: "Periodos",
    body: [
      "Los cursos toman las fechas de su periodo.",
      "Al día siguiente de la fecha de fin, sus cursos se finalizan solos (revisión diaria). Un curso reactivado a mano no se vuelve a finalizar.",
      "No se puede borrar un periodo que tenga cursos.",
    ],
  },
  importarEstudiantes: {
    title: "Importar estudiantes",
    body: [
      "Archivo CSV con las columnas Correo, Documento, Nombre y Apellidos.",
      "Si el estudiante no tiene cuenta se le crea; su contraseña inicial es su documento. Si ya tiene cuenta, solo se matricula.",
      "Las filas con errores o ya matriculadas se reportan y no detienen el resto.",
    ],
  },
  matricula: {
    title: "Monitor y matrícula",
    body: [
      "Monitor: marca al estudiante como monitor del curso (sale en su perfil y en la exportación).",
      "Desactivar la matrícula lo saca del curso sin borrar su historial: deja de ver los temas y de entrar en los sorteos. Se puede reactivar.",
    ],
  },
  cicloCurso: {
    title: "Finalizar, exportar y purgar",
    body: [
      "Finalizar: el curso queda en solo lectura. Pasa solo al terminar el periodo, o a mano. Se puede reactivar.",
      "Exportar: descarga un Excel con el curso, sus estudiantes y sus temas. Es obligatorio antes de purgar.",
      "Purgar: borra las matrículas y la configuración del temario del curso; las cuentas se conservan. No se puede deshacer.",
    ],
  },
} satisfies Record<string, Ayuda>;

export type AyudaId = keyof typeof AYUDA;

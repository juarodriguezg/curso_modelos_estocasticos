# Manual técnico — Curso de Modelos Estocásticos (plataforma web)

Este documento describe la arquitectura, el modelo de datos, las rutas de API y las convenciones del proyecto, para que otra persona pueda darle mantenimiento sin haber participado en su desarrollo original.

## 1. Visión general

Aplicación web construida con **Next.js 16 (App Router)** y **TypeScript**, que sirve como plataforma del curso "Modelos Estocásticos y Simulación en Computación y Comunicaciones" (Universidad Nacional de Colombia). Permite:

- Autenticación de usuarios (estudiantes, profesores, administradores).
- Publicación de contenido del curso organizado en temas (texto, video, material descargable, enlaces/tareas).
- Visibilidad de temas diferenciada por grupo de estudiantes (Grupo 1 / Grupo 2).
- Panel de administración para gestionar usuarios y contenido, incluida carga masiva de estudiantes vía CSV.

### Stack tecnológico

| Capa | Tecnología |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack) |
| Lenguaje | TypeScript |
| Estilos | Tailwind CSS 4 + variables CSS propias (tema claro/oscuro) |
| ORM / BD | Prisma ORM sobre PostgreSQL |
| Autenticación | Tokens de sesión propios (no JWT firmado pese al nombre `JWT_SECRET`) + cookie `httpOnly` |
| Íconos | lucide-react |
| Fórmulas matemáticas | react-katex / KaTeX |
| CSV | csv-parse |
| Lint/format | Biome |

> Nota: el README describe el mecanismo de sesión como "JWT + Cookies", pero la implementación real (`src/app/api/auth/login/route.ts`) genera un token aleatorio opaco (`crypto.randomBytes`) y lo persiste en la tabla `Session`, no un JWT firmado. `jsonwebtoken` está en las dependencias pero no se usa actualmente en el código de autenticación.

## 2. Estructura de carpetas

```
curso_modelos_estocasticos/
├── prisma/
│   ├── schema.prisma            # Esquema de la base de datos
│   ├── migrations/               # Migraciones versionadas
│   └── seed.js                   # Crea un usuario admin de prueba
├── src/
│   ├── app/
│   │   ├── page.tsx               # Landing pública
│   │   ├── layout.tsx             # Layout raíz (fuente, ToastProvider, script que aplica el tema guardado antes de pintar)
│   │   ├── not-found.tsx          # Página 404
│   │   ├── globals.css            # Variables de tema (claro/oscuro) y estilos base
│   │   ├── login/page.tsx         # Formulario de inicio de sesión
│   │   ├── perfil/
│   │   │   ├── page.tsx           # Perfil del usuario (+ accesos al panel si es admin)
│   │   │   └── tema/[id]/page.tsx # Redirige al editor del panel (enlaces antiguos)
│   │   ├── lecturas/              # Mis lecturas (estudiante) y responder/ (enlace del correo)
│   │   ├── admin/dashboard/
│   │   │   ├── layout.tsx         # Marco común del panel: valida admin y pinta AdminFrame
│   │   │   ├── AdminShell.tsx     # AdminFrame (cabecera + pestañas), AdminShell (encabezado de página), estilos de formulario
│   │   │   ├── adminApi.ts        # adminFetch: fetch con el Bearer token
│   │   │   ├── page.tsx           # Asignaturas; subjects/[id] = detalle de asignatura
│   │   │   ├── temas/             # Todos los temas y visibilidad; temas/[id] = editor de contenido
│   │   │   ├── periodos/ cursos/  # Periodos; cursos y cursos/[id] (pestañas Estudiantes · Temas · Lecturas)
│   │   │   └── usuarios/          # Cuentas del sitio
│   │   ├── temas/[slug]/page.tsx  # Página pública de un tema del curso
│   │   └── api/
│   │       ├── auth/              # login, logout, me (register deshabilitado)
│   │       ├── admin/             # create-user, delete-user, list-users, upload-csv,
│   │       │                      # topics (list/visibility), topics/create, topics/[id], topics/sync
│   │       └── topics/            # structure (árbol para el sidebar), visible (filtrado por grupo)
│   ├── components/
│   │   ├── Sidebar.tsx            # Navegación jerárquica (Asignaturas → Partes → Secciones → Subtemas)
│   │   ├── ClassLayout.tsx        # Layout reutilizable (sin uso actualmente; ver sección 6.6)
│   │   ├── LatexContent.tsx       # Renderiza bloques TEXT: detecta $formula$/$$formula$$ y usa react-katex, resto como HTML
│   │   ├── StudentHeader.tsx      # Barra superior común de /perfil y /lecturas
│   │   ├── ui/ConfirmDialog.tsx   # useConfirm(): diálogo de confirmación (reemplaza window.confirm)
│   │   ├── ui/HelpTip.tsx         # Ícono «?» con ayuda corta; textos en src/lib/ayuda.ts
│   │   ├── Footer.tsx
│   │   └── Toast.tsx              # Sistema de notificaciones (contexto React)
│   ├── lib/
│   │   ├── prisma.ts              # Cliente Prisma singleton
│   │   ├── auth.ts                # Hash/verificación de contraseña, generación de token, validaciones
│   │   ├── session.ts             # Helper de autenticación para API/servidor: getUserFromToken, requireAdmin
│   │   ├── url.ts                 # Validación de URLs de video, material y enlaces
│   │   ├── client/session.ts      # Cliente: logout(), useDarkMode(), evento de avisos de lecturas
│   │   └── authUtils.ts           # Utilidades de cliente: limpiar sesión, verificar sesión
│   └── middleware.ts              # Protección de rutas por cookie de sesión
└── public/
    └── documents/                 # Materiales PDF servidos estáticamente
```

## 3. Modelo de datos (Prisma / PostgreSQL)

Archivo fuente: `prisma/schema.prisma`.

### `User`
| Campo | Tipo | Notas |
|---|---|---|
| id | String (cuid) | PK |
| email | String | único, se guarda en minúsculas |
| name | String? | |
| password | String | hash bcrypt |
| role | String | `"student"` \| `"teacher"` \| `"admin"` (sin enum, valor libre) |
| grupo | Int | `0` para no-estudiantes; `1` o `2` para estudiantes |
| sessions | Session[] | relación 1—N |

### `Session`
| Campo | Notas |
|---|---|
| token | único, string aleatorio de 32 bytes en hex |
| expiresAt | 7 días desde la creación |
| userId | FK a `User`, `onDelete: Cascade` |

### `Topic` (tema del curso)
| Campo | Notas |
|---|---|
| slug | único, usado en la URL `/temas/[slug]` |
| title | título mostrado |
| order | orden de aparición en el sidebar |
| parte | agrupación de alto nivel (p. ej. "Parte 1: Vectores Aleatorios"); `null` → se agrupa como "Otros" |
| parentSlug | slug del tema padre, para representar subtemas (jerarquía de 2 niveles: Parte → Capítulo → Sección). Un capítulo y sus secciones siempre están en la misma asignatura: asociar o desasociar un capítulo (`PATCH`/`DELETE /api/admin/subjects/[id]/topics/[topicId]`) mueve también sus secciones, asociar una sección trae a su capítulo, y una sección no se desasocia sola mientras su capítulo siga en la asignatura (409) |
| subjectId | asignatura (opcional). En el sidebar es el primer nivel: Asignatura → Parte → Capítulo → Sección |
| visibleGroup1 / visibleGroup2 | booleanos independientes; controlan si el tema aparece para cada grupo de estudiantes |
| contents | Content[] |
| links | Link[] |

### `Content` (bloque de contenido de un tema)
| Campo | Notas |
|---|---|
| type | `"TEXT"` \| `"VIDEO"` \| `"MATERIAL"` (string libre, sin enum) |
| content | texto HTML/plano con posibles delimitadores LaTeX `$...$`/`$$...$$` (TEXT, renderizado por `LatexContent.tsx` vía react-katex), URL de embed de YouTube o Google Drive `/preview` (VIDEO), o URL de archivo (MATERIAL) |
| order | orden dentro del tema |

### `Link` (enlace/tarea asociado a un tema)
`title`, `url`, `order`.

### Cursos (módulo 4.3)
- `AcademicPeriod`: `name` único (p. ej. `2026-1S`), `startDate` y `endDate` (`@db.Date`, inicio < final).
- `Course`: asignatura + periodo + `group` (texto: "1", "2", "3"...), único por `(subjectId, periodId, group)`. `status` `ACTIVE`/`FINALIZED`, más `finalizedAt`, `reactivatedAt`, `exportedAt` y `purgedAt`. No guarda fechas: las hereda del periodo.
- `CourseEnrollment`: matrícula `(courseId, userId)` única, con `active`, `isMonitor`, `enrolledAt`, `deactivatedAt`. `User → CourseEnrollment` es `Restrict`: un usuario con matrículas no se puede borrar.
- `CourseTopic`: estado de un tema en un curso (`visible`, `publishDate` informativa). Sin fila, el tema es visible y no tiene fecha.
- `User` gana `firstName`, `lastName` y `documentId` (opcionales; `name` se conserva y se sincroniza).

### Lecturas (módulo 4.5)
Reemplaza al sistema de Apps Script `aut-sorteo-lecturas` y reproduce su funcionamiento; detalle de campos y reglas en `docs/ENTIDADES.md` §4.5. Resumen:
- `CourseReading`: datos de lectura del curso (libro y su PDF, archivo de pasajes, lineamientos, correo del grupo).
- `Reading`: una lectura del cronograma = un sorteo, con sus plazos propios (sorteo, elegido, 1.er y 2.º elegible, entrega) y su correo guía (asunto + archivo de Drive). Estados `SCHEDULED → ACTIVE → OPEN → ASSIGNED | CLOSED`, más `CANCELLED` y `SKIPPED`.
- `ReadingCandidate`: ganador y dos elegibles, con su estado y la vía de respuesta.
- `ReadingEvent`: registro de eventos (antes la hoja Log). `ReadingParticipant`: peso y contadores por estudiante y curso.
- `Notification`: avisos en la plataforma. `EmailOutbox`: cola de correos del relé.

Lógica en `src/lib/lecturas/`:

| Archivo | Contenido |
|---|---|
| `config.ts` | Plazos sugeridos, máximo de sorteos activos (2), factores de peso. Es el único lugar donde se cambian. |
| `plazos.ts` | Fechas en hora de Bogotá (`datetime-local` ↔ instante) y plazos sugeridos. |
| `sorteo.ts` | Ruleta ponderada pura (`_seleccionarPonderado`), con RNG inyectable. |
| `pesos.ts` | Fórmulas de penalización y recuperación (`Probabilidades.gs`). |
| `validacion.ts` | Validación del cronograma (`validarFilaPlanificacion`) y de los datos del curso. |
| `proceso.ts` | Máquina de estados en transacciones con `SELECT … FOR UPDATE` sobre la lectura: lanzar, turnos, apertura, cierre, asignación, acciones del administrador. |
| `vistas.ts` | Datos para las pantallas de administración y de estudiante. |
| `correos.ts` | Plantillas de `Correos.gs` (incluido el anuncio ME01) con escape HTML. |
| `enlaces.ts` | Enlaces firmados HMAC de los correos (reemplazan al Google Form). |
| `cola.ts` | Cola de correos del relé. |

Los vencimientos se aplican de forma **perezosa**: cada lectura o escritura llama a `advance()`, y también lo hace el tick del relé, que además lanza los sorteos programados. Así las reglas se cumplen aunque el tick se atrase; solo los correos dependen de él.

### Notas de diseño relevantes
- La jerarquía de temas es de **dos niveles** (`parentSlug` apunta siempre a un tema raíz, no hay anidamiento arbitrario).
- La visibilidad de temas se decide por curso (`CourseTopic.visible`) en `filterVisibleTopics` (`src/lib/courses.ts`): un estudiante ve un tema si alguno de sus cursos activos de esa asignatura no lo oculta. `User.grupo` y `Topic.visibleGroup1/2` quedan solo como regla transitoria para temas sin asignatura o estudiantes sin matrícula; se retirarán en una fase posterior.
- No hay borrado lógico: `DELETE` en usuarios y recreación de `Content`/`Link` en cada `PUT` de tema son operaciones destructivas reales (ver sección 6).

## 4. Autenticación y autorización

### Flujo de login (`POST /api/auth/login`)
1. Busca el usuario por email (case-insensitive vía `.toLowerCase()`).
2. Verifica la contraseña con bcrypt (`src/lib/auth.ts`).
3. Genera un token aleatorio (`crypto.randomBytes(32).toString('hex')`) y crea una fila en `Session` con expiración a 7 días.
4. Devuelve el token en el body **y** lo fija como cookie `httpOnly` (`token`), `sameSite=lax`, `secure` solo en producción.

### Doble mecanismo cliente
El frontend usa **dos formas de portar la sesión simultáneamente**:
- **Cookie `httpOnly`** — la usa `middleware.ts` para proteger rutas de página (`/temas/*`, `/perfil/*`) a nivel de servidor, redirigiendo a `/login` si falta.
- **`localStorage` (`token`, `user`)** — lo usan los componentes cliente para llamar a las rutas de API, enviando `Authorization: Bearer <token>`.

Esto implica que **ambos deben mantenerse sincronizados** al hacer login/logout. El logout del panel y de las páginas del estudiante usa `logout()` de `src/lib/client/session.ts`: llama a `POST /api/auth/logout` (que borra la cookie `httpOnly` y la sesión en BD) y limpia `localStorage`. La landing (`page.tsx`) aún tiene su propia copia; si se modifica el flujo, revisar ambos.

### Verificación de sesión en rutas de API
`src/lib/session.ts` centraliza la validación de sesión:
- `getUserFromToken(token)` — devuelve el usuario dueño de la sesión o `null`; si la sesión expiró, la elimina de la BD.
- `requireAdmin(req)` — lee el Bearer token y exige rol `admin`. Se usa en todas las rutas `/api/admin/*`:
```ts
const auth = await requireAdmin(req);
if ('error' in auth) return auth.error;
// auth.user es el administrador autenticado
```
- `getBearerToken(req)` — extrae el token del header `Authorization`.

Las rutas `topics/structure` y `topics/visible` usan `getUserFromToken` (por lo que ahora también invalidan sesiones expiradas). `auth/me` y `auth/logout` conservan su propia lógica. Las páginas de servidor (`temas/[slug]`) leen la cookie `token` y llaman a `getUserFromToken`.

### Roles
`student`, `teacher`, `admin` como strings libres (no hay `enum` de Prisma). Las rutas `/api/admin/*` exigen `role === 'admin'`. `teacher` solo se usa para ver todos los temas (tratado igual que admin) en `topics/structure` y `topics/visible`, **no** tiene acceso a las rutas `/api/admin/*`.

### Middleware (`src/middleware.ts`)
Protege por **presencia de cookie**, no valida el token contra la base de datos (eso ocurre después, en cada API o página server component). Rutas:
- Protegidas (requieren cookie): `/temas/:path*`, `/perfil/:path*`, `/admin/:path*`, `/lecturas/:path*` (salvo `/lecturas/responder`).
- Además, `src/app/admin/dashboard/layout.tsx` llama a `requireAdminPage()` en el servidor: sin sesión redirige a `/login?redirect=…` y con una cuenta que no es admin, a `/`.
- Solo para no-autenticados: `/login` (si hay cookie, redirige a `/`).

## 5. API — referencia de endpoints

Todas las rutas devuelven JSON. Salvo indicación, requieren header `Authorization: Bearer <token>`.

### Auth (`/api/auth`)
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| POST | `/api/auth/login` | No | Login, crea sesión, fija cookie |
| POST | `/api/auth/register` | — | **Deshabilitado**: responde 403. Las cuentas las crea un administrador (`/api/admin/create-user` o carga CSV) |
| POST | `/api/auth/logout` | Cookie o Bearer | Elimina sesión(es) con ese token y borra cookie |
| GET | `/api/auth/me` | Bearer | Devuelve datos del usuario autenticado |

### Administración de usuarios (`/api/admin`)
| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| POST | `/api/admin/create-user` | admin | Crea usuarios administradores. Los estudiantes se registran desde su curso (400) |
| DELETE | `/api/admin/delete-user?id=` | admin | Elimina usuario (no permite auto-eliminación). 409 si tiene matrículas |
| GET | `/api/admin/list-users` | admin | Lista todos los usuarios con sus cursos activos (`courses`) |
| POST | `/api/admin/upload-csv` | admin | **Obsoleto** (410). La carga CSV se hace por curso |

### Periodos y cursos (`/api/admin/periods`, `/api/admin/courses`) — módulo 4.3
| Método | Ruta | Descripción |
|---|---|---|
| GET/POST | `/api/admin/periods` | Lista / crea periodos (`{ name, startDate, endDate }` en `AAAA-MM-DD`) |
| GET/PUT/DELETE | `/api/admin/periods/[id]` | Detalle / edición (devuelve `warnings` si alguna fecha de publicación queda fuera) / borrado solo sin cursos |
| GET/POST | `/api/admin/courses` | Lista (filtros `subjectId`, `periodId`, `status`) / crea (`{ subjectId, periodId, group }`; 409 si se repite) |
| GET/PUT/DELETE | `/api/admin/courses/[id]` | Detalle / edita grupo y periodo / borra solo sin matrículas ni registros |
| GET/POST | `/api/admin/courses/[id]/students` | Lista / matricula (`{ firstName, lastName, email, documentId }`): crea la cuenta o reutiliza la del mismo correo |
| POST | `/api/admin/courses/[id]/students/import` | CSV con columnas `Correo, Documento, Nombre, Apellidos` |
| PUT | `/api/admin/courses/[id]/students/[enrollmentId]` | Edita datos, `isMonitor` y `active` (desactivar conserva el historial) |
| GET/PUT | `/api/admin/courses/[id]/topics` | Temario de la asignatura con su estado en el curso / `{ items: [{ topicId, visible, publishDate }] }` |
| POST | `/api/admin/courses/[id]/finalize` · `/reactivate` | Finaliza o reactiva el curso |
| GET | `/api/admin/courses/[id]/export` | Descarga `.xlsx` de un curso finalizado y marca `exportedAt` |
| POST | `/api/admin/courses/[id]/purge` | `{ confirmation }` = etiqueta del curso. Requiere curso finalizado y exportado; borra matrículas y `CourseTopic` |
| GET | `/api/cron/finalize-courses` | Vercel Cron diario (`vercel.json`), con `Authorization: Bearer $CRON_SECRET`. Finaliza los cursos cuyo periodo terminó el día anterior o antes (hora de Bogotá), salvo los reactivados a mano después |

Todo endpoint que modifica un curso llama a `assertCourseWritable` (409 si está finalizado). La contraseña inicial de un estudiante nuevo es su **número de documento** (hasheado con bcrypt).

### Lecturas (`/api/admin/courses/[id]/reading`, `/api/lecturas`, `/api/cron/lecturas`) — módulo 4.5
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET/PUT | `/api/admin/courses/[id]/reading` | admin | Vista de la lectura del curso (datos, cronograma, pesos, registro, correos). PUT `{ bookName, bookUrl, passagesUrl?, guidelinesUrl?, groupEmail? }` |
| POST | `/api/admin/courses/[id]/reading/readings` | admin | Programa una lectura: `{ name, drawAt, winnerDeadline, eligible1Deadline, eligible2Deadline, deliveryAt, guideSubject?, guideDocUrl? }`, fechas `AAAA-MM-DDTHH:mm` en hora de Bogotá. Responde `{ id, warnings }`: fuera del periodo (RF-CUR-07), sorteo ya pasado, sin correo guía, sin datos del libro, menos de 3 estudiantes activos (`src/lib/lecturas/advertencias.ts`) |
| POST | `/api/admin/courses/[id]/reading/readings/import` | admin | Cronograma desde CSV (columnas de la hoja Planificación; lector en `src/lib/lecturas/importar.ts`): `{ csv, commit }`. `commit: false` devuelve la vista previa por fila (`ok`, `error`, `duplicate`); `commit: true` crea las válidas. Cada fila trae sus avisos en `messages` y los del curso van en `warnings`. Máximo 200 filas y 200 KB |
| PUT/DELETE | `/api/admin/courses/[id]/reading/readings/[rid]` | admin | Editar solo mientras está programada (responde `{ ok, warnings }`); eliminar solo si nunca se sorteó (409 en otro caso) |
| POST | `/api/admin/courses/[id]/reading/readings/[rid]/actions` | admin | `{ action }`: `launch` (sortear ahora), `open` (abrir al curso), `cancel`, `completed`, `failed` |
| GET | `/api/lecturas` | sesión | Mis cursos con lectura: datos del libro, cronograma, mi turno, lecturas abiertas |
| POST | `/api/lecturas/[readingId]/respond` | sesión | `{ accept }`. Solo cuenta si es su turno (409 si no; queda en el registro) |
| POST | `/api/lecturas/[readingId]/accept-open` | sesión | Toma una lectura abierta; si otra persona ganó antes → 409 |
| GET/POST | `/api/lecturas/link` | token firmado | Enlaces del correo: GET (`?t=`) solo muestra; POST `{ t }` responde. Token alterado o vencido → 400 |
| GET/POST | `/api/notifications` | sesión | Mis avisos y no leídos; POST marca todos como leídos |
| POST | `/api/cron/lecturas/tick` | `Bearer $RELAY_SECRET` | Aplica vencimientos, lanza los sorteos programados (máx. 2 activos por curso), recupera pesos (una vez al día), purga correos y entrega hasta 20 correos |
| POST | `/api/cron/lecturas/ack` | `Bearer $RELAY_SECRET` | `{ sent: [id], failed: [{ id, error }] }` |

`requireUser` (`src/lib/session.ts`) acepta el Bearer token o la cookie `token`. El middleware protege `/lecturas`, salvo `/lecturas/responder` (enlace del correo). `/login` respeta `?redirect=` solo para rutas internas (`src/lib/redirect.ts`).

### Temas — administración (`/api/admin/topics`)
| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| GET | `/api/admin/topics` | admin | Lista todos los temas (sin filtrar por visibilidad) |
| GET | `/api/admin/topics` | admin | Además de los temas, devuelve los cursos activos y, por tema, `hiddenInCourses` |
| POST | `/api/admin/topics` | admin | Visibilidad en un curso (`{ topicId, courseId, visible }`). Con `{ topicId, group, visible }` usa la regla anterior, solo para temas sin asignatura |
| POST | `/api/admin/topics/create` | admin | Crea un tema nuevo (`{ title, slug, parte?, parentSlug? }`); `order` se autoasigna como `max(order) + 1`. Si tiene `parentSlug`, hereda la asignatura del tema padre |
| GET | `/api/admin/topics/[id]` | admin | Detalle de un tema con sus `contents` y `links` |
| PUT | `/api/admin/topics/[id]` | admin | Actualiza título y **reemplaza completamente** `contents` y `links` (borra todos los existentes y los vuelve a crear con el orden del array recibido) |
| POST | `/api/admin/topics/sync` | admin | Sincroniza contra una lista fija de 121 temas hardcodeada en el propio archivo de ruta (crea los que faltan, actualiza título/orden de los existentes) |

> **Importante para mantenimiento**: la lista de temas "canónica" del curso vive como un array TypeScript dentro de `src/app/api/admin/topics/sync/route.ts` (`allTopics`). Si se reestructura el temario, ese array es la fuente de verdad para el botón "Sincronizar" del panel de administración. No crea ni actualiza `parte`/`parentSlug` — eso se hizo una única vez con un script de backfill ya eliminado (`prisma/migrate-hierarchy.js`, ejecutado y borrado tras confirmar que todos los temas quedaron con `parte`/`parentSlug` asignados; ver sección 8 si hace falta reconstruirlo).

### Temas — consulta pública/autenticada (`/api/topics`)
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/api/topics/structure` | Opcional | Árbol jerárquico (Asignatura → Parte → Sección → Subtemas) usado por `Sidebar.tsx`. Las asignaturas van ordenadas por nombre y los temas sin asignatura al final, en el grupo «Otros temas» (`id: null`). El sidebar solo muestra el nivel de asignatura cuando hay más de un grupo. Para estudiantes filtra con `filterVisibleTopics` (visibilidad por curso); sin usuario reconocible, muestra todo (fallback permisivo) |
| GET | `/api/topics/visible` | Bearer | Lista plana de slugs visibles según los cursos del usuario; sin token devuelve `{ topics: [] }` |

### Páginas relevantes (no API)
- `GET /temas/[slug]` (`src/app/temas/[slug]/page.tsx`): server component que trae el `Topic` por slug directo de Prisma (sin pasar por la API `/api/topics/*`) y renderiza sus `contents`/`links`. **No filtra por visibilidad de grupo** — cualquier usuario autenticado (protegido solo por el middleware) que conozca la URL puede ver el contenido aunque el sidebar no se lo muestre. Si se requiere ocultamiento estricto, hay que añadir esa verificación aquí.
- `GET /admin/dashboard/temas/[id]`: editor de contenido de un tema, dentro del panel (protegido por el layout del panel y por la API `/api/admin/topics/[id]`). `GET /perfil/tema/[id]` solo redirige ahí.

### Marcos de interfaz
- **Panel** (`/admin/dashboard/*`): el `layout.tsx` del panel pinta `AdminFrame`, con la cabecera (Ver sitio, usuario, tema, Salir) y las pestañas `AdminNav` (Asignaturas · Temas · Periodos · Cursos · Usuarios). Cada página envuelve su contenido en `AdminShell({ title, subtitle, breadcrumbs, actions })`, que pinta la ruta de migas, el título y los botones. Una página nueva del panel solo necesita su `page.tsx` (con `requireAdminPage()`) y `AdminShell`; para una sección nueva, añadirla a `SECTIONS` en `AdminShell.tsx`.
- **Estudiante** (`/perfil`, `/lecturas`): `StudentHeader` (Inicio, Mis lecturas con avisos sin leer, Perfil, Panel si es admin, tema, Salir). El temario (`/`, `/temas/*`) sigue usando `Sidebar`.
- **Confirmaciones**: `useConfirm()` de `src/components/ui/ConfirmDialog.tsx` devuelve `{ confirm, dialog }`. `await confirm({ title, body, confirmLabel, tone: "danger" })` resuelve `true`/`false`, y hay que renderizar `{dialog}` en el componente. No usar `window.confirm`.
- **Ayudas en contexto**: `<HelpTip id="…" />` (`src/components/ui/HelpTip.tsx`) muestra un «?» que abre una burbuja (cierra con Escape o al pulsar fuera). Los textos están todos en `src/lib/ayuda.ts` (`AYUDA`, tipado: un `id` inexistente no compila) y deben coincidir con `docs/MANUAL_USUARIO.md`. Para una ayuda nueva: agregar la entrada en `AYUDA` y poner el componente junto al título o la etiqueta. Se usa en todo el panel de administración (asignaturas, periodos, temas, editor de temas, curso y sus tres pestañas). La pestaña Lecturas tiene además la lista de pasos `SetupChecklist` de `CourseReading.tsx`.
- **Tema claro/oscuro**: `data-theme` en `<html>` y `localStorage.theme`. El layout raíz lo aplica antes de pintar y `useDarkMode()` lo cambia. Los campos de formulario sin estilos propios toman los colores del tema por una regla `@layer base` en `globals.css`.
- **Avisos de lecturas**: tras responder, tomar una lectura o marcar avisos como leídos, la página llama a `notifyNotificationsChanged()`. `Sidebar` y `StudentHeader` escuchan ese evento y refrescan el contador sin recargar.

## 6. Puntos de fragilidad / riesgos conocidos

1. **`PUT /api/admin/topics/[id]` borra y recrea `contents` y `links`** en cada guardado, pero lo hace dentro de una única `prisma.$transaction` (con `createMany`): si algo falla, el tema conserva su contenido anterior. Antes de guardar se valida el tipo de bloque y las URLs.
2. **Autenticación centralizada** en `src/lib/session.ts` (ver sección 4). `auth/me` y `auth/logout` aún tienen lógica propia; si se modifica el manejo de sesiones, revisar ambas.
3. **`JWT_SECRET` no se usa** — es una variable de entorno heredada del nombre (ya se eliminó la constante con valor por defecto de `lib/auth.ts`); el mecanismo de sesión no la consume. No confundir con un sistema JWT real al depurar.
4. **Visibilidad por curso aplicada también en `/temas/[slug]`**: la página valida la sesión contra la BD y responde 404 si el tema está oculto en todos los cursos del estudiante (admin/teacher ven todo). Criterio idéntico al de `topics/structure` (`filterVisibleTopics`).
5. **La lista de temas en `topics/sync/route.ts` está duplicada** respecto a la base de datos real; mantenerla sincronizada manualmente si cambia el temario.
6. **`ClassLayout.tsx`** existe pero no está siendo usado por `temas/[slug]/page.tsx` (que reimplementa un layout similar inline). Verificar si sigue en uso antes de modificarlo o eliminarlo.
7. Contraseñas de estudiantes cargados vía CSV son su número de documento en texto — comunicar esto a los estudiantes para que las cambien (no hay flujo de cambio de contraseña implementado actualmente).
8. ~~Enlace roto a `/calendario`~~ — eliminado del sidebar.
9. **Validación básica de URLs**: los videos deben ser `https://` y los materiales/enlaces `http(s)://` o rutas relativas del sitio (`src/lib/url.ts`), tanto al guardar (`PUT`, error 400) como al renderizar (los bloques inválidos preexistentes no se muestran). No hay whitelist de dominios: cualquier URL `https` embebible funciona (YouTube, Google Drive `/preview`, etc.). Los permisos de acceso (p. ej. un archivo de Drive privado) los maneja Google del lado del iframe.

## 7. Variables de entorno

Definidas en `.env` (no versionado). Claves usadas:

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Cadena de conexión PostgreSQL para Prisma |
| `JWT_SECRET` | Definida pero no utilizada por el código de autenticación actual (ver sección 6.3) |
| `NODE_ENV` | Controla `secure` de la cookie y nivel de logging de Prisma |
| `CRON_SECRET` | Secreto que Vercel Cron envía a `/api/cron/finalize-courses`. Hay que crearlo en Vercel; sin él el cron responde 401 |
| `RELAY_SECRET` | Secreto compartido con el relé de Apps Script (`scripts/relay-lecturas/`) para `/api/cron/lecturas/*`. Sin él esos endpoints responden 401 |
| `READING_LINK_SECRET` | Firma de los enlaces «Acepto / No acepto» de los correos. Sin ella los correos no traen enlaces y el estudiante responde con su sesión |
| `APP_URL` | URL pública de la página (sin `/` final), usada en los enlaces de los correos |

## 8. Comandos y flujo de trabajo

El despliegue en Vercel, la primera instalación, los respaldos y la solución de problemas están en `docs/GUIA_DESPLIEGUE.md`.

```bash
cd "CursoModelosEstocásticos/curso_modelos_estocasticos"
npm install
npm run dev          # servidor de desarrollo con Turbopack
npm run build         # build de producción
npm start              # servir build de producción
npm run lint            # Biome check
npm run format           # Biome format --write
npm run seed              # crea usuario admin (admin1@example.com / clave123) vía prisma/seed.js
npm test                    # pruebas unitarias (Vitest) de src/lib/lecturas: sorteo, fechas, validación y pesos
```

### Migraciones de base de datos
```bash
npx prisma migrate dev --name <nombre>   # crear y aplicar una migración en desarrollo
npx prisma migrate deploy                 # aplicar migraciones pendientes en producción
npx prisma studio                          # explorador visual de datos
```

Migraciones existentes (`prisma/migrations/`): esquema inicial, relación sesión-usuario, campo `grupo`, modelo `Topic`, visibilidad por grupo, `parentSlug`/`parte`/editor de temas (`add_topic_editor`).

Módulos 4.1 y 4.3: `add_subject`, `add_subject_slug` y `add_courses` (todas aditivas).

### Backfill de cursos (módulo 4.3)
`prisma/backfill-courses.js` convierte los grupos actuales en cursos: asocia los temas sin asignatura a la asignatura indicada, crea el periodo, un curso por cada valor de `User.grupo > 0`, matricula a cada estudiante en el curso de su grupo y copia `visibleGroup1/2 = false` a `CourseTopic`. Es idempotente y tiene `--dry-run`. Haz un respaldo con `pg_dump` antes de ejecutarlo en producción:

```bash
SUBJECT_CODE=<código> SUBJECT_NAME="Modelos Estocásticos" \
PERIOD_NAME=<p. ej. 2026-2S> PERIOD_START=AAAA-MM-DD PERIOD_END=AAAA-MM-DD \
node prisma/backfill-courses.js --dry-run   # luego sin --dry-run
```

### Backfill de jerarquía (histórico, ya no está en el repo)
La asignación de `parte` y `parentSlug` a los temas ya existentes se hizo con un script puntual (`prisma/migrate-hierarchy.js`), ejecutado una sola vez (`node prisma/migrate-hierarchy.js`) y borrado del repositorio tras confirmar que los 122 temas quedaron correctamente etiquetados (121 con `parte`, 84 con `parentSlug` — los que no tienen `parentSlug` son los temas raíz). El script asignaba `parte` según rangos de `order` y `parentSlug` según un mapa fijo `childSlug → parentSlug` codificado en el propio archivo. Si se necesita reconstruir la jerarquía desde cero (p. ej. tras un reseed completo), habría que recrear un script equivalente basándose en este historial.

## 9. Convenciones de estilo

- Formateo/lint gestionado por **Biome** (`biome.json`), no ESLint/Prettier.
- Estilos con Tailwind CSS 4 + variables CSS personalizadas definidas en `globals.css` (`--color-background`, `--color-header`, `--color-accent`, etc.), con soporte de tema oscuro vía atributo `data-theme` en `<html>` y persistencia en `localStorage('theme')`.
- Componentes de página bajo `src/app/**/page.tsx` siguen la convención de App Router de Next.js; los que usan hooks de React llevan la directiva `"use client"` al inicio del archivo.

## 10. Cómo extender el proyecto (guía rápida)

- **Añadir un nuevo tipo de contenido** (además de TEXT/VIDEO/MATERIAL): actualizar `BlockType`/`BLOCKS` en `admin/dashboard/temas/[id]/TopicEditorClient.tsx`, el `switch`/if-chain de renderizado en `temas/[slug]/page.tsx`, y considerar si `Content.type` debería pasar a ser un `enum` en `schema.prisma` (actualmente es `String` libre).
- **Añadir un nuevo rol**: no hay enum que actualizar en Prisma (es `String`), pero sí revisar todas las comprobaciones `role === 'admin'` / `role === 'teacher'` dispersas en las rutas API y en `Sidebar.tsx`, `StudentHeader.tsx` y `perfil/page.tsx`.
- **Cambiar la duración de la sesión**: `getTokenExpiration()` en `src/lib/auth.ts` (actualmente 7 días) y el `maxAge` de la cookie en `login` deben modificarse juntos.
- **Reestructurar el temario**: actualizar el array `allTopics` en `src/app/api/admin/topics/sync/route.ts` y volver a ejecutar "Sincronizar" desde el panel de administración; si cambian relaciones padre-hijo a gran escala, considerar un script de backfill puntual (ver sección 8) en vez de editarlas una por una desde **Panel → Temas**.
- **Agregar soporte para otro formato de fórmulas o de video**: la lógica de parseo LaTeX vive en `src/components/LatexContent.tsx` (regex para `$$...$$` y `$...$`); la lógica de reproducción de video vive directo en el `<iframe>` de `temas/[slug]/page.tsx`, sin capa de validación intermedia.

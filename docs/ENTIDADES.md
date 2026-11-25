# Entidades del Sistema

**Proyecto:** Curso de Modelos Estocásticos y Simulación en Computación y Comunicaciones  
**Documento base:** `docs/REQUISITOS.md`  
**Versión:** 1.1  
**Estado:** Propuesta de modelo de datos. Implementadas: `Subject` (módulo 4.1); `AcademicPeriod`, `Course`, `CourseEnrollment`, `CourseTopic` (módulo 4.3); `Material` (mínimo), `Chapter`, `CourseReading`, `ChapterProcess`, `ChapterCandidate`, `ChapterAssignment`, `ReadingParticipant`, `Notification` y `EmailOutbox` (módulo 4.5).

Las tablas de la sección 4 describen el **modelo objetivo**. Cuando una entidad ya está implementada, su apartado indica el estado real en `prisma/schema.prisma` y en qué se diferencia del objetivo.

---

## 1. Convenciones

- Todos los identificadores son `String @id @default(cuid())`.
- Las entidades principales incluyen `createdAt` y `updatedAt`, salvo las tablas puente.
- Las fechas y plazos se interpretan en la zona horaria `America/Bogota`.
- `User` **no almacena contraseña**. La autenticación se realiza con Google Workspace.
- El rol **Profesor** no se crea como rol separado: comparte el rol `ADMIN`.
- **Monitor** no es un rol global: es una designación por curso mediante `CourseEnrollment.isMonitor`.
- `Asignatura` es la entidad padre. `Curso` es una asignatura ofrecida en un periodo y grupo.
- El curso **hereda las fechas del periodo académico**.

### 1.1 Equivalencias de nombres

| Término del dominio | Modelo en Prisma | Origen |
|---|---|---|
| Asignatura | `Subject` | Nueva |
| Tema | `Topic` | Existente |
| Contenido | `Content` | Existente |
| Curso | `Course` | Nueva |
| Periodo académico | `AcademicPeriod` | Nueva |

`Topic` **es el mismo concepto que Tema**; es el nombre técnico que ya utiliza el proyecto. No se crea un modelo `Tema` separado para no duplicar la entidad ni romper las consultas existentes como `prisma.topic`. De igual forma, `Content` es Contenido.

La jerarquía del temario queda así:

```text
Subject (Asignatura)
  └── Topic (Tema)
        └── Content (Contenido)
              └── ContentResource (recursos)
```

El esquema actual solo tiene `Topic` y `Content`; le falta el nivel padre `Subject`, que es lo que permite distinguir a qué asignatura pertenece cada tema.

---

## 2. Enumeraciones

```prisma
enum Role {
  ADMIN
  STUDENT
}

enum CourseStatus {
  ACTIVE
  FINALIZED
}

enum ResourceKind {
  LINK
  FILE
}

enum CandidateStatus {
  PENDING
  ACCEPTED
  REJECTED
  EXPIRED
}

enum ChapterProcessStatus {
  PUBLISHED
  OPEN
  ASSIGNED
  CLOSED
}

enum GradeSource {
  MANUAL
  TASK_AVERAGE
}

enum NotificationType {
  TASK_ENABLED
  READING_LIST
  READING_TURN
  READING_OPEN
}
```

---

## 3. Resumen de cambios frente al esquema actual

| Modelo actual | Destino |
|---|---|
| `User` | **Fase actual (4.3): aditiva** — se añaden `firstName`, `lastName` y `documentId` (opcionales) y la relación `enrollments`; conserva `name`, `password`, `role` como `String` y `grupo` (obsoleto, sincronizado con la matrícula). Objetivo futuro: sin `password` ni `grupo`, con `role` como enum. |
| `Session` | Se conserva. |
| `Topic` | **Fase actual: aditiva** — `subjectId` opcional (4.1) y relación `courseTopics` (4.3); conserva `title`, `slug`, `parte`, `parentSlug` y `visibleGroup1/2` (obsoletos, solo como respaldo). Objetivo futuro: pertenecer a `Subject` de forma obligatoria y subtemas por FK. |
| `Content` | **Fase actual: sin cambios** (`type`/`content`). Objetivo futuro: `name`, `body` y recursos asociados. |
| `Link` | **Fase actual: sin cambios.** Objetivo futuro: reemplazar por `ContentResource` o `Material` + `MaterialTopic`. |
| `Subject` | **Nueva, implementada (fase 4.1).** Relación `courses` añadida en 4.3. |
| `AcademicPeriod`, `Course`, `CourseEnrollment`, `CourseTopic` | **Nuevas, implementadas (módulo 4.3).** Migración `add_courses`. |
| `Material` (mínimo), `Chapter`, `CourseReading`, `ChapterProcess`, `ChapterCandidate`, `ChapterAssignment`, `Notification` | **Nuevas, implementadas (módulo 4.5).** Migración `add_readings`. Además, `ReadingParticipant` y `EmailOutbox`, que no estaban en la propuesta. |
| — | Las demás entidades (resto de la biblioteca, tareas, evaluación, bonos, asistencia, auditoría) siguen siendo propuesta futura. |

### 3.1 Entidades existentes y nuevas

| Entidad | Origen |
|---|---|
| `User` | Existente, modificada (aditivo: `firstName`, `lastName`, `documentId`) en módulo 4.3 |
| `Session` | Existente |
| `Topic` | Existente, modificada (aditivo: `subjectId`) en fase 4.1 |
| `Content` | Existente (sin cambios en fase 4.1) |
| `Subject` | Nueva, **implementada (fase 4.1)** |
| `AcademicPeriod` | Nueva, **implementada (módulo 4.3)** |
| `Course` | Nueva, **implementada (módulo 4.3)** |
| `CourseEnrollment` | Nueva, **implementada (módulo 4.3)** |
| `CourseTopic` | Nueva, **implementada (módulo 4.3)** |
| `ContentResource` | Nueva |
| `MaterialCategory` | Nueva |
| `Material` | Nueva, **implementada (módulo 4.5)** — versión mínima |
| `MaterialTopic` | Nueva |
| `CourseReading` | Nueva, **implementada (módulo 4.5)** |
| `Chapter` | Nueva, **implementada (módulo 4.5)** |
| `ChapterProcess` | Nueva, **implementada (módulo 4.5)** |
| `ChapterCandidate` | Nueva, **implementada (módulo 4.5)** |
| `ChapterAssignment` | Nueva, **implementada (módulo 4.5)** |
| `Task` | Nueva |
| `TaskOffering` | Nueva |
| `TaskAttachment` | Nueva |
| `TaskRange` | Nueva |
| `TaskRangeTask` | Nueva |
| `EvaluationItem` | Nueva |
| `EvaluationAssignment` | Nueva |
| `FinalGrade` | Nueva |
| `BonusConcept` | Nueva |
| `Bonus` | Nueva |
| `ClassSession` | Nueva |
| `ClassSessionContent` | Nueva |
| `Attendance` | Nueva |
| `Notification` | Nueva, **implementada (módulo 4.5)** |
| `PushSubscription` | Nueva, opcional |
| `AuditLog` | Nueva |

---

## 4. Entidades

### 4.1 Identidad y acceso

#### `User` — existente, modificado

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `email` | `String @unique` | Correo registrado por el administrador; se usa para el SSO. |
| `firstName` | `String` | Nombres. |
| `lastName` | `String` | Apellidos. |
| `documentId` | `String? @unique` | Documento de identificación. |
| `role` | `Role` | `ADMIN` o `STUDENT`. Profesor = ADMIN. |
| `image` | `String?` | Foto o avatar opcional. |
| `createdAt` | `DateTime` | Fecha de creación. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

Relaciones: sesiones, matrículas, notificaciones, suscripciones push, bonos creados, auditoría, calificaciones finales sobrescritas, candidaturas y asignaciones de lectura, asistencia y asignaciones de evaluación.

Regla: **no existe el campo `password`**.

> **Estado real (módulo 4.3, aditivo):** `User` conserva `name String?`, `password String` (login por contraseña), `role String` (`admin`/`teacher`/`student`) y `grupo Int` (obsoleto). Se añadieron `firstName String?`, `lastName String?`, `documentId String? @unique` y la relación `enrollments CourseEnrollment[]`. Los tres campos nuevos son opcionales porque los usuarios anteriores solo tienen `name`; al matricular un estudiante se rellenan y `name` se sincroniza como `"firstName lastName"`. Un estudiante creado desde un curso recibe como contraseña inicial su documento. `grupo` se recalcula con la matrícula activa más reciente para que el código anterior siga funcionando si hay que revertir el despliegue.
>
> Reglas implementadas: los estudiantes solo se crean matriculándolos en un curso; no se puede eliminar un usuario que tenga matrículas (relación `Restrict`), solo desactivar la matrícula.

#### `Session` — existente

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `userId` | `String` | Usuario autenticado. |
| `token` | `String @unique` | Token de sesión. |
| `expiresAt` | `DateTime` | Vencimiento. |
| `createdAt` | `DateTime` | Fecha de creación. |

Relación: `user` con `onDelete: Cascade`.

#### `Notification` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `userId` | `String` | Destinatario. |
| `type` | `NotificationType` | Tipo de notificación. |
| `title` | `String` | Título. |
| `body` | `String @db.Text` | Contenido. |
| `readAt` | `DateTime?` | Fecha de lectura. |
| `emailSentAt` | `DateTime?` | Fecha de envío por correo. |
| `createdAt` | `DateTime` | Fecha de creación. |

Tipos: tarea habilitada, lista de candidatos, turno de lectura y capítulo abierto. Las calificaciones no generan notificación.

> **Estado real (módulo 4.5):** implementada con `type String` (`READING_LIST`, `READING_TURN`, `READING_OPEN`, `READING_ASSIGNED`; se agregarán los de tareas), `link String?` (ruta a la que lleva el aviso) y sin `emailSentAt`: el correo va por la cola `EmailOutbox` (ver §4.5). Índice `(userId, readAt)` para contar los no leídos.

#### `PushSubscription` — nueva, opcional

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `userId` | `String` | Usuario. |
| `endpoint` | `String @unique` | Endpoint de Web Push. |
| `p256dh` | `String` | Clave pública. |
| `auth` | `String` | Secreto de autenticación. |
| `createdAt` | `DateTime` | Fecha de creación. |

Se incluye porque Web Push podrá habilitarse como canal adicional.

---

### 4.2 Núcleo académico

#### `Subject` — nueva · **IMPLEMENTADA (fase aditiva 4.1)**

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String @id @default(cuid())` | Identificador. |
| `code` | `String @unique` | Código único de la asignatura. |
| `slug` | `String @unique` | Identificador legible para URLs (migración `add_subject_slug`). |
| `name` | `String` | Nombre. |
| `credits` | `Int @default(0)` | Créditos. |
| `objective` | `String @db.Text` | Objetivo general. |
| `specificObjectives` | `String[] @default([])` | Objetivos específicos (arreglo nativo de PostgreSQL). |
| `createdAt` | `DateTime @default(now())` | Fecha de creación. |
| `updatedAt` | `DateTime @updatedAt` | Fecha de actualización. |

Relaciones: `topics Topic[]` (4.1) y `courses Course[]` (4.3). A futuro: tareas e ítems de evaluación.

Reglas:

- Se puede eliminar solo si no tiene cursos activos (409 en caso contrario) y con confirmación explícita.
- Al eliminarla, en una sola transacción se borran sus cursos finalizados (con sus matrículas y `CourseTopic`) y sus temas **no se borran**: se desasocian poniendo `Topic.subjectId = null` (`onDelete: SetNull`). La relación `Course → Subject` es `Restrict`, así que la base de datos impide borrar una asignatura con cursos si se intenta fuera de ese flujo.

> **Estado**: implementada en `prisma/schema.prisma` (migraciones `add_subject` y `add_subject_slug`).

#### `AcademicPeriod` — nueva · **IMPLEMENTADA (módulo 4.3)**

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `name` | `String @unique` | Nombre del periodo, por ejemplo `2026-1S`. |
| `startDate` | `DateTime @db.Date` | Fecha de inicio. |
| `endDate` | `DateTime @db.Date` | Fecha final. |
| `createdAt` | `DateTime` | Fecha de creación. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

Relación: `courses Course[]`.

Reglas:

- `startDate` debe ser anterior a `endDate`. Las fechas son de solo día (`@db.Date`) y se interpretan en hora de Bogotá.
- No se puede eliminar un periodo que tenga cursos (`Course → AcademicPeriod` es `Restrict`).
- Si al editar el periodo alguna fecha de publicación de `CourseTopic` queda fuera del nuevo rango, se guarda igual y se devuelve una advertencia.
- El día siguiente a `endDate` el cron finaliza los cursos activos del periodo.

#### `Course` — nueva · **IMPLEMENTADA (módulo 4.3)**

Grupo y curso son equivalentes: puede haber 2 o 3 cursos de la misma asignatura en un periodo, uno por grupo.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `subjectId` | `String` | Asignatura (`onDelete: Restrict`). |
| `periodId` | `String` | Periodo académico (`onDelete: Restrict`). |
| `group` | `String` | Grupo o sección (`"1"`, `"2"`, `"A"`…; máximo 20 caracteres). |
| `status` | `CourseStatus` | `ACTIVE` o `FINALIZED`. Por defecto `ACTIVE`. |
| `finalizedAt` | `DateTime?` | Fecha de finalización. |
| `reactivatedAt` | `DateTime?` | Fecha de la última reactivación manual. Si es posterior al cierre del periodo, el cron no vuelve a finalizar el curso. |
| `exportedAt` | `DateTime?` | Fecha de la última exportación a Excel. Es requisito para purgar. |
| `purgedAt` | `DateTime?` | Fecha de purga. El curso se conserva como registro histórico sin matrículas ni `CourseTopic`. |
| `createdAt` | `DateTime` | Fecha de creación. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

Restricción: `@@unique([subjectId, periodId, group])`.

Relaciones implementadas: asignatura, periodo, `enrollments CourseEnrollment[]` y `topics CourseTopic[]`. A futuro: tareas habilitadas, rangos de tareas, lectura, bonos, clases, asignaciones de evaluación y notas finales.

Reglas:

- No tiene fechas propias: las hereda del periodo.
- Se finaliza automáticamente el día siguiente a `endDate` del periodo (cron diario `/api/cron/finalize-courses`, 00:30 hora de Bogotá), o manualmente por el administrador.
- Un curso finalizado queda en solo lectura: toda escritura sobre él responde 409. Se puede reactivar mientras no esté purgado.
- Se puede eliminar solo si no tiene estudiantes ni registros académicos (hoy: ninguna matrícula, activa o no).
- Purga: solo si está finalizado, se exportó antes y el administrador escribe la etiqueta exacta del curso (`CÓDIGO · PERIODO · Grupo N`).

#### `CourseEnrollment` — nueva · **IMPLEMENTADA (módulo 4.3)**

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `courseId` | `String` | Curso (`onDelete: Cascade`). |
| `userId` | `String` | Estudiante (`onDelete: Restrict`). |
| `active` | `Boolean @default(true)` | Matrícula activa. |
| `isMonitor` | `Boolean @default(false)` | Designación como Monitor del curso. |
| `enrolledAt` | `DateTime @default(now())` | Fecha de matrícula. |
| `deactivatedAt` | `DateTime?` | Fecha de desactivación. |

Restricción: `@@unique([courseId, userId])`.

Reglas:

- Un estudiante puede estar en varios cursos.
- No puede repetirse en el mismo curso. Matricular de nuevo a alguien con la matrícula desactivada la reactiva.
- Matricular con un correo ya registrado reutiliza la cuenta. Se rechaza si el correo es de un administrador, si el documento pertenece a otra cuenta o si el correo ya tiene otro documento.
- Desactivar la matrícula conserva la cuenta y el historial.
- `isMonitor` solo aplica al curso correspondiente.
- Cada cambio de matrícula recalcula `User.grupo` (campo obsoleto).

---

#### `CourseTopic` — nueva · **IMPLEMENTADA (módulo 4.3)**

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `courseId` | `String` | Curso (`onDelete: Cascade`). |
| `topicId` | `String` | Tema de la asignatura del curso (`onDelete: Cascade`). |
| `visible` | `Boolean @default(true)` | Visibilidad del tema para los estudiantes del curso. Reemplaza a `Topic.visibleGroup1/2`. |
| `publishDate` | `DateTime? @db.Date` | Fecha de publicación informativa (no restringe el acceso). Si cae fuera del periodo se guarda con advertencia. |

Restricción: `@@unique([courseId, topicId])`. Sin fila, el tema es visible y no tiene fecha: el curso hereda el temario sin duplicarlo (RF-ASG-05).

Regla de visibilidad para estudiantes:

- Un tema es visible si **alguna** de sus matrículas activas, en un curso no purgado de la asignatura del tema, no lo oculta.
- Los temas sin asignatura y los estudiantes sin matrícula siguen la regla anterior por `User.grupo` y `visibleGroup1/2`.
- Administradores y profesores ven todo.

Esta entidad no estaba en la propuesta original del modelo; se añadió en el módulo 4.3 para reemplazar la visibilidad por grupo.

### 4.3 Temario y contenidos

#### `Topic` — existente, **modificado de forma aditiva**

Estado real del esquema (`prisma/schema.prisma`). En la fase aditiva 4.1 se conservan todos los campos originales del proyecto y solo se añade `subjectId` opcional. No se renombró `title` a `name` ni se eliminó la jerarquía por strings (`parte`/`parentSlug`), para no romper el sidebar, la página de temas, el editor ni el endpoint de sincronización existentes.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String @id @default(cuid())` | Identificador. |
| `slug` | `String @unique` | Identificador legible para URLs. |
| `title` | `String` | Título del tema (nombre). |
| `order` | `Int @default(0)` | Orden de presentación. |
| `parte` | `String?` | Agrupación de alto nivel (p. ej. "Parte 1: Vectores Aleatorios"). |
| `parentSlug` | `String?` | Slug del tema padre, para subtemas (jerarquía por string). |
| `subjectId` | `String?` | **Nuevo (aditivo).** Asignatura a la que pertenece. Opcional: los temas pueden existir sin asignatura. |
| `visibleGroup1` | `Boolean @default(true)` | **Obsoleto (4.3).** Visibilidad para el grupo 1; solo se usa para temas sin asignatura o estudiantes sin matrícula. |
| `visibleGroup2` | `Boolean @default(true)` | **Obsoleto (4.3).** Visibilidad para el grupo 2; mismo uso que `visibleGroup1`. |
| `createdAt` | `DateTime @default(now())` | Fecha de creación. |
| `updatedAt` | `DateTime @updatedAt` | Fecha de actualización. |

Relaciones: `contents Content[]`, `links Link[]`, `subject Subject?` (4.1, `onDelete: SetNull`) y `courseTopics CourseTopic[]` (4.3).

Notas sobre el modelo objetivo (futuro, no implementado en esta fase):

- El diseño objetivo contemplaba `name` en lugar de `title`, `parentTopicId` (FK) en lugar de `parentSlug` (string), `@@unique([subjectId, slug])` y la eliminación de `visibleGroup1/2`. Esos cambios se difieren para no romper el código actual; migrar a ellos es trabajo de una fase posterior.

#### `Content` — existente, **sin cambios en la fase aditiva 4.1**

Estado real del esquema (`prisma/schema.prisma`). El módulo 4.1 no modifica `Content`; se documenta aquí tal como existe hoy.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String @id @default(cuid())` | Identificador. |
| `topicId` | `String` | Tema. |
| `type` | `String` | Tipo de contenido: `"TEXT"`, `"VIDEO"` o `"MATERIAL"` (string libre, sin enum). |
| `content` | `String @db.Text` | Texto (con posibles delimitadores LaTeX), URL de video o URL de material según el `type`. |
| `order` | `Int @default(0)` | Orden dentro del tema. |

Relación: `topic Topic` con `onDelete: Cascade`.

Notas sobre el modelo objetivo (futuro, no implementado en esta fase):

- El diseño objetivo contemplaba renombrar a `name`/`body`, añadir `createdAt`/`updatedAt` y mover los recursos a un modelo `ContentResource` (reemplazando `Link`). Esos cambios se difieren a una fase posterior; hoy los enlaces siguen viviendo en el modelo `Link` y los recursos de contenido en el propio campo `content`.

#### `ContentResource` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `contentId` | `String` | Contenido. |
| `kind` | `ResourceKind` | Enlace o archivo. |
| `title` | `String` | Título del recurso. |
| `url` | `String?` | URL externa. |
| `filePath` | `String?` | Ruta del archivo subido. |
| `order` | `Int` | Orden. |

Regla: debe tener `url` o `filePath`, al menos uno.

---

### 4.4 Biblioteca digital

#### `MaterialCategory` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `name` | `String @unique` | Nombre de la categoría. |
| `createdAt` | `DateTime` | Fecha de creación. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

Catálogo global reutilizable por todos los cursos.

#### `Material` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `name` | `String` | Nombre del material. |
| `author` | `String` | Autor. |
| `categoryId` | `String` | Categoría. |
| `url` | `String?` | Enlace externo. |
| `filePath` | `String?` | Archivo subido. |
| `createdAt` | `DateTime` | Fecha de creación. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

Regla: debe tener `url` o `filePath`, al menos uno.

Relaciones: categoría, temas asociados, tareas que lo enlazan y lecturas de curso.

> **Estado real (módulo 4.5, versión mínima):** `Material { id, name, url, createdAt, updatedAt }` con `chapters` y `courseReadings`. `url` es obligatoria (http(s) o ruta del sitio); `author`, `categoryId` y `filePath` se agregarán con el módulo 4.2 como columnas opcionales, sin migrar datos. En la interfaz se llama «Libro». No se puede eliminar si un curso lo usa o si tiene sorteos.

#### `MaterialTopic` — nueva, tabla puente

| Campo | Tipo | Descripción |
|---|---|---|
| `materialId` | `String` | Material. |
| `topicId` | `String` | Tema. |

Restricción: `@@id([materialId, topicId])`.

Un material puede asociarse a varios temas.

---

### 4.5 Lecturas

#### `CourseReading` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `courseId` | `String @unique` | Curso. |
| `materialId` | `String` | Libro de la biblioteca. |
| `createdAt` | `DateTime` | Fecha de creación. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

Regla: cada curso tiene **una única lectura**.

> **Estado real:** implementada. `Course → CourseReading` en cascada; `Material` con `Restrict`. El libro del curso no se puede cambiar ni quitar si el curso ya tiene sorteos.

#### `Chapter` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `materialId` | `String` | Libro al que pertenece. |
| `name` | `String` | Nombre del capítulo. |
| `startPage` | `Int` | Página inicial. |
| `endPage` | `Int` | Página final. |
| `order` | `Int` | Orden. |

Restricción: `@@unique([materialId, name])`.

Los capítulos pertenecen al libro y se reutilizan en todos los cursos donde se asigne.

> **Estado real:** implementada. `order @default(0)`; se valida `startPage <= endPage` (enteros positivos). Cascada desde `Material`; un capítulo con sorteos no se puede eliminar (`ChapterProcess → Chapter` es `Restrict`).

#### `ChapterProcess` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `chapterId` | `String` | Capítulo. |
| `courseId` | `String` | Curso. |
| `roundNumber` | `Int` | Número de ronda. |
| `status` | `ChapterProcessStatus` | Estado del proceso. |
| `publishedAt` | `DateTime?` | Fecha de publicación de la lista. |
| `openUntil` | `DateTime?` | Fin de la apertura de 24 horas. |
| `createdAt` | `DateTime` | Fecha de creación. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

Restricción: `@@unique([chapterId, courseId, roundNumber])`.

Estados:

- `PUBLISHED`: lista de candidatos publicada.
- `OPEN`: capítulo vacante abierto durante 24 horas.
- `ASSIGNED`: capítulo asignado.
- `CLOSED`: cerrado sin asignación.

> **Estado real:** implementada con un estado adicional, **`DRAFT`** (lista generada, aún sin publicar: RF-LEC-07 pide generar y publicar manualmente). `roundNumber @default(1)`. Se puede abrir una ronda nueva del capítulo solo si la anterior quedó `CLOSED` o su asignado no cumplió (`ChapterAssignment.outcome = FAILED`). Índice `(courseId, status)`.

#### `ChapterCandidate` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `processId` | `String` | Proceso del capítulo. |
| `studentId` | `String` | Estudiante candidato. |
| `position` | `Int` | Posición 1, 2 o 3. |
| `status` | `CandidateStatus` | Estado del turno. |
| `turnExpiresAt` | `DateTime?` | Vencimiento del turno. |
| `respondedAt` | `DateTime?` | Fecha de respuesta. |

Restricciones:

- `@@unique([processId, position])`
- `@@unique([processId, studentId])`

Reglas:

- Solo el candidato en primera posición puede aceptar.
- Si rechaza o vence, pasa el siguiente.
- La primera posición vence a las 23:59 del día de publicación.
- La segunda, a las 12:00 del día siguiente.
- La tercera, a las 18:00 del día siguiente a ese.

> **Estado real:** implementada con `respondedVia String?` (`session`, `link` o `system` para los vencimientos). Diferencias con las reglas de arriba:
> - **Plazos:** se fijan al publicar y no se mueven aunque el turno llegue antes (RF-LEC-08). Por decisión, el 3.º vence a las 18:00 **del mismo día que el 2.º**, como el sistema anterior en Apps Script; se cambia en `src/lib/lecturas/config.ts` (`TURN_DEADLINES`).
> - **Turno vigente:** el primer candidato `PENDING`. Solo él puede aceptar; cualquier candidato pendiente puede rechazar por adelantado.
> - **Al asignarse el capítulo:** los candidatos que no llegaron a tener turno quedan `PENDING` y la interfaz los muestra como «sin turno».

#### `ChapterAssignment` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `processId` | `String @unique` | Proceso. |
| `studentId` | `String` | Estudiante asignado. |
| `acceptedAt` | `DateTime` | Fecha de aceptación. |

Se crea cuando un candidato o un estudiante acepta el capítulo.

> **Estado real:** implementada con `outcome AssignmentOutcome` (`PENDING` | `COMPLETED` | `FAILED`) y `outcomeAt`, que registra el administrador («Cumplió» / «No cumplió»). `processId @unique` garantiza un solo ganador cuando dos estudiantes aceptan a la vez un capítulo abierto.

#### `ReadingParticipant` — nueva · **IMPLEMENTADA (módulo 4.5)**, no estaba en la propuesta

Peso de cada estudiante en los sorteos de un curso: las penalizaciones del sistema anterior en Apps Script.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `courseId` | `String` | Curso (cascada). |
| `userId` | `String` | Estudiante (`Restrict`). |
| `weight` | `Float @default(1.0)` | Peso en la ruleta del sorteo. |
| `lastParticipationAt` | `DateTime?` | Última vez que aceptó un capítulo. |
| `lastRecoveryOn` | `DateTime? @db.Date` | Último día de Bogotá en que se aplicó la recuperación. |
| `rejectedCount` | `Int` | Rechazos y turnos vencidos. |
| `completedCount` | `Int` | Lecturas marcadas como cumplidas. |
| `failedCount` | `Int` | Lecturas aceptadas y no cumplidas. |

Restricción: `@@unique([courseId, userId])`. Se crea al publicar la primera lista del curso.

Reglas (mismas fórmulas que `aut-sorteo-lecturas/Probabilidades.gs`, en `src/lib/lecturas/config.ts`):

- **Rechazar o dejar vencer el turno:** peso ×0,5.
- **Aceptar:** peso ×0,7 y se actualiza `lastParticipationAt`.
- **No cumplir:** peso ×0,5.
- **Recuperación:** una vez al día, quien nunca participó o lleva 3 semanas sin participar sube ×1,1, con tope 1,0.
- **Mínimo:** el peso nunca baja de 0,1.

Cómo entra el peso en el sorteo (RF-LEC-03):
1. Los elegibles son los estudiantes con matrícula activa que aún no han sido candidatos en el ciclo vigente.
2. Para cada posición se toman los que menos veces la han ocupado.
3. Entre ellos se elige por ruleta ponderada por el peso; con pesos iguales, es un sorteo uniforme.

Por eso la penalización cambia *cuándo* le toca a alguien dentro del ciclo, no *si* le toca.

#### `EmailOutbox` — nueva · **IMPLEMENTADA (módulo 4.5)**, no estaba en la propuesta

Cola de correos ya renderizados que envía el relé de Apps Script (`scripts/relay-lecturas/`).

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `to` | `String` | Destinatario; vacío = la propia cuenta del relé (avisos al curso con los estudiantes en `bcc`). |
| `bcc` | `String? @db.Text` | Destinatarios en copia oculta, separados por comas. |
| `subject` / `html` | `String` | Correo ya renderizado (lo encolado es lo que se envía). |
| `status` | `EmailStatus` | `PENDING`, `SENDING` (reservado por el relé), `SENT` o `ERROR`. |
| `attempts` | `Int` | Intentos; tras 5 queda en `ERROR`. |
| `leaseUntil` | `DateTime?` | Fin de la reserva; evita que dos ticks envíen el mismo correo. |
| `lastError` | `String?` | Último error informado por el relé. |
| `createdAt` / `sentAt` | `DateTime` | Encolado y envío. Los enviados se purgan a los 90 días. |

---

### 4.6 Tareas

#### `Task` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `subjectId` | `String` | Asignatura. |
| `name` | `String` | Nombre de la tarea. |
| `statement` | `String @db.Text` | Enunciado. |
| `materialId` | `String?` | Material de la biblioteca enlazado. |
| `topicId` | `String?` | Tema del temario. |
| `createdAt` | `DateTime` | Fecha de creación. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

La tarea se define en la asignatura y se habilita en los cursos mediante `TaskOffering`.

#### `TaskOffering` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `taskId` | `String` | Tarea. |
| `courseId` | `String` | Curso. |
| `publicationDate` | `DateTime?` | Fecha informativa de publicación. |
| `unlockAt` | `DateTime` | Fecha de desbloqueo. |
| `dueAt` | `DateTime` | Fecha de vencimiento. |
| `createdAt` | `DateTime` | Fecha de creación. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

Restricción: `@@unique([taskId, courseId])`.

Reglas:

- Antes de `unlockAt` la tarea no es visible para el estudiante.
- Entre `unlockAt` y `dueAt` está vigente.
- Después de `dueAt` sigue visible, marcada como vencida.

#### `TaskAttachment` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `taskOfferingId` | `String` | Tarea habilitada. |
| `kind` | `ResourceKind` | Enlace o archivo. |
| `title` | `String` | Título. |
| `url` | `String?` | URL externa. |
| `filePath` | `String?` | Archivo subido. |
| `order` | `Int` | Orden. |

Regla: debe tener `url` o `filePath`, al menos uno.

#### `TaskRange` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `courseId` | `String` | Curso. |
| `name` | `String` | Nombre del rango o corte. |
| `startDate` | `DateTime` | Inicio del rango de publicación. |
| `endDate` | `DateTime` | Fin del rango de vencimiento. |
| `evaluationItemId` | `String?` | Ítem de evaluación asociado o creado. |
| `createdAt` | `DateTime` | Fecha de creación. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

#### `TaskRangeTask` — nueva, tabla puente

| Campo | Tipo | Descripción |
|---|---|---|
| `taskRangeId` | `String` | Rango. |
| `taskOfferingId` | `String` | Tarea habilitada. |

Restricción: `@@id([taskRangeId, taskOfferingId])`.

El promedio aritmético simple de estas n tareas se registra como calificación del ítem de evaluación asociado. Las tareas sin calificación cuentan como cero.

---

### 4.7 Evaluación

#### `EvaluationItem` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `subjectId` | `String` | Asignatura. |
| `name` | `String` | Nombre del ítem. |
| `createdAt` | `DateTime` | Fecha de creación. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

Restricción: `@@unique([subjectId, name])`.

El ítem se define en la asignatura y se aplica en los cursos.

#### `EvaluationAssignment` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `courseId` | `String` | Curso. |
| `evaluationItemId` | `String` | Ítem. |
| `studentId` | `String` | Estudiante. |
| `percentage` | `Decimal @db.Decimal(5,2)` | Porcentaje individual. |
| `grade` | `Decimal? @db.Decimal(3,2)` | Calificación del ítem. |
| `gradeSource` | `GradeSource?` | Manual o promedio de tareas. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

Restricción: `@@unique([courseId, evaluationItemId, studentId])`.

Reglas:

- El porcentaje puede variar por estudiante.
- La suma distinta de 100% solo genera advertencia.
- La calificación va de 0.00 a 5.00.

#### `FinalGrade` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `courseId` | `String` | Curso. |
| `studentId` | `String` | Estudiante. |
| `calculated` | `Decimal @db.Decimal(3,2)` | Nota calculada. |
| `override` | `Decimal? @db.Decimal(3,2)` | Nota sobrescrita. |
| `overrideReason` | `String?` | Justificación. |
| `overriddenById` | `String?` | Usuario que sobrescribió. |
| `calculatedAt` | `DateTime` | Fecha de cálculo. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

Restricción: `@@unique([courseId, studentId])`.

La nota final es `override ?? calculated`, con dos decimales y redondeo estándar.

---

### 4.8 Bolsa de bonos

#### `BonusConcept` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `name` | `String @unique` | Nombre del concepto. |
| `createdAt` | `DateTime` | Fecha de creación. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

Catálogo global. No tiene límite fijo de diez conceptos.

#### `Bonus` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `courseId` | `String` | Curso. |
| `studentId` | `String` | Estudiante. |
| `conceptId` | `String?` | Concepto; nulo cuando es «Otro». |
| `description` | `String?` | Descripción libre para «Otro». |
| `points` | `Int` | Puntos. |
| `date` | `DateTime` | Fecha de los puntos. |
| `createdById` | `String` | Usuario que registró. |
| `createdAt` | `DateTime` | Fecha de creación. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

Reglas:

- `points` debe ser entero positivo.
- El total por estudiante y curso no puede superar 10 puntos.
- Máximo 4 bonos por estudiante y curso con concepto «Examen Lectura».
- Si `conceptId` es nulo, `description` es obligatoria.
- Monitor y Administrador pueden editar o eliminar con trazabilidad.

---

### 4.9 Asistencia

#### `ClassSession` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `courseId` | `String` | Curso. |
| `startsAt` | `DateTime` | Fecha y hora de realización. |
| `endsAt` | `DateTime?` | Hora de finalización opcional. |
| `topicId` | `String?` | Tema asociado. |
| `createdAt` | `DateTime` | Fecha de creación. |
| `updatedAt` | `DateTime` | Fecha de actualización. |

Relaciones: curso, tema, contenidos y asistencias. No se validan solapamientos.

#### `ClassSessionContent` — nueva, tabla puente

| Campo | Tipo | Descripción |
|---|---|---|
| `classSessionId` | `String` | Clase. |
| `contentId` | `String` | Contenido. |

Restricción: `@@id([classSessionId, contentId])`.

#### `Attendance` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `classSessionId` | `String` | Clase. |
| `studentId` | `String` | Estudiante. |
| `present` | `Boolean` | Presente o ausente. |

Restricción: `@@unique([classSessionId, studentId])`.

Se registra un registro por estudiante matriculado; los no seleccionados quedan como ausentes.

---

### 4.10 Auditoría

#### `AuditLog` — nueva

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `String` | Identificador. |
| `actorId` | `String?` | Usuario que realizó el cambio. |
| `action` | `String` | Crear, editar o eliminar. |
| `entity` | `String` | Entidad afectada. |
| `entityId` | `String` | Identificador del registro. |
| `oldValues` | `Json?` | Valores anteriores. |
| `newValues` | `Json?` | Valores nuevos. |
| `createdAt` | `DateTime` | Fecha del cambio. |

Se usa para calificaciones, bonos y asistencia.

---

## 5. Migración desde el esquema actual

### 5.1 Fase actual — migración aditiva 4.1 (implementada)

La implementación del módulo 4.1 se hizo de forma **aditiva y no destructiva**, sin borrar datos ni romper el código existente. Lo aplicado:

1. **Asignaturas:** se añadió la tabla `Subject` y la columna opcional `Topic.subjectId` (nullable, `ON DELETE SET NULL`). Migración `add_subject`. Los temas existentes quedan sin asignatura hasta que un administrador los asocie.
2. **Autenticación y usuarios:** **sin cambios.** Se conserva el login por contraseña (`User.password`), `role` como `String` (`admin`/`teacher`/`student`) y `User.grupo`. El SSO de Google queda fuera de alcance por ahora.
3. **Temas y contenidos:** **sin cambios destructivos.** `Topic` conserva `title`, `slug`, `parte`, `parentSlug`, `visibleGroup1/2`; `Content` conserva `type`/`content`; `Link` se mantiene.
4. **Datos existentes:** preservados. La migración solo agrega estructura; no reescribe ni elimina filas.

### 5.2 Fase actual — módulo 4.3, cursos y usuarios (implementada)

También aditiva y no destructiva. Migración `add_courses`:

1. **Nuevas tablas:** `AcademicPeriod`, `Course`, `CourseEnrollment` y `CourseTopic`, más el enum `CourseStatus`.
2. **Usuarios:** columnas opcionales `firstName`, `lastName` y `documentId` (única). No se toca `password`, `role` ni `grupo`.
3. **Datos existentes:** la migración no los modifica. La conversión de los grupos 1 y 2 en cursos la hace el script `prisma/backfill-courses.js`, que es idempotente y se ejecuta aparte (ver `docs/MANUAL_TECNICO.md`, «Backfill de cursos»).
4. **Compatibilidad:** `User.grupo` y `Topic.visibleGroup1/2` quedan como respaldo. Mientras un estudiante no tenga matrícula, la visibilidad sigue la regla anterior, así que desplegar antes del backfill no cambia lo que ven los estudiantes.

### 5.3 Fase actual — módulo 4.5, lecturas (implementada)

Migración `add_readings`, solo aditiva: nueve tablas nuevas y cuatro enums (`ChapterProcessStatus`, `CandidateStatus`, `AssignmentOutcome`, `EmailStatus`); no modifica tablas existentes. No hay datos que migrar: el sistema anterior (Apps Script + Sheets) se retira al empezar el siguiente periodo y sus sorteos no se importan.

### 5.4 Fase futura — migración al modelo objetivo completo (propuesta, no implementada)

Cuando se aborde el rediseño completo (resto de módulos), los pasos serían:

1. **Usuarios:** eliminar `password` y `name` (ya existen `firstName` y `lastName`); mapear `role`: `admin` y `teacher` a `ADMIN`, `student` a `STUDENT`; hacer obligatorios los campos de nombre.
2. **Grupos:** eliminar `User.grupo` (ya reemplazado por `Course.group` y `CourseEnrollment` en el módulo 4.3) una vez confirmado el backfill en producción.
3. **Temas:** asociar los `Topic` actuales a sus `Subject`; convertir `parentSlug` en `parentTopicId` y `title` en `name`.
4. **Contenidos:** mover `Content.content` a `Content.body`; convertir `type` y `Link` en `ContentResource` o `Material`.
5. **Enlaces:** migrar `Link` a `Material` con categoría «Enlaces» y `MaterialTopic`, o a `ContentResource` si pertenece a un contenido.
6. **Visibilidad por grupo:** eliminar `visibleGroup1` y `visibleGroup2`, ya reemplazados por `CourseTopic` en el módulo 4.3.
7. **Sesiones:** conservar `Session`; el token se crea después del inicio de sesión con Google.
8. **Datos existentes:** si la base no tiene información relevante, reescribir el esquema con una migración limpia; si tiene datos, hacer migración incremental con respaldo previo.

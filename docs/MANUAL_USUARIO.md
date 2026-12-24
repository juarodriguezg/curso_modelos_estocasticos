# Manual de usuario — Curso de Modelos Estocásticos (plataforma web)

Esta guía explica cómo usar la plataforma según el tipo de cuenta: **estudiante**, **profesor** o **administrador**.

## 1. Acceso a la plataforma

1. Ingresa a la página principal del curso.
2. Si ya tienes cuenta, haz clic en **"Iniciar sesión"** (esquina superior derecha) e ingresa tu correo y contraseña.
3. Si no tienes cuenta, un administrador debe crearla (individualmente o mediante carga masiva por CSV). No hay registro público abierto habilitado en la interfaz actual, aunque existe la ruta de auto-registro a nivel técnico.
4. Tras iniciar sesión, serás redirigido a la página principal, donde verás tu nombre y un botón de acceso al **Perfil**.

### Cerrar sesión
Desde la página principal o desde tu Perfil, haz clic en el botón de salida (ícono de flecha/"Salir"). Esto cierra tu sesión en todos los dispositivos donde uses ese mismo token.

## 2. Navegación por el contenido del curso

- El **menú lateral** (ícono ☰) muestra la estructura del curso organizada en **Partes → Secciones → Subtemas**.
- Haz clic en una Parte para desplegar sus secciones, y en una sección con subtemas para ver sus subsecciones.
- Solo verás los temas que el administrador haya marcado como visibles para tu grupo (Grupo 1 o Grupo 2). Si un tema no aparece, puede que aún no esté habilitado para tu grupo.
- Dentro de cada tema encontrarás, según lo que el administrador haya publicado:
  - **Texto explicativo.**
  - **Video incrustado.**
  - **Material descargable** (botón "Descargar Material").
  - **Tareas y enlaces relacionados.**
- El botón de **modo claro/oscuro** está en la parte superior del menú lateral.

## 3. Perfil de usuario

**Perfil** y **Mis lecturas** comparten la misma barra superior: **Inicio**, **Mis lecturas** (solo estudiantes, con el número de avisos sin leer), **Perfil**, **Panel** (solo administradores), el botón de **modo claro/oscuro** y **Salir**.

En **Perfil** puedes ver tu nombre, correo, rol (Estudiante/Profesor/Administrador) y los cursos en los que estás matriculado.
- Los estudiantes tienen además un acceso a **Mis lecturas**.
- Los administradores ven accesos directos a cada sección del panel.

El modo claro/oscuro elegido se recuerda en todas las páginas, incluido el panel.

## 4. Panel de administración (solo administradores)

Se entra desde **Perfil → Ir al panel** o por **Panel** en la barra superior (`/admin/dashboard`). Todas las páginas del panel tienen la misma cabecera:
- **Ver sitio** (vuelve a la vista del estudiante), tu nombre (lleva a Perfil), modo claro/oscuro y **Salir**.
- Las pestañas **Asignaturas · Temas · Periodos · Cursos · Usuarios**.
- Debajo, la **ruta** de la página (p. ej. *Cursos › SIM · 2027-QA · Grupo QA*) para volver un nivel con un clic, el título y los botones de la página.

Las acciones que borran o que no se pueden deshacer (eliminar, finalizar, cancelar una lectura, «Cumplió», «No cumplió», rechazar una lectura…) piden confirmación en un cuadro con la explicación de lo que va a pasar. Las acciones destructivas tienen el botón en rojo. **Esc** o **Cancelar** cierran el cuadro sin hacer nada.

**Íconos de ayuda «?»:** junto a los títulos y campos menos obvios hay un **?** que, al pulsarlo, explica en pocas líneas qué hace (asignaturas y cursos, periodos, sincronizar, ruta del tema, parte/capítulo/sección, asociar temas, visibilidad, bloques de contenido, enlaces, importar estudiantes, monitor y matrícula, finalizar/exportar/purgar y todo lo de lecturas). Se cierra con **Esc**, al pulsar fuera o al volver a pulsarlo.

**El detalle de un curso** se divide en pestañas: **Estudiantes**, **Temas** y **Lecturas**. La pestaña queda en la dirección (`?tab=lecturas`), así que se puede guardar o compartir el enlace directo.

### 4.1 Cargar estudiantes (CSV)
Los estudiantes se matriculan por curso: **Cursos** → el curso → pestaña **Estudiantes** → **Importar CSV**, con las columnas *Correo, Documento, Nombre, Apellidos*. La contraseña inicial de cada estudiante nuevo es su documento.

### 4.2 Usuarios
**Panel → Usuarios** lista todas las cuentas con su rol y sus cursos activos.
- El buscador filtra por nombre, correo o curso, y el selector filtra por rol.
- **Eliminar** borra la cuenta y sus sesiones. Es irreversible y pide confirmación. Para sacar a un estudiante de un curso basta con desactivar su matrícula en el curso.
- No es posible eliminar tu propia cuenta.

### 4.3 Temas
**Panel → Temas** muestra todos los temas del sitio. Para armar el temario de una asignatura conviene hacerlo desde la asignatura (ver 4.4); esta página sirve para ver y ajustar todo a la vez.

**Visibilidad por curso:**
- Los temas se agrupan por *Parte*. Haz clic en una parte para desplegarla, o usa **Expandir todo**. El selector filtra por asignatura.
- Cada tema muestra un botón de color por curso de su asignatura (G1, G2…). Pasa el cursor sobre él para ver el curso completo.
  - En color: el tema es visible en ese curso.
  - Gris y tachado: está oculto.
  - Un clic lo alterna.
- Los temas **sin asignatura** usan la regla anterior por grupo (G1/G2).

**Sincronizar:** el botón **"Sincronizar"** compara la lista con el temario oficial: crea los temas que falten y actualiza el título y el orden de los existentes. No borra temas.

**Tema sin asignatura:** **"+ Tema sin asignatura"** abre un formulario:
- título (la ruta se genera sola y se puede editar);
- parte (opcional);
- tema padre (opcional).

Para temas de una asignatura, créalos desde la asignatura.

**Editar el contenido de un tema:** el botón **"Contenido"** (aquí o en la asignatura) abre el editor en `/admin/dashboard/temas/[id]`. Los enlaces antiguos a `/perfil/tema/[id]` redirigen ahí. El encabezado muestra la asignatura y la ruta del tema (`/temas/...`), para no confundir dos temas con el mismo título.
- Cambiar el **título**. La ruta no cambia, para no romper enlaces.
- Añadir bloques con **"+ Texto"**, **"+ Video"**, **"+ PDF / material"**:
  - *Texto*: admite HTML básico y **LaTeX**, con `$formula$` en línea o `$$formula$$` en bloque (ej. `$$E[X] = \sum x_i p_i$$`).
  - *Video*: URL de **embed**. Sirve YouTube (`https://www.youtube.com/embed/...`) o Google Drive (`https://drive.google.com/file/d/ID/preview`, **no** el enlace `view`). Si es de Drive, el archivo debe estar compartido como "Cualquier persona con el enlace".
  - *Material*: URL del PDF u otro archivo (ej. `/documents/archivo.pdf`).
- Reordenar bloques y enlaces con **▲ / ▼** y quitarlos con la papelera.
- Añadir **tareas y enlaces** (título + URL).
- **"Ver como estudiante"** abre el tema en otra pestaña.
- **"Guardar cambios"** reemplaza por completo los bloques y enlaces del tema por los que se ven en pantalla. El botón dice **"Guardado"** cuando no hay cambios pendientes. Si cierras o recargas la pestaña con cambios sin guardar, el navegador avisa. Las pestañas del panel no avisan, así que guarda antes de cambiar de sección.

### 4.4 Crear y editar los temas de una asignatura

Es la forma recomendada de armar el temario de una asignatura nueva. Desde **Panel → Asignaturas** (`/admin/dashboard`):

1. **Crear la asignatura** (si no existe): **"+ Nueva asignatura"**, completa nombre, código y objetivo, y **"Crear asignatura"**.
2. **Abrir la asignatura**: haz clic en su tarjeta.
3. **Crear un capítulo**: **"+ Crear tema"** → escribe el título (p. ej. *Capítulo 1: Introducción*), elige una parte existente o **"+ Nueva parte..."** y escribe su nombre (p. ej. *Parte 1: Fundamentos*). Deja **"Tema padre"** vacío. **"Guardar tema"**.
4. **Crear las secciones del capítulo**: **"+ Crear tema"** → título (p. ej. *Sección 1.1 ...*), la misma parte y, en **"Tema padre"**, el capítulo. Solo aparecen como posibles padres los capítulos de esta asignatura.
5. **Agregar el contenido**: en la lista de temas de la asignatura, haz clic en **"Contenido"** junto al capítulo o la sección. Se abre el editor (ver 4.3), con la asignatura y la ruta del tema en el encabezado. Agrega los bloques y haz clic en **"Guardar cambios"**. En la ruta de la página, el código de la asignatura te regresa a la lista.
6. **Comprobar**: en el menú lateral, abre la asignatura → la parte → el capítulo → la sección. La página muestra los bloques guardados.

Notas:
- Si ya existe en el sitio un tema con el mismo título, el nuevo recibe una ruta con sufijo (p. ej. `/temas/seccion-1-2`). Abre siempre el editor desde la asignatura o fíjate en la ruta para no editar el tema equivocado.
- **"Asociar temas existentes"** trae temas sin asignatura; un capítulo se asocia junto con sus secciones.
- Para que los estudiantes de un curso vean los temas, el curso debe ser de esta asignatura (pestaña **Cursos**).

### 4.5 Lecturas (sorteo de lecturas)

Reemplaza a la hoja de cálculo con Apps Script y al formulario de Google: el cronograma, los sorteos, las respuestas y los correos se manejan desde la página.

**Configurar el curso** (`/admin/dashboard/cursos` → el curso → pestaña **Lecturas**):

Mientras falte algo, arriba de la pestaña aparece **«Preparar las lecturas de este curso»** con tres pasos: al menos 3 estudiantes activos, datos del libro y cronograma. Cada paso pendiente tiene su botón (**Ir a Estudiantes**, **Completar**, **Nueva lectura**, **Importar CSV**). Cuando los tres están listos, la lista desaparece. Los íconos **?** junto a los títulos y campos explican en pocas líneas qué hace cada cosa (cómo avanza una lectura, plazos, correo guía, pesos…).

1. Completa los datos y pulsa **"Guardar datos"**:
   - **libro del curso** y **enlace al PDF del libro**;
   - **archivo de pasajes** y **lineamientos operativos** (aparecen en el anuncio ME01);
   - **correo del grupo** (la lista del curso). Si se deja vacío, los avisos al curso llegan en copia oculta a cada estudiante.
2. **Programar el cronograma** (lo que antes era la hoja Planificación): pulsa **"+ Nueva lectura"** por cada lectura del semestre e indica:
   - el **nombre** (p. ej. *Vigésima sexta lectura*);
   - la **fecha del sorteo**. Al elegirla se proponen los plazos: elegido hasta las 11:59 p. m., 1.er elegible hasta las 12:00 m. del día siguiente, 2.º elegible hasta las 6:00 p. m. y entrega a los 6 días. **Todas las fechas se pueden cambiar.**
   - el **asunto** y la **URL del archivo de Drive** del correo guía (opcional; sin él, el asignado solo recibe la confirmación).

   Las fechas van en hora de Bogotá y deben ir en orden: sorteo < elegido < 1.er elegible < 2.º elegible < entrega.

   **Avisos (no impiden programar):** la página avisa si la lectura queda **fuera de las fechas del periodo**, si la fecha del sorteo ya pasó o si falta el correo guía. La lista de pasos de arriba recuerda además los **datos del libro** y el mínimo de **3 estudiantes activos**: con menos de 3 el sorteo no se hace y la lectura queda como *No se lanzó* (el motivo queda en el **Registro de eventos**).

   **Todo el semestre de una vez:** **"Importar CSV"** lee un archivo con las mismas columnas de la hoja Planificación: *Nombre de Lectura, Fecha de Sorteo, Límite Elegido, Límite Primer Elegible, Límite Segundo Elegible, Fecha Límite Entrega Lectura, Asunto del Correo Guía, URL Correo Guía*.
   - Se puede exportar la hoja actual como CSV tal cual; la columna *Liberar al Curso* se ignora.
   - **"Plantilla CSV"** descarga un ejemplo.
   - **Obligatorias:** solo el nombre y la fecha del sorteo. Los plazos vacíos toman los sugeridos.
   - **Fechas:** `18/07/2026 15:00` (como las exporta Google Sheets) o `2026-07-18 15:00`. Separador: coma o punto y coma.
   - **Vista previa:** antes de crear nada, la página muestra cada fila como **Se programará**, **Con errores** (con el motivo) o **Ya existe** (mismo nombre y fecha de sorteo en el curso o repetida en el archivo). Las filas válidas muestran los mismos avisos de arriba (p. ej. fuera del periodo).
   - **"Programar N lecturas"** crea solo las válidas. Volver a importar el mismo archivo no duplica nada.

**Cómo avanza cada lectura** (automático, cada ~5 minutos):
1. **Sorteo:** en su fecha, el sistema sortea un **ganador** y dos **elegibles** según el peso de cada estudiante.
   - El ganador recibe **«Fuiste seleccionado»** con los botones **Acepto / No acepto**.
   - Los elegibles reciben **«Lista de espera»**.
   - El curso recibe el anuncio **ME01**.
2. **Turnos:** si el del turno rechaza o deja vencer su plazo, el turno pasa al siguiente (**«Ahora es tu turno»**). Solo cuenta la respuesta de quien tiene el turno.
3. **Fase abierta:** si nadie acepta, la lectura queda **abierta al curso** y la toma el primero que acepte. Se cierra al iniciar el siguiente sorteo del curso.
4. **Asignación:** se envían **«Confirmado»**, **«Lector asignado»** al curso y el **correo guía**.
5. **Sorteos simultáneos:** puede haber como máximo **2 sorteos en curso** a la vez (por ejemplo, si una clase cae en festivo). Si llega la fecha de un tercero, espera.

**Acciones del administrador** en cada lectura:
- **Editar** y **Eliminar**: mientras esté programada.
- **Sortear ahora**: lanza el sorteo antes de su fecha, con los plazos que tenga.
- **Abrir al curso**: sin esperar las ventanas.
- **Cancelar**.
- **Cumplió / No cumplió**: cuando la lectura se presenta. «No cumplió» baja el peso del estudiante.

En la misma pestaña:
- **"Pesos y faltas"** muestra el peso de cada estudiante: baja al rechazar o dejar vencer (×0,5), al aceptar (×0,7) y al no cumplir (×0,5), y se recupera poco a poco (×1,1 al día) tras 3 semanas sin salir en un sorteo ni ser penalizado. Cada cambio de peso queda en el registro de eventos.
- **"Registro de eventos"** es el equivalente de la hoja Log: sorteos, respuestas (incluidas las fuera de turno), escalamientos, correos y errores.

**Estudiantes** (enlace **"Mis lecturas"** en el menú lateral y en la barra superior, con el número de avisos sin leer, que se actualiza al responder o marcar los avisos como leídos):
- Arriba de todo ven su turno (**"Fuiste seleccionado"** / **"Ahora es tu turno"**) con **Acepto** / **No acepto** y el plazo.
- Pueden tomar las lecturas abiertas con **"Tomar la lectura"**.
- Ven el cronograma del curso y los enlaces al libro, a los pasajes y a los lineamientos.
- Los botones del correo abren una página donde confirman su respuesta, sin iniciar sesión.

## 5. Preguntas frecuentes

**¿Por qué no veo un tema que un compañero de otro grupo sí ve?**
Los temas pueden habilitarse de forma independiente para Grupo 1 y Grupo 2. Consulta con el administrador si crees que debería estar visible para tu grupo.

**Olvidé mi contraseña, ¿cómo la recupero?**
Actualmente no existe un flujo de autoservicio para restablecer contraseña. Contacta al administrador del curso para que la restablezca manualmente (creando de nuevo el usuario o mediante acceso directo a la base de datos).

**Subí el CSV y algunos estudiantes no se crearon, ¿por qué?**
Revisa el resumen que se muestra tras la importación en el curso: las causas más comunes son correo o documento vacíos, o columnas con otro nombre.

**¿Puedo deshacer la eliminación de un usuario o de contenido de un tema?**
No. Tanto la eliminación de usuarios como el guardado de cambios en el editor de temas son operaciones definitivas; no hay papelera ni historial de versiones.

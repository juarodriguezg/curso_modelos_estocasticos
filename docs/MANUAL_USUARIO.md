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

En **Perfil** puedes ver:
- Tu nombre, correo, rol (Estudiante/Profesor/Administrador) y, si aplica, tu grupo asignado.

Los estudiantes y profesores no tienen opciones adicionales en esta pantalla salvo el cierre de sesión y el cambio de tema claro/oscuro.

## 4. Panel de administración (solo administradores)

Al entrar a **Perfil** con una cuenta de administrador, aparece la sección **"Panel de Administración"** con tres pestañas.

### 4.1 Pestaña "Cargar CSV"
Permite crear estudiantes en bloque a partir de un archivo CSV.

**Formato requerido del archivo** (columnas, en este orden de nombres):
```
No, Apellidos, Nombre, Documento, Correo, Grupo
```
- `Grupo` debe ser `1` o `2`.
- La **contraseña inicial** de cada estudiante creado será su número de **Documento**. Comunícales esto para que puedan iniciar sesión (actualmente la plataforma no ofrece un flujo de "olvidé mi contraseña" ni de cambio de contraseña).
- Filas con correo o documento vacío, grupo inválido, o correo ya registrado se omiten; al finalizar la carga se muestra cuántos usuarios se crearon y, si hubo filas omitidas, un aviso con el detalle.

Pasos:
1. Selecciona el archivo CSV con el botón de carga.
2. Haz clic en **"Procesar CSV"**.
3. Revisa el mensaje de resultado (creados / omitidos / errores).

### 4.2 Pestaña "Usuarios"
Lista todos los usuarios registrados.
- Haz clic en **"Actualizar"** para refrescar la lista.
- Para eliminar un usuario, haz clic en **"Eliminar"** junto a su nombre y confirma. Esta acción es irreversible y borra también sus sesiones activas.
- No es posible eliminar tu propia cuenta desde aquí.

### 4.3 Pestaña "Visibilidad"
Controla qué temas ve cada grupo de estudiantes y permite crear temas nuevos.

**Ver/editar visibilidad:**
- Los temas se agrupan por "Parte"; haz clic en el nombre de una parte para desplegarla.
- Cada tema (y sus subtemas, indentados) muestra dos botones: **G1** y **G2**.
  - Azul/activo = visible para ese grupo. Gris/inactivo = oculto para ese grupo.
  - Haz clic en el botón para alternar la visibilidad del tema para ese grupo específico.

**Sincronizar:**
- El botón **"Sincronizar"** actualiza la lista de temas contra el temario oficial del curso: crea los temas que falten y actualiza el título/orden de los existentes. Útil tras cambios en el temario hechos por el equipo de desarrollo. No borra temas existentes.

**Crear un tema nuevo:**
1. Haz clic en **"+ Crear Tema"**.
2. Escribe el **título**; el campo de **slug** (identificador para la URL) se genera automáticamente, pero puedes editarlo.
3. Opcionalmente, selecciona una **Parte** existente o escribe el nombre de una nueva.
4. Opcionalmente, selecciona un **tema padre** si este nuevo tema debe aparecer como subtema de otro.
5. Haz clic en **"Guardar Tema"**.

**Editar el contenido de un tema:**
- Junto a cada tema en la lista hay un botón **"Contenido"** que abre el editor de ese tema (`/perfil/tema/[id]`). Cada tema muestra también su ruta (`/temas/...`) y su asignatura: si dos temas tienen el mismo título, fíjate en estos datos para abrir el correcto. El encabezado del editor repite la asignatura y la ruta del tema que estás editando.
- Desde ahí puedes:
  - Cambiar el **título** del tema (el slug/URL no es editable desde la interfaz, para no romper enlaces existentes).
  - Añadir bloques de contenido con los botones **"+ Texto"**, **"+ Video"**, **"+ PDF/Material"**:
    - *Texto*: cuadro de texto libre. Admite HTML básico y **fórmulas LaTeX**: escribe `$formula$` para una fórmula en línea (ej. `$x^2$`) o `$$formula$$` para una fórmula en bloque, centrada (ej. `$$E[X] = \sum x_i p_i$$`).
    - *Video*: URL de **embed** reproducible en un iframe. Funciona con YouTube (formato `https://www.youtube.com/embed/...`) o con Google Drive (formato `https://drive.google.com/file/d/ID_DEL_ARCHIVO/preview`, **no** el enlace normal "Ver"/`view`). Si usas Drive, el archivo debe compartirse como "Cualquier persona con el enlace" — si requiere iniciar sesión con una cuenta específica, el video no se reproducirá dentro de la página.
    - *Material*: URL del archivo PDF u otro material (por ejemplo, `/documents/archivo.pdf`).
  - Eliminar un bloque de contenido con el ícono de papelera.
  - Añadir/eliminar **enlaces y tareas** (título + URL) en la sección correspondiente.
  - Al terminar, haz clic en **"Guardar Cambios"**. Esto **reemplaza por completo** los bloques de contenido y enlaces existentes del tema por los que aparecen en pantalla en ese momento — revisa que todos los bloques que quieras conservar sigan visibles antes de guardar.

### 4.4 Crear y editar los temas de una asignatura

Es la forma recomendada de armar el temario de una asignatura nueva. Desde **Perfil → Ir al panel de administración** (`/admin/dashboard`):

1. **Crear la asignatura** (si no existe): **"+ Nueva asignatura"**, completa nombre, código y objetivo, y **"Crear asignatura"**.
2. **Abrir la asignatura**: haz clic en su tarjeta.
3. **Crear un capítulo**: **"+ Crear tema"** → escribe el título (p. ej. *Capítulo 1: Introducción*), elige una parte existente o **"+ Nueva parte..."** y escribe su nombre (p. ej. *Parte 1: Fundamentos*). Deja **"Tema padre"** vacío. **"Guardar tema"**.
4. **Crear las secciones del capítulo**: **"+ Crear tema"** → título (p. ej. *Sección 1.1 ...*), la misma parte y, en **"Tema padre"**, el capítulo. Solo aparecen como posibles padres los capítulos de esta asignatura.
5. **Agregar el contenido**: en la lista de temas de la asignatura, haz clic en **"Contenido"** junto al capítulo o la sección. Se abre el editor (ver 4.3), con la asignatura y la ruta del tema en el encabezado. Agrega los bloques y haz clic en **"Guardar Cambios"**. **"Volver a la asignatura"** te regresa a la lista.
6. **Comprobar**: en el menú lateral, abre la asignatura → la parte → el capítulo → la sección. La página muestra los bloques guardados.

Notas:
- Si ya existe en el sitio un tema con el mismo título, el nuevo recibe una ruta con sufijo (p. ej. `/temas/seccion-1-2`). Abre siempre el editor desde la asignatura o fíjate en la ruta para no editar el tema equivocado.
- **"Asociar temas existentes"** trae temas sin asignatura; un capítulo se asocia junto con sus secciones.
- Para que los estudiantes de un curso vean los temas, el curso debe ser de esta asignatura (pestaña **Cursos**).

### 4.5 Lecturas (sorteo de lecturas)

Reemplaza a la hoja de cálculo con Apps Script y al formulario de Google: el cronograma, los sorteos, las respuestas y los correos se manejan desde la página.

**Configurar el curso** (`/admin/dashboard/cursos` → el curso → sección **Lectura**):
1. Completa los datos y pulsa **"Guardar datos"**:
   - **libro del curso** y **enlace al PDF del libro**;
   - **archivo de pasajes** y **lineamientos operativos** (aparecen en el anuncio ME01);
   - **correo del grupo** (la lista del curso). Si se deja vacío, los avisos al curso llegan en copia oculta a cada estudiante.
2. **Programar el cronograma** (lo que antes era la hoja Planificación): pulsa **"+ Nueva lectura"** por cada lectura del semestre e indica:
   - el **nombre** (p. ej. *Vigésima sexta lectura*);
   - la **fecha del sorteo**. Al elegirla se proponen los plazos: elegido hasta las 11:59 p. m., 1.er elegible hasta las 12:00 m. del día siguiente, 2.º elegible hasta las 6:00 p. m. y entrega a los 6 días. **Todas las fechas se pueden cambiar.**
   - el **asunto** y la **URL del archivo de Drive** del correo guía (opcional; sin él, el asignado solo recibe la confirmación).

   Las fechas van en hora de Bogotá y deben ir en orden: sorteo < elegido < 1.er elegible < 2.º elegible < entrega.

   **Todo el semestre de una vez:** **"Importar CSV"** lee un archivo con las mismas columnas de la hoja Planificación: *Nombre de Lectura, Fecha de Sorteo, Límite Elegido, Límite Primer Elegible, Límite Segundo Elegible, Fecha Límite Entrega Lectura, Asunto del Correo Guía, URL Correo Guía*.
   - Se puede exportar la hoja actual como CSV tal cual; la columna *Liberar al Curso* se ignora.
   - **"Plantilla CSV"** descarga un ejemplo.
   - **Obligatorias:** solo el nombre y la fecha del sorteo. Los plazos vacíos toman los sugeridos.
   - **Fechas:** `18/07/2026 15:00` (como las exporta Google Sheets) o `2026-07-18 15:00`. Separador: coma o punto y coma.
   - **Vista previa:** antes de crear nada, la página muestra cada fila como **Se programará**, **Con errores** (con el motivo) o **Ya existe** (mismo nombre y fecha de sorteo en el curso o repetida en el archivo).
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

En la misma sección:
- **"Pesos y faltas"** muestra el peso de cada estudiante: baja al rechazar o dejar vencer (×0,5), al aceptar (×0,7) y al no cumplir (×0,5), y se recupera poco a poco (×1,1 al día) tras 3 semanas sin salir en un sorteo ni ser penalizado. Cada cambio de peso queda en el registro de eventos.
- **"Registro de eventos"** es el equivalente de la hoja Log: sorteos, respuestas (incluidas las fuera de turno), escalamientos, correos y errores.

**Estudiantes** (enlace **"Mis lecturas"** en el menú, con el número de avisos sin leer):
- Ven su turno (**"Fuiste seleccionado"** / **"Ahora es tu turno"**) con **Acepto** / **No acepto** y el plazo.
- Pueden tomar las lecturas abiertas con **"Tomar la lectura"**.
- Ven el cronograma del curso y los enlaces al libro, a los pasajes y a los lineamientos.
- Los botones del correo abren una página donde confirman su respuesta, sin iniciar sesión.

## 5. Preguntas frecuentes

**¿Por qué no veo un tema que un compañero de otro grupo sí ve?**
Los temas pueden habilitarse de forma independiente para Grupo 1 y Grupo 2. Consulta con el administrador si crees que debería estar visible para tu grupo.

**Olvidé mi contraseña, ¿cómo la recupero?**
Actualmente no existe un flujo de autoservicio para restablecer contraseña. Contacta al administrador del curso para que la restablezca manualmente (creando de nuevo el usuario o mediante acceso directo a la base de datos).

**Subí el CSV y algunos estudiantes no se crearon, ¿por qué?**
Revisa el mensaje de errores que se muestra tras la carga: las causas más comunes son correo o documento vacíos, un valor de grupo distinto de 1 o 2, o un correo que ya existe en el sistema.

**¿Puedo deshacer la eliminación de un usuario o de contenido de un tema?**
No. Tanto la eliminación de usuarios como el guardado de cambios en el editor de temas son operaciones definitivas; no hay papelera ni historial de versiones.

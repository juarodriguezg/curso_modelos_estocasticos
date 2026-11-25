# Relé de lecturas (Google Apps Script)

Envía los correos del módulo de lecturas con la cuenta de Google que lo ejecuta y hace de reloj: cada 5 minutos llama a la página para que aplique los vencimientos de turnos y lance los sorteos programados del cronograma.

Reemplaza al proyecto `aut-sorteo-lecturas` (Sheets + Google Form + triggers). No guarda datos: el cronograma, los sorteos, las respuestas y el registro viven en la base de la página.

## Instalación

1. En [script.google.com](https://script.google.com), con la cuenta institucional que enviará los correos, crea un proyecto **independiente** llamado «Relé de lecturas».
2. Copia el contenido de `Code.gs`. En **Configuración del proyecto**, activa «Mostrar el archivo de manifiesto `appsscript.json`» y reemplázalo con el de esta carpeta.
3. En **Configuración del proyecto → Propiedades del script**, agrega:
   - `APP_URL`: la URL de la página, sin `/` final.
   - `RELAY_SECRET`: el mismo valor que la variable `RELAY_SECRET` en Vercel (genéralo con `openssl rand -hex 32`).
   - `SENDER_NAME` (opcional): nombre visible del remitente.
4. Ejecuta `probarConexion` una vez y acepta los permisos (enviar correo, leer archivos de Drive para el correo guía, conectar con servicios externos, administrar disparadores). En **Ejecuciones** debe verse `tick: avanzados=… lanzados=…`.
5. Ejecuta `instalarDisparador` una vez. En **Activadores** debe quedar `tick` cada 5 minutos.

## Funcionamiento

- `POST {APP_URL}/api/cron/lecturas/tick` → la página aplica vencimientos, lanza los sorteos cuya fecha llegó (máximo 2 activos por curso), recupera pesos una vez al día y devuelve hasta 20 correos.
- **Correo guía:** si un correo trae `docUrl`, el relé lee ese archivo de Drive (HTML exportado de un Google Doc, como en `aut-sorteo-lecturas`) y adjunta en línea las imágenes `cid:ID`. La cuenta del relé debe poder leer esos archivos.
- Cada correo se envía con `GmailApp.sendEmail`. Los avisos a todo el curso llegan con `to` vacío y los estudiantes en copia oculta; el relé los envía a su propia cuenta.
- `POST {APP_URL}/api/cron/lecturas/ack` confirma los enviados y los fallidos. Un correo fallido se reintenta en el siguiente tick; tras 5 intentos queda en error y se ve en el panel del curso.

## Límites

- Cuotas de Gmail para Apps Script: unos 1500 destinatarios/día en Workspace (100 en cuentas personales). Un aviso al curso cuenta un destinatario por estudiante.
- Si el relé se detiene, las reglas se siguen cumpliendo (la página aplica los vencimientos al abrirse), pero los avisos por correo se retrasan hasta que vuelva a correr.

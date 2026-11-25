// Relé de correos y reloj del módulo de lecturas.
//
// Cada 5 minutos (disparador de tiempo) llama al tick de la página, que aplica
// los vencimientos de turnos y le devuelve los correos pendientes; los envía con
// la cuenta de Google que ejecuta el script y confirma cuáles salieron.
//
// Propiedades del script (Configuración del proyecto → Propiedades del script):
//   APP_URL       URL de la página, sin "/" final (p. ej. https://curso.vercel.app)
//   RELAY_SECRET  el mismo valor que la variable RELAY_SECRET de Vercel
//   SENDER_NAME   nombre visible del remitente (opcional)

function props_() {
  var p = PropertiesService.getScriptProperties();
  var url = p.getProperty('APP_URL');
  var secret = p.getProperty('RELAY_SECRET');
  if (!url || !secret) throw new Error('Faltan APP_URL o RELAY_SECRET en las propiedades del script');
  return { url: url.replace(/\/$/, ''), secret: secret, name: p.getProperty('SENDER_NAME') || 'Curso de Modelos Estocásticos' };
}

function post_(cfg, path, payload) {
  var res = UrlFetchApp.fetch(cfg.url + path, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + cfg.secret },
    payload: JSON.stringify(payload || {}),
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) {
    throw new Error(path + ' respondió ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 300));
  }
  return JSON.parse(res.getContentText());
}

// Ejecutado por el disparador cada 5 minutos.
function tick() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return; // otro tick sigue en curso
  try {
    var cfg = props_();
    var data = post_(cfg, '/api/cron/lecturas/tick');
    var self = Session.getEffectiveUser().getEmail();
    var sent = [];
    var failed = [];
    (data.emails || []).forEach(function (e) {
      try {
        var options = { htmlBody: e.html, name: cfg.name };
        if (e.bcc) options.bcc = e.bcc;
        // "to" vacío: aviso al curso en copia oculta; se envía a la propia cuenta.
        GmailApp.sendEmail(e.to || self, e.subject, 'Abre este correo en un cliente que muestre HTML.', options);
        sent.push(e.id);
      } catch (err) {
        failed.push({ id: e.id, error: String(err && err.message || err) });
      }
    });
    if (sent.length || failed.length) post_(cfg, '/api/cron/lecturas/ack', { sent: sent, failed: failed });
    console.log('tick: avanzados=' + data.advanced + ' enviados=' + sent.length + ' fallidos=' + failed.length);
  } finally {
    lock.releaseLock();
  }
}

// Ejecutar una vez a mano para crear el disparador de 5 minutos.
function instalarDisparador() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'tick') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(5).create();
}

// Prueba de conexión: llama al tick una vez y muestra el resultado en el log.
function probarConexion() {
  tick();
}

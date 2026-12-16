// Passenger loads CommonJS startup files; the compiled application uses ESM.
// Deployment variables must be configured in cPanel before starting this file.
import('./dist/main.js').catch(() => {
  console.error('No se pudo iniciar Ritual API. Revisa la configuración de producción y los registros privados del servidor.');
  process.exitCode = 1;
});

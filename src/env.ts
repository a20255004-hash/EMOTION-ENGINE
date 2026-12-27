/**
 * Modo «vista previa incrustada»: la build que se publica dentro de un marco
 * restringido (sin descargas, sin micrófono, sin servidor de integraciones).
 * Se activa con VITE_EMBEDDED=1 al compilar.
 */
export const EMBEDDED = import.meta.env.VITE_EMBEDDED === '1';

export const EMBEDDED_LIMITS =
  'En esta vista las descargas y el micrófono no están disponibles. La captura y la grabación se muestran aquí mismo.';

// Proyecto de Playwright que ejecuta un spec, segun su carpeta, y las variables que necesita.
const FOLDERS = ['api', 'performance', 'native'];

/** Carpeta especial de un spec; undefined si se ejecuta en un navegador. */
export const folderOf = (spec) => FOLDERS.find((folder) => spec.split('/')[2] === folder);

/** `reason` explica por que no se puede ejecutar: una app nativa necesita que se elija el dispositivo. */
export function projectOf(spec) {
  const folder = folderOf(spec);
  if (folder === 'performance') return { project: folder, env: { PERFORMANCE: 'true' } };
  if (folder === 'native') {
    const platform = process.env.NATIVE?.split(',')[0];
    return platform
      ? { project: platform, env: { NATIVE: platform } }
      : { reason: 'es una app nativa: define NATIVE=android o NATIVE=ios y prepara su dispositivo' };
  }
  return { project: folder ?? 'chromium', env: {} };
}

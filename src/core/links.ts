import { APIRequestContext, Page, request, test } from '@playwright/test';

type Options = {
  /** Paginas del mismo sitio que se visitan a partir de la actual. Por defecto, solo esa. */
  pages?: number;
  /** Comprueba tambien los enlaces a otros dominios. */
  external?: boolean;
  /** Otras direcciones que no se piden, ademas de las de cerrar sesion o borrar. */
  skip?: RegExp;
};
type Found = { url: string; kind: 'enlace' | 'imagen'; from: string };
export type LinkReport = {
  pages: number;
  checked: number;
  /** Listas para comparar con `[]`: `404 imagen https://… (en https://…)`. */
  broken: string[];
  /** El servidor no deja comprobarlas (401, 403, 429…). */
  unknown: string[];
};

const SKIP = /log-?out|sign-?out|cerrar-?sesion|delete|remove|unsubscribe/i;
/** Valores de la direccion que no deben llegar al reporte. */
const SECRET = /([?&][^=&\s]*(?:token|key|secret|password|signature)[^=&\s]*=)[^&\s)]+/gi;
const PARALLEL = 5;
const TIMEOUT = 15_000;
const REDIRECTS = 10;

const collect = (page: Page) =>
  page.evaluate(() => ({
    links: [...document.querySelectorAll<HTMLAnchorElement>('a[href]')].map((a) => a.href),
    images: [...document.images].map((i) => i.currentSrc || i.src).filter(Boolean),
  }));

const withoutHash = (url: string) => url.replace(/#.*$/, '');

/** Sigue las redirecciones una a una: `contextFor` decide que cabeceras recibe cada dominio. */
async function follow(url: string, contextFor: (url: string) => APIRequestContext): Promise<number> {
  let target = url;
  for (let hop = 0; hop <= REDIRECTS; hop++) {
    const response = await contextFor(target).get(target, { timeout: TIMEOUT, maxRedirects: 0 });
    const status = response.status();
    const { location } = response.headers();
    await response.dispose();
    if (status < 300 || status >= 400 || !location) return status;
    target = new URL(location, target).href;
  }
  throw new Error('demasiadas redirecciones');
}

/** Busca enlaces e imagenes rotos desde la pagina abierta. Solo lee: hace peticiones GET con la sesion actual. */
export async function checkLinks(page: Page, options: Options = {}): Promise<LinkReport> {
  const { pages = 1, external = false, skip } = options;
  return test.step('Buscar enlaces e imagenes rotos', async () => {
    const start = withoutHash(page.url());
    const { origin } = new URL(start);
    const queue = [start];
    const visited = new Set<string>();
    const found = new Map<string, Found>();

    while (queue.length && visited.size < pages) {
      const current = queue.shift()!;
      if (visited.has(current)) continue;
      visited.add(current);
      if (current !== withoutHash(page.url())) {
        // Una descarga o una pagina caida no se pueden visitar: su enlace ya esta en la lista.
        const opened = await page.goto(current).catch(() => undefined);
        if (!opened?.ok()) continue;
      }
      const { links, images } = await collect(page);
      const add = (raw: string, kind: Found['kind']) => {
        const url = withoutHash(raw);
        if (!/^https?:/.test(url) || SKIP.test(url) || skip?.test(url)) return;
        const same = new URL(url).origin === origin;
        if (!same && !external) return;
        if (!found.has(url)) found.set(url, { url, kind, from: current });
        if (kind === 'enlace' && same && !visited.has(url)) queue.push(url);
      };
      links.forEach((url) => add(url, 'enlace'));
      images.forEach((url) => add(url, 'imagen'));
    }

    if (!found.size)
      throw new Error(`No hay enlaces ni imagenes que comprobar en ${start}: abre antes la pagina`);

    // Sin la sesion ni las cabeceras del sitio, que no deben llegar a otros dominios.
    const outside = await request.newContext({
      extraHTTPHeaders: {},
      httpCredentials: undefined,
      storageState: { cookies: [], origins: [] },
    });
    const report: LinkReport = { pages: visited.size, checked: found.size, broken: [], unknown: [] };
    const contextFor = (url: string) => (new URL(url).origin === origin ? page.request : outside);
    const pending = [...found.values()];
    const check = async () => {
      for (let item = pending.shift(); item; item = pending.shift()) {
        const { url, kind, from } = item;
        let status = 0;
        let result: string;
        try {
          status = await follow(url, contextFor);
          result = String(status);
        } catch (error) {
          result = (error as Error).message.split('\n')[0];
        }
        if (status >= 200 && status < 400) continue;
        const list = [401, 403, 405, 429, 999].includes(status) ? report.unknown : report.broken;
        list.push(`${result} ${kind} ${url} (en ${from})`.replace(SECRET, '$1***'));
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, check)).finally(() => outside.dispose());
    report.broken.sort();
    report.unknown.sort();
    await test.info().attach('enlaces.json', {
      contentType: 'application/json',
      body: JSON.stringify(report, null, 2),
    });
    return report;
  });
}

import { Page, Route } from '@playwright/test';

/** Peticiones de datos afectadas. `query` y `body` distinguen usos de una misma ruta. */
export type RequestMatch = {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'QUERY';
  path: string;
  /** Parametro que debe llevar la URL. */
  query?: string;
  /** Texto que debe contener el cuerpo, tal como se envia. */
  body?: string;
};

export type Fault =
  /** Error del servidor con el formato JSON indicado en `body`. */
  | { status: number; body: object }
  /** Error de un proxy o balanceador: una pagina HTML en lugar de JSON. */
  | 'error-html'
  /** La peticion no llega a ningun sitio. */
  | 'sin-red';

async function intercept(page: Page, match: RequestMatch, handle: (route: Route) => Promise<void>) {
  let hits = 0;
  await page.route(
    ({ pathname, searchParams }) =>
      pathname.endsWith(match.path) && (!match.query || searchParams.has(match.query)),
    async (route) => {
      const request = route.request();
      if (request.method() !== match.method) return route.fallback();
      if (match.body && !request.postData()?.includes(match.body)) return route.fallback();
      hits++;
      await handle(route);
    },
  );
  return {
    /** Peticiones interceptadas. Compruebalo: sin ninguna, el test pasaria sin haber provocado el fallo. */
    hits: () => hits,
  };
}

/** Hace fallar las peticiones en el navegador: ninguna llega al servidor. */
export function simulateFault(page: Page, match: RequestMatch, fault: Fault) {
  return intercept(page, match, (route) => {
    if (fault === 'sin-red') return route.abort('internetdisconnected');
    if (fault === 'error-html')
      return route.fulfill({ status: 502, contentType: 'text/html', body: '<h1>502 Bad Gateway</h1>' });
    return route.fulfill({ status: fault.status, json: fault.body });
  });
}

/** Retiene las peticiones hasta llamar a `release`: simula lentitud sin esperas fijas. */
export async function holdRequests(page: Page, match: RequestMatch) {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  const { hits } = await intercept(page, match, async (route) => {
    await released;
    await route.continue();
  });
  return { hits, release };
}

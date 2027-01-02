import { setTimeout as sleep } from 'node:timers/promises';
import { CDPSession, Page, expect, test } from '@playwright/test';

/** Conexion y procesador simulados. */
export type Conditions = {
  /** Veces que se ralentiza el procesador. */
  cpuSlowdown: number;
  /** Milisegundos que se anaden a cada peticion. */
  latency: number;
  downloadKbps: number;
  uploadKbps: number;
};

export const CONDITIONS = {
  /** Un telefono de gama media con 4G lento. */
  phone: { cpuSlowdown: 4, latency: 150, downloadKbps: 1600, uploadKbps: 750 },
} satisfies Record<string, Conditions>;

/** En milisegundos, salvo `cls`, que no tiene unidad. */
export type Speed = {
  /** Lo que tarda el servidor en empezar a responder. */
  ttfb: number;
  /** Primer texto o imagen en pantalla. */
  fcp: number;
  /** Elemento mas grande en pantalla: cuando la pagina parece cargada. */
  lcp: number;
  /** Cuanto se mueve el contenido mientras carga. */
  cls: number;
  /** Lo que tarda la pantalla en reaccionar a un clic o una tecla. Solo si se mide con `interact`. */
  inp?: number;
};
export type SpeedLimits = Partial<Required<Speed>>;

/** Lo que Google considera una buena experiencia (web.dev/articles/vitals). */
export const GOOD_SPEED = { ttfb: 800, fcp: 1800, lcp: 2500, cls: 0.1 } satisfies SpeedLimits;
export const GOOD_INTERACTION = { inp: 200 } satisfies SpeedLimits;

type Options = {
  /** Abre la pagina y espera a que este lista, ej. `() => shopPage.open()`. */
  open: () => Promise<unknown>;
  /** Clics o teclas cuya reaccion se mide con la pagina ya cargada. */
  interact?: () => Promise<unknown>;
  /** Cargas, siempre sin cache. El resultado es la mediana. */
  runs?: number;
  /** Por defecto, las de este equipo. */
  conditions?: Conditions;
  /** Direcciones que no hay que esperar, porque se piden sin parar o nunca terminan. */
  ignore?: RegExp;
};

type Live = Omit<Speed, 'ttfb' | 'inp'> & {
  inp: number;
  /** Clics completos y teclas: lo que el navegador cuenta como interaccion. */
  inputs: number;
  /** Desde el primer clic, tecla o rueda, el navegador deja de buscar el elemento mas grande. */
  touched: boolean;
  changedAt: number;
  collect: () => void;
};
type Measured = Window & { pageSpeed?: Live };

/** La pagina se da por estable tras este tiempo sin cambios, en ms. */
const QUIET = 500;
const MAX_WAIT = 20_000;

/** Se ejecuta en la pagina antes que su codigo: no puede usar nada de este archivo. */
function observe(): void {
  if (window !== window.top) return;
  const live: Live = {
    fcp: 0,
    lcp: 0,
    cls: 0,
    inp: 0,
    inputs: 0,
    touched: false,
    changedAt: 0,
    collect: () => {},
  };
  (window as Measured).pageSpeed = live;
  // CLS: el peor grupo de movimientos seguidos, separados menos de 1 s y de 5 s como maximo.
  let group = 0;
  let start = 0;
  let last = 0;
  const readers: Record<string, (entry: PerformanceEntry) => void> = {
    paint: (entry) => {
      if (entry.name === 'first-contentful-paint') live.fcp = entry.startTime;
    },
    'largest-contentful-paint': (entry) => {
      live.lcp = entry.startTime;
      live.changedAt = performance.now();
    },
    'layout-shift': (entry) => {
      const { value, hadRecentInput } = entry as PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
      };
      if (hadRecentInput) return;
      const now = entry.startTime;
      if (now - last > 1000 || now - start > 5000) {
        group = 0;
        start = now;
      }
      last = now;
      group += value;
      live.cls = Math.max(live.cls, group);
      live.changedAt = performance.now();
    },
    event: (entry) => {
      if ((entry as PerformanceEntry & { interactionId: number }).interactionId)
        live.inp = Math.max(live.inp, entry.duration);
    },
  };
  const observers = Object.entries(readers).map(([type, read]) => {
    const observer = new PerformanceObserver((list) => list.getEntries().forEach(read));
    observer.observe({ type, buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
    return () => observer.takeRecords().forEach(read);
  });
  // Si el codigo de la pagina bloquea el navegador, lo que prepare se pintara despues.
  let beat = performance.now();
  const checkBusy = () => {
    const now = performance.now();
    if (now - beat > 200) live.changedAt = now;
    beat = now;
  };
  setInterval(checkBusy, 50);
  live.collect = () => {
    checkBusy();
    observers.forEach((collect) => collect());
  };
  const listen = (types: string[], react: () => void) =>
    types.forEach((type) =>
      addEventListener(type, (event) => event.isTrusted && react(), { capture: true, passive: true }),
    );
  listen(['click', 'keydown'], () => (live.inputs += 1));
  listen(['pointerdown', 'keydown', 'wheel'], () => (live.touched = true));
}

/** Sin peso en lo que se ve al cargar, o abiertas mientras dure la pagina. */
const BACKGROUND = ['EventSource', 'Media', 'Ping', 'Preflight', 'CSPViolationReport'];

/** Peticiones de la pagina que siguen en curso: su respuesta todavia puede cambiar lo que se ve. */
async function watchNetwork(session: CDPSession, ignore?: RegExp) {
  const pending = new Map<string, { url: string; loaderId: string }>();
  let last = '';
  let changedAt = Date.now();
  await session.send('Page.enable');
  const mainFrame = (await session.send('Page.getFrameTree')).frameTree.frame.id;
  const finish = ({ requestId }: { requestId: string }) => {
    if (pending.delete(requestId)) changedAt = Date.now();
  };
  session.on('Network.requestWillBeSent', ({ requestId, request, frameId, loaderId, type }) => {
    // Lo que carga un iframe no cuenta en las medidas de la pagina.
    if ((frameId && frameId !== mainFrame) || BACKGROUND.includes(type ?? '')) return;
    // La peticion de un worker: su final no se comunica a la pagina.
    if (!loaderId) return;
    if (ignore && request.url.search(ignore) >= 0) return;
    // Sin los parametros, que podrian llevar una credencial.
    last = request.url.split(/[?#]/)[0].slice(0, 200);
    pending.set(requestId, { url: last, loaderId });
    changedAt = Date.now();
  });
  session.on('Network.loadingFinished', finish);
  session.on('Network.loadingFailed', finish);
  session.on('Page.frameNavigated', ({ frame }) => {
    if (frame.id !== mainFrame) return;
    // Las de la pagina anterior se cancelan, y no siempre se avisa.
    for (const [id, { loaderId }] of pending) if (loaderId !== frame.loaderId) pending.delete(id);
  });
  return {
    isQuiet: () => !pending.size && Date.now() - changedAt >= QUIET,
    describe: () => [...new Set([...pending.values()].map(({ url }) => url))].slice(0, 3).join(', ') || last,
  };
}
type Network = Awaited<ReturnType<typeof watchNetwork>>;

/** Espera a que no queden peticiones y dejen de cambiar el elemento mas grande y la posicion del contenido. */
async function readLoad(page: Page, network: Network): Promise<Speed> {
  await page.waitForLoadState('load');
  const end = Date.now() + MAX_WAIT;
  const read = () =>
    page.evaluate(() => {
      const live = (window as Measured).pageSpeed;
      if (!live) return undefined;
      live.collect();
      const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
      const { fcp, lcp, cls, touched } = live;
      const quietFor = performance.now() - live.changedAt;
      return { ttfb: navigation.responseStart, fcp, lcp, cls, touched, quietFor };
    });
  let now: Awaited<ReturnType<typeof read>>;
  do {
    await sleep(50);
    now = network.isQuiet() ? await read() : undefined;
  } while (Date.now() < end && !now?.touched && !(now?.lcp && now.quietFor >= QUIET));

  if (!now && !network.isQuiet())
    throw new Error(
      `No se pudo medir ${page.url()}: tras ${MAX_WAIT / 1000} s seguia pidiendo datos (${network.describe()}). ` +
        'Si esa peticion no afecta a lo que se ve, indicala en `ignore`',
    );
  now ??= await read();
  if (now?.touched)
    throw new Error(
      `No se pudo medir ${page.url()}: \`open\` hizo clic, pulso teclas o uso la rueda en ella, y desde entonces ` +
        'el navegador deja de medir la carga. Abre la pagina por su direccion y deja las acciones para `interact`',
    );
  if (!now?.fcp || !now.lcp)
    throw new Error(`No se pudo medir ${page.url()}: no llego a mostrar texto ni imagenes`);
  const { ttfb, fcp, lcp, cls } = now;
  return { ttfb, fcp, lcp, cls };
}

async function readInteraction(page: Page, interact: () => Promise<unknown>): Promise<number> {
  await interact();
  const { inputs, inp } = await page.evaluate(async () => {
    // La reaccion se conoce cuando la pantalla se vuelve a pintar.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await new Promise((resolve) => setTimeout(resolve, 100));
    const live = (window as Measured).pageSpeed;
    live?.collect();
    return { inputs: live?.inputs ?? 0, inp: live?.inp ?? 0 };
  });
  if (!inputs)
    throw new Error(
      'interact no hizo ningun clic ni pulso teclas en esta pagina. `fill` no pulsa teclas: usa `pressSequentially`. ' +
        'Si la accion abre otra pagina, su reaccion no se puede medir',
    );
  return inp;
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

const METRICS = ['ttfb', 'fcp', 'lcp', 'cls', 'inp'] as const;
const show = (metric: (typeof METRICS)[number], value?: number) => {
  if (value === undefined) return '-';
  if (metric === 'cls') return value.toFixed(3);
  // El navegador no informa de las reacciones de menos de 16 ms.
  return metric === 'inp' && !value ? '< 16 ms' : `${Math.round(value)} ms`;
};

/** Mide varias veces lo que tarda una pagina en mostrarse y reaccionar, y adjunta las medidas al reporte. */
export async function measureSpeed(page: Page, options: Options): Promise<Speed> {
  const { open, interact, runs = 5, conditions, ignore } = options;
  if (!Number.isInteger(runs) || runs < 1) throw new Error('runs debe ser un numero entero mayor que 0');
  if (page.context().browser()?.browserType().name() !== 'chromium')
    throw new Error(
      'La velocidad solo se puede medir en Chromium: pon el test en tests/<sitio>/performance/',
    );
  const info = test.info();
  // Un limite de 0 significa que no hay limite.
  if (info.timeout) info.setTimeout(info.timeout + info.project.timeout * (runs - 1) + MAX_WAIT);

  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  await session.send('Network.setCacheDisabled', { cacheDisabled: true });
  // Un service worker puede responder con su propia cache.
  await session.send('Network.setBypassServiceWorker', { bypass: true });
  const network = await watchNetwork(session, ignore);
  if (conditions) {
    await session.send('Emulation.setCPUThrottlingRate', { rate: conditions.cpuSlowdown });
    await session.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: conditions.latency,
      downloadThroughput: (conditions.downloadKbps * 1000) / 8,
      uploadThroughput: (conditions.uploadKbps * 1000) / 8,
    });
  }
  const script = await page.addInitScript(observe);

  const results: Speed[] = [];
  try {
    for (let run = 1; run <= runs; run++) {
      await test.step(`Medir la carga ${run} de ${runs}`, async () => {
        // Sin pasar por una pagina vacia, `open` podria aprovechar la anterior.
        await page.goto('about:blank');
        await open();
        const speed = await readLoad(page, network);
        results.push(interact ? { ...speed, inp: await readInteraction(page, interact) } : speed);
      });
    }
  } finally {
    await script.dispose().catch(() => {});
    // Al cerrar la sesion, Chromium retira la simulacion.
    await session.detach().catch(() => {});
  }

  const middle = (metric: 'ttfb' | 'fcp' | 'lcp' | 'cls') => median(results.map((r) => r[metric]));
  const result: Speed = {
    ttfb: middle('ttfb'),
    fcp: middle('fcp'),
    lcp: middle('lcp'),
    cls: middle('cls'),
    ...(interact ? { inp: median(results.map((r) => r.inp!)) } : {}),
  };
  const row = (name: string, speed: Speed) =>
    `| ${name} | ${METRICS.map((metric) => show(metric, speed[metric])).join(' | ')} |`;
  await info.attach('velocidad.md', {
    contentType: 'text/markdown',
    body: [
      `| Carga | ${METRICS.map((metric) => metric.toUpperCase()).join(' | ')} |`,
      '|---|---|---|---|---|---|',
      ...results.map((speed, i) => row(String(i + 1), speed)),
      row('**Mediana**', result),
      '',
    ].join('\n'),
  });
  return result;
}

/** Comprueba todos los limites a la vez, para ver en un solo fallo cuales se superan. */
export async function expectFast(result: Speed, limits: SpeedLimits = GOOD_SPEED): Promise<void> {
  if (!Object.values(limits).some((limit) => limit !== undefined))
    throw new Error('expectFast necesita al menos un limite');
  await test.step(
    'Comprobar la velocidad de la pagina',
    () => {
      for (const metric of METRICS) {
        const limit = limits[metric];
        if (limit === undefined) continue;
        const value = result[metric];
        if (value === undefined) throw new Error(`${metric} no se midio: pasa \`interact\` a measureSpeed`);
        expect.soft(value, metric.toUpperCase()).toBeLessThanOrEqual(limit);
      }
    },
    { box: true },
  );
}

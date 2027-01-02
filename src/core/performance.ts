import type { EventEmitter } from 'node:events';
import autocannon from 'autocannon';
import { expect, test } from '@playwright/test';
import { apiUrl, env } from './env';

export type Stage = { connections: number; seconds: number };

/** Perfiles habituales. Cada tramo mantiene un numero de conexiones abiertas a la vez. */
export const PROFILES = {
  /** Uso normal y sostenido. */
  load: [
    { connections: 5, seconds: 2 },
    { connections: 20, seconds: 8 },
  ],
  /** Sube por escalones para encontrar donde se degrada. */
  stress: [
    { connections: 20, seconds: 4 },
    { connections: 50, seconds: 4 },
    { connections: 100, seconds: 4 },
  ],
  /** Subida brusca y vuelta a la calma: comprueba que se recupera. */
  spike: [
    { connections: 5, seconds: 3 },
    { connections: 100, seconds: 3 },
    { connections: 5, seconds: 4 },
  ],
  /** Carga moderada durante mas tiempo: descubre fugas y degradacion lenta. */
  soak: [{ connections: 10, seconds: env.SOAK_SECONDS }],
} satisfies Record<string, Stage[]>;

export type LoadRequest = {
  /** Ruta dentro de API_URL, sin barra inicial. */
  path: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  /** Codigo correcto; cualquier otro cuenta como error. Por defecto, 200. */
  status?: number;
};

/** Tiempos en milisegundos. */
export type Measure = {
  requests: number;
  perSecond: number;
  /** Porcentaje de peticiones con otro codigo, cortadas o sin respuesta, o de conexiones bloqueadas si es mayor. */
  errorRate: number;
  p50: number;
  p95: number;
  p99: number;
  /** La respuesta mas lenta: descubre una parada breve, que los percentiles esconden. */
  max: number;
};
export type LoadResult = Measure & { stages: (Stage & Measure)[] };
export type Limits = { p95?: number; p99?: number; errorRate?: number; minPerSecond?: number };

const REQUEST_TIMEOUT = 10; // segundos
/** Un cubo por milisegundo: la memoria no crece con la duracion. El ultimo junta los mas lentos. */
const SLOWEST = REQUEST_TIMEOUT * 1000;
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|.+\.localhost)$/;

/** La carga puede tumbar un sistema: solo se envia a este equipo o a servidores autorizados por su nombre. */
function assertAllowed({ hostname }: URL): void {
  if (LOCAL.test(hostname) || env.PERFORMANCE_HOSTS.includes(hostname)) return;
  throw new Error(
    `No se envia carga a ${hostname}: no es este equipo. Si su responsable lo autoriza, ` +
      `define PERFORMANCE_HOSTS=${hostname}`,
  );
}

type Samples = Stage & {
  times: Uint32Array;
  answered: number;
  /** Con otro codigo. */
  errors: number;
  /** Enviadas y nunca respondidas: conexion cortada o tiempo agotado. */
  lost: number;
  /** Conexiones que al terminar seguian sin respuesta, tras esperarla. */
  hung: number;
};

/** Conexion abierta. `since`: cuando se envio la peticion que sigue sin respuesta. */
type Connection = {
  client: EventEmitter & { responseMax?: number };
  since?: number;
  /** El servidor anuncio que cerraba: la peticion enviada despues no es un fallo suyo. */
  closing: boolean;
};

function runStage(url: URL, stage: Stage, request: LoadRequest): Promise<Samples> {
  const { method = 'GET', body, headers, status = 200 } = request;
  const samples: Samples = {
    ...stage,
    times: new Uint32Array(SLOWEST + 1),
    answered: 0,
    errors: 0,
    lost: 0,
    hung: 0,
  };
  const connections: Connection[] = [];
  return new Promise((resolve, reject) => {
    // Al acabar el tramo no se envia nada mas, pero se espera lo pendiente: asi se distingue lento de bloqueado.
    const drain = setTimeout(() => {
      // Con un maximo ya alcanzado, autocannon cierra cada conexion en cuanto recibe su respuesta.
      for (const { client } of connections) client.responseMax = 1;
    }, stage.seconds * 1000);
    autocannon(
      {
        url: url.href,
        connections: stage.connections,
        duration: stage.seconds + REQUEST_TIMEOUT,
        timeout: REQUEST_TIMEOUT,
        method,
        headers: {
          ...env.EXTRA_HEADERS,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...headers,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        // autocannon no cuenta las peticiones cortadas y, al reconectar, mide mal los tiempos: aqui se sigue cada una.
        setupClient: (autocannonClient) => {
          const client = autocannonClient as unknown as Connection['client'];
          const connection: Connection = { client, closing: false };
          connections.push(connection);
          let keepAlive = true;
          client.on('request', () => {
            if (connection.since !== undefined) {
              if (!connection.closing) samples.lost++;
              connection.closing = false;
            }
            connection.since = performance.now();
          });
          client.on('headers', (info: { shouldKeepAlive?: boolean }) => {
            keepAlive = info.shouldKeepAlive !== false;
          });
          client.on('response', (code: number) => {
            const time = performance.now() - (connection.since ?? performance.now());
            samples.answered++;
            samples.times[Math.min(Math.round(time), SLOWEST)]++;
            if (code !== status) samples.errors++;
            connection.since = undefined;
            connection.closing = !keepAlive;
          });
        },
      },
      (error: Error | null) => {
        clearTimeout(drain);
        if (error) return reject(error);
        samples.hung = connections.filter((c) => c.since !== undefined && !c.closing).length;
        samples.lost += samples.hung;
        return resolve(samples);
      },
    );
  });
}

function measure(all: Samples[]): Measure {
  const sum = (pick: (s: Samples) => number) => all.reduce((total, s) => total + pick(s), 0);
  const answered = sum((s) => s.answered);
  const percentile = (share: number) => {
    if (!answered) return SLOWEST;
    let seen = 0;
    let time = -1;
    while (seen < answered * share) {
      time++;
      seen += sum((s) => s.times[time]);
    }
    return time;
  };
  const requests = answered + sum((s) => s.lost);
  // Un tramo sin ninguna respuesta es una caida, por muchas que hubiera en los demas.
  const isDown = all.some((s) => !s.answered);
  const failed = (sum((s) => s.errors + s.lost) / requests) * 100;
  // Una conexion bloqueada deja de enviar: contada solo como una peticion, pasaria inadvertida.
  const blocked = Math.max(...all.map((s) => (s.hung / s.connections) * 100));
  return {
    requests,
    perSecond: Math.round(answered / sum((s) => s.seconds)),
    errorRate: isDown ? 100 : Math.max(failed, blocked),
    p50: percentile(0.5),
    p95: percentile(0.95),
    p99: percentile(0.99),
    max: percentile(1),
  };
}

const row = (name: string, m: Measure) =>
  `| ${name} | ${m.requests} | ${m.perSecond} | ${m.p50} ms | ${m.p95} ms | ${m.p99} ms | ${m.max} ms | ${m.errorRate.toFixed(2)} % |`;

/** Envia carga a una ruta de API_URL tramo a tramo y adjunta las medidas al reporte. */
export async function runLoad(stages: Stage[], request: LoadRequest): Promise<LoadResult> {
  const url = new URL(request.path, apiUrl);
  assertAllowed(url);
  const info = test.info();
  info.setTimeout(
    info.timeout + stages.reduce((total, s) => total + s.seconds + REQUEST_TIMEOUT + 1, 0) * 1000,
  );

  const samples: Samples[] = [];
  for (const stage of stages) {
    await test.step(`${stage.connections} conexiones durante ${stage.seconds} s`, async () => {
      samples.push(await runStage(url, stage, request));
    });
  }
  const result = { ...measure(samples), stages: stages.map((s, i) => ({ ...s, ...measure([samples[i]]) })) };
  await info.attach('rendimiento.md', {
    contentType: 'text/markdown',
    body: [
      `${request.method ?? 'GET'} ${url.pathname}`,
      '',
      '| Tramo | Peticiones | Por segundo | p50 | p95 | p99 | Máximo | Errores |',
      '|---|---|---|---|---|---|---|---|',
      ...result.stages.map((s) => row(`${s.connections} conexiones, ${s.seconds} s`, s)),
      row('**Total**', result),
      '',
    ].join('\n'),
  });
  return result;
}

/** Comprueba todos los limites a la vez, para ver en un solo fallo cuales se superan. */
export async function expectWithin(result: Measure, limits: Limits): Promise<void> {
  await test.step(
    'Comprobar los limites de rendimiento',
    () => {
      const { p95, p99, errorRate, minPerSecond } = limits;
      if (p95 !== undefined) expect.soft(result.p95, 'p95 en ms').toBeLessThanOrEqual(p95);
      if (p99 !== undefined) expect.soft(result.p99, 'p99 en ms').toBeLessThanOrEqual(p99);
      if (errorRate !== undefined)
        expect.soft(result.errorRate, '% de errores').toBeLessThanOrEqual(errorRate);
      if (minPerSecond !== undefined)
        expect.soft(result.perSecond, 'respuestas por segundo').toBeGreaterThanOrEqual(minPerSecond);
    },
    { box: true },
  );
}

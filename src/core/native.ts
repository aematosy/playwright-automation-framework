import { expect, test } from '@playwright/test';
import { WebDriver, type Client } from 'webdriver';
import { env } from './env';

export type Platform = 'android' | 'ios';
type Selector = { using: string; value: string };
/** El mismo elemento suele localizarse de otra forma en cada sistema. */
export type NativeSelector = { android: Selector; ios: Selector };

const ELEMENT = 'element-6066-11e4-a52e-4f735466cecf';
const MAX_SWIPES = 12;
const quoted = (text: string) => `"${text.replace(/["\\]/g, '\\$&')}"`;

/** Arranca la app en el emulador o simulador. ANDROID_APP e IOS_APP admiten una ruta, una URL o una app instalada. */
export async function openApp(platform: Platform): Promise<NativeApp> {
  const isAndroid = platform === 'android';
  const app = isAndroid ? env.ANDROID_APP : env.IOS_APP;
  const device = isAndroid ? env.ANDROID_DEVICE : env.IOS_DEVICE;
  const variable = isAndroid ? 'ANDROID_APP' : 'IOS_APP';
  if (!app)
    throw new Error(`Falta ${variable} para SITE=${env.SITE}: ruta o URL de la app, o su identificador`);
  const isFile = /[\\/]|\.(apk|apks|aab|ipa|app|zip)$/i.test(app);
  const url = new URL(env.APPIUM_URL);
  const client = await WebDriver.newSession({
    protocol: url.protocol.replace(':', ''),
    hostname: url.hostname,
    port: Number(url.port) || (url.protocol === 'https:' ? 443 : 80),
    path: url.pathname,
    logLevel: 'error',
    connectionRetryCount: 0,
    connectionRetryTimeout: env.NATIVE_START_TIMEOUT,
    capabilities: {
      platformName: isAndroid ? 'Android' : 'iOS',
      'appium:automationName': isAndroid ? 'UiAutomator2' : 'XCUITest',
      ...(isFile ? { 'appium:app': app } : { [isAndroid ? 'appium:appPackage' : 'appium:bundleId']: app }),
      // Android arranca el emulador por su nombre; iOS, el simulador.
      ...(device ? { [isAndroid ? 'appium:avd' : 'appium:deviceName']: device } : {}),
      ...(!isAndroid && env.IOS_VERSION ? { 'appium:platformVersion': env.IOS_VERSION } : {}),
      ...(isAndroid && !isFile ? { 'appium:appWaitActivity': '*' } : {}),
      // Cada test empieza en la primera pantalla, no donde la dejo el anterior.
      'appium:forceAppLaunch': true,
      'appium:newCommandTimeout': 120,
      ...env.NATIVE_CAPABILITIES,
    },
  });
  return new NativeApp(client, platform);
}

/** App abierta en un dispositivo. Las pantallas la reciben como las paginas reciben `page`. */
export class NativeApp {
  constructor(
    private readonly client: Client,
    readonly platform: Platform,
  ) {}

  /** Nombre accesible: `content-desc` en Android, `accessibilityIdentifier` o etiqueta en iOS. Es la primera opcion. */
  getById(id: string): NativeElement {
    return this.element(`"${id}"`, { using: 'accessibility id', value: id });
  }

  getByText(text: string): NativeElement {
    return this.find(
      {
        android: { using: '-android uiautomator', value: `new UiSelector().text(${quoted(text)})` },
        ios: { using: '-ios predicate string', value: `label == ${quoted(text)}` },
      },
      `"${text}"`,
    );
  }

  /** Para lo que no tiene texto ni nombre accesible, con la estrategia de Appium de cada sistema. */
  find(selector: NativeSelector, name: string): NativeElement {
    return this.element(name, selector[this.platform]);
  }

  screenshot(): Promise<string> {
    return this.client.takeScreenshot();
  }

  source(): Promise<string> {
    return this.client.getPageSource();
  }

  close(): Promise<void> {
    return this.client.deleteSession();
  }

  private element(name: string, selector: Selector): NativeElement {
    return new NativeElement(this.client, this.platform, name, selector);
  }
}

/** Se busca de nuevo en cada accion y se espera a que aparezca, como un locator de Playwright. */
export class NativeElement {
  constructor(
    private readonly client: Client,
    private readonly platform: Platform,
    private readonly name: string,
    private readonly selector: Selector,
  ) {}

  tap(): Promise<void> {
    return this.act(`Tocar ${this.name}`, (id) => this.client.elementClick(id));
  }

  fill(value: string, { secret = false } = {}): Promise<void> {
    return this.act(`Escribir "${secret ? '***' : value}" en ${this.name}`, async (id) => {
      await this.client.elementClear(id);
      await this.client.elementSendKeys(id, value);
    });
  }

  async text(): Promise<string> {
    let text = '';
    await this.act(`Leer ${this.name}`, async (id) => {
      text = await this.client.getElementText(id);
    });
    return text;
  }

  async isVisible(): Promise<boolean> {
    const id = await this.locate();
    return id !== undefined && this.client.isElementDisplayed(id);
  }

  async expectVisible(): Promise<void> {
    await expect
      .poll(() => this.isVisible(), { message: `${this.name} no aparecio`, timeout: env.ACTION_TIMEOUT })
      .toBe(true);
  }

  /** Desplaza la pantalla hacia abajo hasta que el elemento se ve. */
  async scrollTo(): Promise<this> {
    await test.step(`Desplazarse hasta ${this.name}`, async () => {
      for (let i = 0; i < MAX_SWIPES; i++) {
        if (await this.isVisible()) return;
        await this.swipeUp();
      }
      await this.expectVisible();
    });
    return this;
  }

  private async swipeUp(): Promise<void> {
    const { width, height } = await this.client.getWindowRect();
    const x = Math.round(width / 2);
    const move = (y: number, duration: number) => ({
      type: 'pointerMove',
      duration,
      x,
      y: Math.round(height * y),
    });
    await this.client.performActions([
      {
        type: 'pointer',
        id: 'dedo',
        parameters: { pointerType: 'touch' },
        actions: [
          move(0.75, 0),
          { type: 'pointerDown', button: 0 },
          move(0.3, 400),
          // Quieto antes de soltar: sin la pausa la lista sigue deslizandose y el toque cae en otro sitio.
          { type: 'pause', duration: 200 },
          { type: 'pointerUp', button: 0 },
        ],
      },
    ]);
    await this.client.releaseActions();
  }

  private act(title: string, action: (id: string) => Promise<unknown>): Promise<void> {
    return test.step(
      title,
      async () => {
        await this.expectVisible();
        const id = await this.locate();
        if (id === undefined) throw new Error(`${this.name} desaparecio antes de usarlo`);
        await action(id);
      },
      { box: true },
    );
  }

  private async locate(): Promise<string | undefined> {
    const found = await this.client.findElements(this.selector.using, this.selector.value);
    return (found[0] as Record<string, string> | undefined)?.[ELEMENT];
  }
}

import type { NativeApp, NativeElement } from '@core/native';

/** Informacion del dispositivo, al final de los Ajustes en Android y en «General > About» en iOS. En Android, con el sistema en ingles. */
export class AboutScreen {
  private readonly version: NativeElement;

  constructor(private readonly app: NativeApp) {
    this.version = app.find(
      {
        android: {
          using: 'xpath',
          value: '//*[@text="Android version"]/following-sibling::*[@resource-id="android:id/summary"]',
        },
        ios: { using: '-ios predicate string', value: 'name == "SW_VERSION_SPECIFIER"' },
      },
      'la version del sistema',
    );
  }

  async openFromHome(): Promise<void> {
    if (this.app.platform === 'ios') {
      await (await this.app.getById('com.apple.settings.general').scrollTo()).tap();
      await this.app.getById('com.apple.settings.general.about').tap();
    } else {
      // Cambia con el aparato: About phone, About tablet, About emulated device.
      const value = 'new UiSelector().textStartsWith("About ")';
      const entry = { using: '-android uiautomator', value };
      await (await this.app.find({ android: entry, ios: entry }, '"About…"').scrollTo()).tap();
    }
  }

  async systemVersion(): Promise<string> {
    return (await this.version.scrollTo()).text();
  }
}

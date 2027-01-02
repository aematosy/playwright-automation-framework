import { Dialog, Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';

export type DialogButton = 'Click for JS Alert' | 'Click for JS Confirm' | 'Click for JS Prompt';

export class JavaScriptAlertsPage extends BasePage {
  readonly path = '/javascript_alerts';
  protected readonly readyLocator: Locator;
  private readonly result: Locator;

  constructor(page: Page) {
    super(page);
    this.result = page.locator('#result');
    this.readyLocator = page.getByRole('heading', { name: 'JavaScript Alerts' });
  }

  /** Abre el dialogo y lo acepta, con un texto si es un prompt. Devuelve su mensaje. */
  async accept(button: DialogButton, text?: string): Promise<string> {
    return this.answer(button, 'aceptar', (dialog) => dialog.accept(text));
  }

  /** Abre el dialogo y lo cancela. Devuelve su mensaje. */
  async dismiss(button: DialogButton): Promise<string> {
    return this.answer(button, 'cancelar', (dialog) => dialog.dismiss());
  }

  async expectResult(text: string): Promise<void> {
    await expect(this.result).toHaveText(text);
  }

  private answer(
    button: DialogButton,
    action: string,
    respond: (dialog: Dialog) => Promise<void>,
  ): Promise<string> {
    return this.step(`${button}: ${action} el dialogo`, async () => {
      // El click no termina hasta que se responde: el dialogo se atiende a la vez.
      const [message] = await Promise.all([
        this.page.waitForEvent('dialog').then(async (dialog) => {
          await respond(dialog);
          return dialog.message();
        }),
        this.page.getByRole('button', { name: button, exact: true }).click(),
      ]);
      return message;
    });
  }
}

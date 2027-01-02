import { Locator, Page, test } from '@playwright/test';

/** Fragmento reutilizable de UI (header, menu, modal...) anclado a un locator raiz. */
export abstract class BaseComponent {
  constructor(
    protected readonly page: Page,
    protected readonly root: Locator = page.locator('body'),
  ) {}

  protected step<T>(title: string, body: () => Promise<T>): Promise<T> {
    return test.step(title, body, { box: true });
  }
}

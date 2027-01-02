import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';

/** La pagina tiene dos tablas con los mismos datos: esta clase usa la primera. */
export class TablesPage extends BasePage {
  readonly path = '/tables';
  protected readonly readyLocator: Locator;
  private readonly table: Locator;

  constructor(page: Page) {
    super(page);
    this.table = page.locator('#table1');
    this.readyLocator = this.table;
  }

  async sortByDue(): Promise<void> {
    await this.click(this.table.getByRole('columnheader', { name: 'Due' }), 'cabecera Due');
  }

  /** Due es la unica columna con importes. */
  async expectDuesInOrder(dues: string[]): Promise<void> {
    await expect(this.table.getByRole('cell', { name: /^\$/ })).toHaveText(dues);
  }

  async expectRow(lastName: string, { email, due }: { email: string; due: string }): Promise<void> {
    const row = this.table
      .getByRole('row')
      .filter({ has: this.page.getByRole('cell', { name: lastName, exact: true }) });
    await expect(row.getByRole('cell', { name: email, exact: true })).toBeVisible();
    await expect(row.getByRole('cell', { name: due, exact: true })).toBeVisible();
  }
}

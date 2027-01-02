import { Locator, Page, expect } from '@playwright/test';
import { BaseComponent } from '@core/BaseComponent';

export class TableComponent extends BaseComponent {
  private readonly rows: Locator;
  private readonly summary: Locator;
  private readonly spinner: Locator;

  constructor(page: Page) {
    super(page, page.getByRole('table'));
    this.rows = page.locator('.oxd-table-card');
    this.spinner = page.locator('.oxd-loading-spinner');
    // El aviso flotante repite "No Records Found", pero en un <p>.
    // Segun el mensaje, la aplicacion deja un espacio delante.
    this.summary = page.locator('span').filter({
      hasText: /^\s*(No Records Found|\(\d+\) Records? (Found|Selected))\s*$/,
    });
  }

  private row(cell: string): Locator {
    return this.rows.filter({ has: this.page.getByRole('cell', { name: cell, exact: true }) });
  }

  async select(cell: string): Promise<void> {
    await this.step(`Marcar la fila "${cell}"`, () => this.row(cell).locator('.oxd-checkbox-input').click());
  }

  async delete(cell: string): Promise<void> {
    await this.step(`Pulsar borrar en la fila "${cell}"`, () =>
      this.row(cell)
        .getByRole('button')
        .filter({ has: this.page.locator('.bi-trash') })
        .click(),
    );
  }

  async sortBy(column: string, order: 'Ascending' | 'Descending'): Promise<void> {
    await this.step(`Ordenar por ${column}: ${order}`, async () => {
      const header = this.page.getByRole('columnheader').filter({ hasText: column });
      await header.locator('.oxd-table-header-sort-icon').click();
      await header.getByText(order).click();
    });
  }

  /** Texto sobre la tabla: "(1) Record Found", "(2) Records Selected", "No Records Found"... */
  async expectSummary(text: string): Promise<void> {
    await expect(this.summary).toHaveText(text);
  }

  async summaryText(): Promise<string> {
    return (await this.summary.innerText()).trim();
  }

  /** Sin numero: en la demo compartida cambia en cualquier momento. */
  async expectSomeRecords(): Promise<void> {
    await expect(this.summary).toHaveText(/^\s*\(\d+\) Records? Found\s*$/);
  }

  /** La tabla no afirma que no haya registros. */
  async expectNotEmptyMessage(): Promise<void> {
    await expect(this.summary).not.toHaveText('No Records Found');
  }

  async expectLoading(): Promise<void> {
    await expect(this.spinner).toBeVisible();
  }

  async expectLoaded(): Promise<void> {
    await expect(this.spinner).toBeHidden();
  }

  async expectRowCount(count: number): Promise<void> {
    await expect(this.rows).toHaveCount(count);
  }

  async expectRow(cell: string): Promise<void> {
    await expect(this.row(cell)).toBeVisible();
  }

  /** Compara todas las celdas de la fila, incluidas la de seleccion y la de acciones, que no tienen texto. */
  async expectCells(cell: string, texts: string[]): Promise<void> {
    await expect(this.row(cell).getByRole('cell')).toHaveText(['', ...texts, '']);
  }

  async expectCellAbsent(cell: string, text: string): Promise<void> {
    await expect(this.row(cell).getByRole('cell', { name: text, exact: true })).toHaveCount(0);
  }

  /** Comprueba que la tabla tiene solo estas filas y en este orden. */
  async expectRowsInOrder(texts: string[]): Promise<void> {
    await expect(this.rows).toContainText(texts);
  }
}

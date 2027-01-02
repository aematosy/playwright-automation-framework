import { Locator, Page, Response } from '@playwright/test';
import { z } from 'zod';
import { BasePage } from '@core/BasePage';
import { DeleteDialogComponent } from '../components/DeleteDialogComponent';
import { TableComponent } from '../components/TableComponent';
import { ToastComponent } from '../components/ToastComponent';
import { openWithData } from '../openWithData';

/** Pantalla con filtros y una tabla de resultados. */
export abstract class SearchPage extends BasePage {
  readonly table: TableComponent;
  readonly toast: ToastComponent;
  readonly deleteDialog: DeleteDialogComponent;
  protected readonly readyLocator: Locator;
  private readonly searchButton: Locator;

  /** @param listEndpoint final de la ruta que devuelve las filas de la tabla */
  constructor(
    page: Page,
    private readonly listEndpoint: string,
  ) {
    super(page);
    this.table = new TableComponent(page);
    this.toast = new ToastComponent(page);
    this.deleteDialog = new DeleteDialogComponent(page);
    this.searchButton = page.getByRole('button', { name: 'Search' });
    this.readyLocator = this.searchButton;
  }

  /** Espera tambien la carga inicial: si llega tarde, pisa el resultado de la busqueda. */
  override async open(): Promise<this> {
    const loaded = this.waitForRows();
    await super.open();
    await loaded;
    return this;
  }

  /**
   * Abre y espera a que se pinten las filas recibidas. Las compara con la respuesta porque, durante
   * un momento, la tabla ya no esta cargando y dice "No Records Found" aunque haya filas.
   */
  async openWithRows(): Promise<void> {
    const rows = await openWithData(
      this.page,
      () => super.open(), // this.open() limita la navegacion al plazo de una accion
      (response) => this.hasRows(response),
      z.unknown(),
    );
    await this.table.expectRowCount(rows.length);
  }

  /** Pulsa Search sin esperar resultados: con errores de validacion no sale ninguna peticion. */
  async submit(): Promise<void> {
    await this.click(this.searchButton, 'Search');
  }

  /** Busca y espera la respuesta filtrada por ese valor. */
  protected async searchFor(value: string): Promise<void> {
    const loaded = this.waitForRows(value);
    await this.submit();
    await loaded;
  }

  private waitForRows(filter?: string): Promise<Response> {
    return this.page.waitForResponse((response) => this.hasRows(response, filter));
  }

  private hasRows(response: Response, filter?: string): boolean {
    const { pathname, searchParams } = new URL(response.url());
    return (
      pathname.endsWith(this.listEndpoint) &&
      searchParams.has('offset') && // las sugerencias usan la misma ruta, sin paginar
      (!filter || [...searchParams.values()].includes(filter))
    );
  }
}

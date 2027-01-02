import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import { actionSummarySchema } from '../api/models';
import { SideMenuComponent } from '../components/SideMenuComponent';
import { UserMenuComponent } from '../components/UserMenuComponent';
import { openWithData } from '../openWithData';

export class DashboardPage extends BasePage {
  readonly path = '/dashboard/index';
  readonly sideMenu: SideMenuComponent;
  readonly userMenu: UserMenuComponent;
  protected readonly readyLocator: Locator;
  private readonly spinners: Locator;
  private readonly pendingActions: Locator;
  private readonly buzzPosts: Locator;
  private readonly employeesOnLeave: Locator;
  private readonly chartGroups: Locator;

  constructor(page: Page) {
    super(page);
    this.sideMenu = new SideMenuComponent(page);
    this.userMenu = new UserMenuComponent(page);
    this.readyLocator = page.getByRole('heading', { name: 'Dashboard' });
    this.spinners = page.locator('.oxd-loading-spinner');
    this.pendingActions = page.locator('.orangehrm-todo-list-item');
    this.buzzPosts = page.locator('.orangehrm-buzz-widget-card');
    this.employeesOnLeave = page.locator('.orangehrm-leave-card');
    this.chartGroups = page.locator('.emp-distrib-chart').getByRole('listitem');
  }

  /**
   * Abre y espera a que carguen los widgets. "My Actions" no muestra que esta cargando: dice que no hay
   * acciones pendientes hasta que llegan, asi que se compara con la respuesta.
   */
  async openWithWidgets(): Promise<void> {
    const actions = await openWithData(
      this.page,
      () => this.open(),
      (response) => new URL(response.url()).pathname.endsWith('/dashboard/employees/action-summary'),
      actionSummarySchema,
    );
    // Un elemento por tipo de accion; los que no tienen ninguna pendiente no se pintan.
    const pending = actions.filter(({ pendingActionCount }) => pendingActionCount > 0);
    await expect(this.pendingActions).toHaveCount(pending.length);
    await expect(this.spinners).toHaveCount(0);
  }

  /** @param content elementos pintados; `chartGroups` suma las leyendas de los dos graficos */
  async expectWidgetContent(content: {
    buzzPosts: number;
    employeesOnLeave: number;
    chartGroups: number;
  }): Promise<void> {
    await expect(this.buzzPosts).toHaveCount(content.buzzPosts);
    await expect(this.employeesOnLeave).toHaveCount(content.employeesOnLeave);
    await expect(this.chartGroups).toHaveCount(content.chartGroups);
  }
}

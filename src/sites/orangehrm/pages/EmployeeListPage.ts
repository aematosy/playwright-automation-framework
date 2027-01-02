import { Locator, Page } from '@playwright/test';
import { AutocompleteComponent } from '../components/AutocompleteComponent';
import { FieldComponent } from '../components/FieldComponent';
import type { EmployeeData } from '../data/factories';
import { SearchPage } from './SearchPage';

export class EmployeeListPage extends SearchPage {
  readonly path = '/pim/viewEmployeeList';
  private readonly employeeName: AutocompleteComponent;
  private readonly employeeId: FieldComponent;
  private readonly deleteSelectedButton: Locator;

  constructor(page: Page) {
    super(page, '/pim/employees');
    this.employeeName = new AutocompleteComponent(page, 'Employee Name');
    this.employeeId = new FieldComponent(page, 'Employee Id');
    this.deleteSelectedButton = page.getByRole('button', { name: 'Delete Selected' });
  }

  async searchById(employeeId: string): Promise<void> {
    await this.employeeId.fill(employeeId);
    await this.searchFor(employeeId);
  }

  /** Busca el texto tal cual, sin elegir una sugerencia. */
  async searchByName(name: string): Promise<void> {
    await this.employeeName.search(name);
    await this.searchFor(name);
  }

  async sortByFirstName(order: 'Ascending' | 'Descending'): Promise<void> {
    await this.table.sortBy('First (& Middle) Name', order);
  }

  async deleteSelected(): Promise<void> {
    await this.click(this.deleteSelectedButton, 'Delete Selected');
  }

  /** Empleado recien creado: sin puesto, estado, unidad ni supervisor. */
  async expectEmployee({ employeeId, firstName, lastName }: EmployeeData): Promise<void> {
    await this.table.expectCells(employeeId, [employeeId, firstName, lastName, '', '', '', '']);
  }
}

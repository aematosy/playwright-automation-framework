import { Page } from '@playwright/test';
import { AutocompleteComponent } from '../components/AutocompleteComponent';
import { DateComponent } from '../components/DateComponent';
import { SelectComponent } from '../components/SelectComponent';
import { SearchPage } from './SearchPage';

export class LeaveListPage extends SearchPage {
  readonly path = '/leave/viewLeaveList';
  readonly fromDate: DateComponent;
  readonly toDate: DateComponent;
  readonly statuses: SelectComponent;
  readonly employeeName: AutocompleteComponent;

  constructor(page: Page) {
    super(page, '/leave/employees/leave-requests');
    this.fromDate = new DateComponent(page, 'From Date');
    this.toDate = new DateComponent(page, 'To Date');
    this.statuses = new SelectComponent(page, 'Show Leave with Status');
    this.employeeName = new AutocompleteComponent(page, 'Employee Name');
  }

  /** Las fechas del periodo actual se rellenan despues de pintar el formulario. */
  override async waitUntilLoaded(): Promise<this> {
    await super.waitUntilLoaded();
    await this.fromDate.waitUntilFilled();
    await this.toDate.waitUntilFilled();
    return this;
  }
}

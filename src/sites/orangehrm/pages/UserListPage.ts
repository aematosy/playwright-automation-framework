import { Page } from '@playwright/test';
import { FieldComponent } from '../components/FieldComponent';
import { SearchPage } from './SearchPage';

export class UserListPage extends SearchPage {
  readonly path = '/admin/viewSystemUsers';
  private readonly username: FieldComponent;

  constructor(page: Page) {
    super(page, '/admin/users');
    this.username = new FieldComponent(page, 'Username');
  }

  async searchByUsername(username: string): Promise<void> {
    await this.username.fill(username);
    await this.searchFor(username);
  }
}

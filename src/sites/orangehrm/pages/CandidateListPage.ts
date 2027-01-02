import { Page } from '@playwright/test';
import { FieldComponent } from '../components/FieldComponent';
import { SearchPage } from './SearchPage';

export class CandidateListPage extends SearchPage {
  readonly path = '/recruitment/viewCandidates';
  private readonly keywords: FieldComponent;

  constructor(page: Page) {
    super(page, '/recruitment/candidates');
    this.keywords = new FieldComponent(page, 'Keywords');
  }

  async searchByKeywords(keywords: string): Promise<void> {
    await this.keywords.fill(keywords);
    await this.searchFor(keywords);
  }
}

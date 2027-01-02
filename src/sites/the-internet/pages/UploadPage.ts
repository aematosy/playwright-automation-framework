import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';

/** El formulario y el resultado comparten la misma URL. */
export class UploadPage extends BasePage {
  readonly path = '/upload';
  protected readonly readyLocator: Locator;
  private readonly fileInput: Locator;
  private readonly submit: Locator;
  private readonly heading: Locator;
  private readonly uploadedFile: Locator;

  constructor(page: Page) {
    super(page);
    // El campo no tiene etiqueta.
    this.fileInput = page.locator('#file-upload');
    this.submit = page.getByRole('button', { name: 'Upload', exact: true });
    this.heading = page.getByRole('heading', { level: 3 });
    this.uploadedFile = page.locator('#uploaded-files');
    this.readyLocator = this.submit;
  }

  /** Sube un archivo de texto creado en memoria. */
  async uploadText(name: string, content: string): Promise<void> {
    await this.step(`Subir "${name}"`, async () => {
      await this.fileInput.setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(content) });
      await this.submit.click();
    });
  }

  async expectUploaded(name: string): Promise<void> {
    await expect(this.heading).toHaveText('File Uploaded!');
    await expect(this.uploadedFile).toHaveText(name);
  }
}

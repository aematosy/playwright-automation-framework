import { FieldComponent } from './FieldComponent';

export class AutocompleteComponent extends FieldComponent {
  /** Escribe y espera las sugerencias, sin elegir ninguna. */
  async search(text: string): Promise<void> {
    await this.step(`Buscar "${text}" en ${this.name}`, async () => {
      const suggestions = this.page.waitForResponse((response) =>
        [...new URL(response.url()).searchParams.values()].includes(text),
      );
      await this.input.fill(text);
      await suggestions;
    });
  }

  /** "No Records Found" tambien es una opcion: hay que elegir siempre por nombre. */
  async choose(option: string): Promise<void> {
    await this.search(option);
    await this.step(`Elegir "${option}" en ${this.name}`, () =>
      this.page.getByRole('option', { name: option, exact: true }).click(),
    );
  }
}

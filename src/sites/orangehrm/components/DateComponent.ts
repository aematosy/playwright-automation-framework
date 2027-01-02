import { FieldComponent } from './FieldComponent';

/** El formato de fecha es configurable: se lee siempre del placeholder. */
export class DateComponent extends FieldComponent {
  async format(): Promise<string> {
    const placeholder = await this.input.getAttribute('placeholder');
    if (!placeholder) throw new Error(`${this.name} no indica el formato de fecha`);
    return placeholder;
  }

  /** @param isoDate fecha en formato yyyy-mm-dd */
  async setDate(isoDate: string): Promise<void> {
    const [year, month, day] = isoDate.split('-');
    const format = await this.format();
    await this.fill(format.replace('yyyy', year).replace('mm', month).replace('dd', day));
  }

  override async fill(value: string): Promise<void> {
    await super.fill(value);
    // Cierra el calendario, que puede tapar los botones.
    await this.input.press('Tab');
  }
}

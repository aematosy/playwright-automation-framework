import { expectAccessible } from '@core/accessibility';
import { test } from '@sites/the-internet/fixtures';
import { AutocompletePage } from '@sites/the-internet/pages/AutocompletePage';
import { DropdownPage } from '@sites/the-internet/pages/DropdownPage';
import { DynamicControlsPage } from '@sites/the-internet/pages/DynamicControlsPage';
import { JavaScriptAlertsPage } from '@sites/the-internet/pages/JavaScriptAlertsPage';
import { LoginPage } from '@sites/the-internet/pages/LoginPage';
import { TablesPage } from '@sites/the-internet/pages/TablesPage';
import { UploadPage } from '@sites/the-internet/pages/UploadPage';
import { WindowsPage } from '@sites/the-internet/pages/WindowsPages';

test.describe('Accesibilidad', { tag: ['@a11y', '@regression'] }, () => {
  for (const { caso, PageObject, known } of [
    { caso: 'login', PageObject: LoginPage },
    // La casilla y el campo de texto no tienen etiqueta.
    { caso: 'controles dinamicos', PageObject: DynamicControlsPage, known: { label: 2 } },
    { caso: 'dialogos', PageObject: JavaScriptAlertsPage },
    { caso: 'tablas', PageObject: TablesPage },
    // El selector de archivo no tiene etiqueta.
    { caso: 'subida de archivos', PageObject: UploadPage, known: { label: 1 } },
    { caso: 'autocompletar', PageObject: AutocompletePage },
    { caso: 'ventanas', PageObject: WindowsPage },
    // La lista no tiene nombre accesible.
    { caso: 'lista desplegable', PageObject: DropdownPage, known: { 'select-name': 1 } },
  ]) {
    test(caso, async ({ page }) => {
      await new PageObject(page).open();
      await expectAccessible(page, known);
    });
  }
});

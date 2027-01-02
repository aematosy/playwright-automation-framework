import { test } from '@sites/the-internet/fixtures';

test.describe('Contenido dinamico', { tag: '@regression' }, () => {
  test('el resultado aparece al terminar la carga', async ({ dynamicLoadingPage }) => {
    await dynamicLoadingPage.open();
    await dynamicLoadingPage.expectNoResult();
    await dynamicLoadingPage.start();
    await dynamicLoadingPage.expectLoading();
    await dynamicLoadingPage.expectNoResult();
    await dynamicLoadingPage.expectResult();
  });

  test('quitar y volver a poner la casilla', async ({ dynamicControlsPage }) => {
    await dynamicControlsPage.open();
    await dynamicControlsPage.expectCheckboxPresent();
    await dynamicControlsPage.removeCheckbox();
    await dynamicControlsPage.expectMessage("It's gone!");
    await dynamicControlsPage.expectCheckboxAbsent();
    await dynamicControlsPage.addCheckbox();
    await dynamicControlsPage.expectMessage("It's back!");
    await dynamicControlsPage.expectCheckboxPresent();
  });

  test('habilitar y deshabilitar el campo conserva el texto', async ({ dynamicControlsPage }) => {
    await dynamicControlsPage.open();
    await dynamicControlsPage.expectInputDisabled();
    await dynamicControlsPage.enableInput();
    await dynamicControlsPage.expectMessage("It's enabled!");
    await dynamicControlsPage.expectInputEnabled();
    await dynamicControlsPage.write('hola');
    await dynamicControlsPage.disableInput();
    await dynamicControlsPage.expectMessage("It's disabled!");
    await dynamicControlsPage.expectInputDisabled();
    await dynamicControlsPage.expectInputValue('hola');
  });
});

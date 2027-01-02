import { test } from '@sites/the-internet/fixtures';

const placeholder = 'Please select an option';

test.describe('Lista desplegable', { tag: '@regression' }, () => {
  test('la lista empieza sin opcion valida y permite elegir y cambiar', async ({ dropdownPage }) => {
    await dropdownPage.open();
    await dropdownPage.expectOptions([placeholder, 'Option 1', 'Option 2']);
    await dropdownPage.expectSelected(placeholder);
    await dropdownPage.expectOnlyDisabled(placeholder);
    await dropdownPage.choose('Option 1');
    await dropdownPage.expectSelected('Option 1');
    await dropdownPage.choose('Option 2');
    await dropdownPage.expectSelected('Option 2');
  });
});

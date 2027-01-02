import { test } from '@sites/the-internet/fixtures';

test.describe('Marcos y ventanas', { tag: '@regression' }, () => {
  test('cada marco anidado muestra su contenido', async ({ nestedFramesPage }) => {
    await nestedFramesPage.open();
    await nestedFramesPage.expectTopFrame('left', 'LEFT');
    await nestedFramesPage.expectTopFrame('middle', 'MIDDLE');
    await nestedFramesPage.expectTopFrame('right', 'RIGHT');
    await nestedFramesPage.expectBottomFrame('BOTTOM');
  });

  test('el enlace abre otra pestana y conserva la original', async ({ windowsPage }) => {
    await windowsPage.open();
    const newWindow = await windowsPage.openNewWindow();
    await newWindow.expectUrl('./windows/new');
    await newWindow.expectHeading('New Window');
    await windowsPage.expectUrl('./windows');
    await windowsPage.expectContent();
  });
});

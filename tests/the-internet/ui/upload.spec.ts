import { randomUUID } from 'node:crypto';
import { test } from '@sites/the-internet/fixtures';

test.describe('Subida de archivos', { tag: '@regression' }, () => {
  test('subir un archivo muestra su nombre', async ({ uploadPage }) => {
    const name = `prueba-${randomUUID()}.txt`;
    await uploadPage.open();
    await uploadPage.uploadText(name, 'Archivo de prueba');
    await uploadPage.expectUploaded(name);
  });
});

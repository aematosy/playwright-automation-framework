import { test } from '@sites/the-internet/fixtures';

test.describe('Autocompletado', { tag: '@regression' }, () => {
  test.beforeEach(async ({ autocompletePage }) => {
    await autocompletePage.open();
  });

  test('elegir una sugerencia con el teclado', async ({ autocompletePage }) => {
    await autocompletePage.search('ap');
    await autocompletePage.expectSuggestions(['Apple', 'Apricot']);
    await autocompletePage.expectStatus('2 suggestions');
    await autocompletePage.pressKey('ArrowDown');
    await autocompletePage.expectHighlighted('Apple');
    await autocompletePage.pressKey('Enter');
    await autocompletePage.expectValue('Apple');
    await autocompletePage.expectListClosed();
    await autocompletePage.expectSelection('You selected: Apple');
  });

  test('una busqueda sin resultados no ofrece nada', { tag: '@negative' }, async ({ autocompletePage }) => {
    await autocompletePage.search('zzz');
    await autocompletePage.expectStatus('No suggestions');
    await autocompletePage.expectListClosed();
    await autocompletePage.expectSelection('Nothing selected');
  });
});

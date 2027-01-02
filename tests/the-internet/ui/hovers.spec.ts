import { knownDefect } from '@core/knownDefect';
import { test } from '@sites/the-internet/fixtures';

const figures = [
  { user: 'user1', profile: '/users/1' },
  { user: 'user2', profile: '/users/2' },
  { user: 'user3', profile: '/users/3' },
];

test.describe('Figuras con leyenda', { tag: '@regression' }, () => {
  test('cada figura muestra solo su nombre y su enlace al pasar el raton', async ({ hoversPage }) => {
    await hoversPage.open();
    await hoversPage.expectNoCaption();
    for (const { user, profile } of figures) {
      await hoversPage.hoverFigure(user);
      // Los perfiles responden 404: se comprueba el destino sin abrirlo.
      await hoversPage.expectOnlyCaption(user, profile);
    }
    await hoversPage.hoverHeading();
    await hoversPage.expectNoCaption();
  });

  test('la leyenda de una figura se alcanza con el teclado', { tag: '@a11y' }, async ({ hoversPage }) => {
    await hoversPage.open();
    // Fuera de knownDefect: que falten las figuras o que Tab no mueva el foco es otro fallo.
    await hoversPage.expectFigures(figures.map(({ user }) => user));
    await hoversPage.tabToFigureOrFooter();

    // WCAG 2.1.1. El foco salta las figuras y llega al primer enlace del pie.
    await knownDefect(
      'las leyendas de las figuras no se alcanzan con el teclado',
      'Received: "Elemental Selenium"',
      () => hoversPage.expectFocusOnCaption(),
    );
  });
});

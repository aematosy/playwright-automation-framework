import { test } from '@sites/toolshop/fixtures';

test.describe('Favoritos', { tag: ['@shop', '@regression'] }, () => {
  test('el cliente guarda un favorito desde el producto y lo quita en su cuenta', async ({
    notFavorite,
    productPage,
    favoritesPage,
  }) => {
    const { id, name } = await notFavorite();
    await productPage.openFor(id);
    await productPage.addToFavorites();
    await productPage.toast.expectMessage('Product added to your favorites list.');

    await favoritesPage.open();
    await favoritesPage.expectProduct(name);
    await favoritesPage.remove(name);
    await favoritesPage.expectNoProduct(name);
  });

  test.describe('sin sesion', { tag: '@negative' }, () => {
    test.use({ visitor: true });

    test('guardar un favorito sin sesion avisa al visitante', async ({ productForSale, productPage }) => {
      await productPage.openFor(productForSale.id);
      await productPage.addToFavorites();
      await productPage.toast.expectMessage('Unauthorized, can not add product to your favorite list.');
    });
  });
});

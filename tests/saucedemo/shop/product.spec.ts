import { test } from '@sites/saucedemo/fixtures';

test.describe('Detalle de producto', { tag: ['@shop', '@regression'] }, () => {
  test('agregar al carrito desde el detalle', async ({
    inventoryPage,
    productPage,
    cartPage,
    checkoutInfoPage,
    products,
  }) => {
    const [product] = products;
    await inventoryPage.open();
    await inventoryPage.openProduct(product.name);
    await productPage.waitUntilLoaded();
    await productPage.expectProduct(product);
    await productPage.addToCart();
    await productPage.header.expectCartCount(1);
    await productPage.header.openCart();
    await cartPage.waitUntilLoaded();
    await cartPage.expectItems([product.name]);
    await cartPage.checkout();
    await checkoutInfoPage.waitUntilLoaded();
  });

  test('quitar un producto desde el detalle no afecta al resto del carrito', async ({
    inventoryPage,
    productPage,
    cartPage,
    products,
  }) => {
    const [removed, kept] = products;
    await inventoryPage.open();
    await inventoryPage.addMany([removed.name, kept.name]);
    await inventoryPage.openProduct(removed.name);
    await productPage.waitUntilLoaded();
    await productPage.expectProduct(removed);
    await productPage.header.expectCartCount(2);
    await productPage.removeFromCart();
    await productPage.expectNotInCart();
    await productPage.header.expectCartCount(1);
    await productPage.header.openCart();
    await cartPage.waitUntilLoaded();
    await cartPage.expectItems([kept.name]);
  });

  test('volver al catalogo con el boton conserva lo agregado en el detalle', async ({
    inventoryPage,
    productPage,
    products,
  }) => {
    const addedInCatalog = products[0];
    const addedInDetail = products[4];
    await inventoryPage.open();
    await inventoryPage.addToCart(addedInCatalog.name);
    await inventoryPage.openProduct(addedInDetail.name);
    await productPage.waitUntilLoaded();
    await productPage.addToCart();
    await productPage.backToProducts();
    await inventoryPage.waitUntilLoaded();
    await inventoryPage.expectProductCount(products.length);
    await inventoryPage.header.expectCartCount(2);
    await inventoryPage.expectOnlyInCart([addedInCatalog, addedInDetail], products);
  });

  test('volver al catalogo con el atras del navegador conserva lo agregado en el detalle', async ({
    inventoryPage,
    productPage,
    products,
  }) => {
    const addedInCatalog = products[0];
    const addedInDetail = products[4];
    await inventoryPage.open();
    await inventoryPage.addToCart(addedInCatalog.name);
    await inventoryPage.openProduct(addedInDetail.name);
    await productPage.waitUntilLoaded();
    await productPage.addToCart();
    await productPage.goBackInBrowser();
    await inventoryPage.waitUntilLoaded();
    await inventoryPage.expectProductCount(products.length);
    await inventoryPage.header.expectCartCount(2);
    await inventoryPage.expectOnlyInCart([addedInCatalog, addedInDetail], products);
  });

  test(
    'un id inexistente no muestra un producto',
    { tag: '@negative' },
    async ({ productPage, products }) => {
      // Un id valido demuestra que la pagina lo recibe: sin id muestra el mismo mensaje.
      await productPage.openById(0);
      await productPage.expectProduct(products[1]);
      // Los ids del catalogo van de 0 a 5: 6 es el primero fuera de rango.
      await productPage.openById(6);
      await productPage.expectNotFound();
    },
  );
});

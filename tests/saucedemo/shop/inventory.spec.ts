import { test, expect } from '@sites/saucedemo/fixtures';

test.describe('Inventario', { tag: ['@shop', '@regression'] }, () => {
  test.beforeEach(async ({ inventoryPage }) => {
    await inventoryPage.open();
  });

  test('muestra todos los productos del catalogo', { tag: '@smoke' }, async ({ inventoryPage, products }) => {
    await inventoryPage.expectProductCount(products.length);
    const expected = products.map((p) => p.name).sort();
    await expect.poll(async () => (await inventoryPage.productNames()).sort()).toEqual(expected);
  });

  test('precios coinciden con el catalogo esperado', async ({ inventoryPage, products }) => {
    for (const product of products) await inventoryPage.expectPrice(product);
  });

  test('cada producto muestra su foto', async ({ inventoryPage, products }) => {
    for (const product of products) await inventoryPage.expectPhoto(product);
  });

  test('ordenar por nombre A-Z y Z-A', async ({ inventoryPage, products }) => {
    const az = products.map((p) => p.name).sort();
    // Z-A primero: A-Z es el orden inicial y comprobarlo antes no probaria nada.
    await inventoryPage.sortBy('za');
    await inventoryPage.expectNamesInOrder([...az].reverse());
    await inventoryPage.sortBy('az');
    await inventoryPage.expectNamesInOrder(az);
  });

  test('ordenar por precio ascendente y descendente', async ({ inventoryPage, products }) => {
    const asc = products.map((p) => p.price).sort((a, b) => a - b);
    await inventoryPage.sortBy('lohi');
    await inventoryPage.expectPricesInOrder(asc);
    await inventoryPage.sortBy('hilo');
    await inventoryPage.expectPricesInOrder([...asc].reverse());
  });

  test('ordenar por precio conserva el precio y el estado de carrito de cada producto', async ({
    inventoryPage,
    products,
  }) => {
    const [added] = products;
    await inventoryPage.addToCart(added.name);
    await inventoryPage.sortBy('hilo');
    await inventoryPage.expectPricesInOrder(products.map((p) => p.price).sort((a, b) => b - a));
    for (const product of products) await inventoryPage.expectPrice(product);
    await inventoryPage.expectOnlyInCart([added], products);
    await inventoryPage.header.expectCartCount(1);
  });

  test('agregar y quitar productos actualiza el contador', async ({ inventoryPage, products }) => {
    await inventoryPage.addMany([products[0].name, products[1].name]);
    await inventoryPage.header.expectCartCount(2);
    await inventoryPage.removeFromCart(products[0].name);
    await inventoryPage.header.expectCartCount(1);
    await inventoryPage.removeFromCart(products[1].name);
    await inventoryPage.header.expectCartCount(0);
  });
});

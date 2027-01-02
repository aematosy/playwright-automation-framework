import { test, expect } from '@sites/toolshop/fixtures';
import { expectStatus, parseBody } from '@core/api';
import { holdRequests } from '@core/faults';
import { knownDefect } from '@core/knownDefect';
import type { ProductFilter, ProductsService } from '@sites/toolshop/api/ProductsService';
import { pageOf, productSchema } from '@sites/toolshop/api/models';

test.use({ visitor: true });

/** Nombres de la primera pagina segun la API, con el rango de precio que la web aplica al empezar. */
const namesOf = async (products: ProductsService, filter: ProductFilter): Promise<string[]> => {
  const response = await products.list({ between: 'price,1,100', ...filter });
  await expectStatus(response, 200);
  return (await parseBody(response, pageOf(productSchema))).data.map(({ name }) => name);
};

test.describe('Inicio', { tag: ['@shop', '@regression'] }, () => {
  test('un visitante ve el catalogo con precios', { tag: ['@smoke', '@critical'] }, async ({ homePage }) => {
    await homePage.open();
    await homePage.expectCatalog();
  });

  test('al elegir una categoria se ven sus productos', async ({ products, productForSale, homePage }) => {
    const { category } = productForSale;
    const names = await namesOf(products, { by_category: category.id });
    await homePage.open();
    // Filtrar antes de la primera carga mezclaria las dos respuestas.
    await homePage.expectCatalog();
    await homePage.filterByCategory(category.name);
    await homePage.expectProducts(names);
  });

  test(
    'una respuesta atrasada no cambia el orden elegido',
    { tag: '@negative' },
    async ({ page, products, homePage }) => {
      const descending = await namesOf(products, { sort: 'price,desc' });
      const [cheapest] = await namesOf(products, { sort: 'price,asc' });
      await homePage.open();
      await homePage.expectCatalog();

      const held = { method: 'QUERY', path: '/products', body: 'price,asc' } as const;
      const { hits, release } = await holdRequests(page, held);
      await homePage.sortBy('Price (Low - High)');
      await expect.poll(hits).toBe(1);
      await homePage.sortBy('Price (High - Low)');
      await homePage.expectProducts(descending);

      const late = page.waitForResponse((r) => r.request().postData()?.includes(held.body) ?? false);
      release();
      await (await late).finished();
      // Sin esto se miraria la lista anterior y el defecto pareceria corregido.
      await homePage.waitUntilPainted();
      await knownDefect(
        'la web muestra la ultima respuesta que llega, no la del orden elegido',
        `+   " ${cheapest} "`, // en la lista recibida: el mas barato del rango
        () => homePage.expectProducts(descending),
      );
    },
  );
});

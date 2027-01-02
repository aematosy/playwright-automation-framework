import { randomUUID } from 'node:crypto';
import type { APIResponse } from '@playwright/test';
import { test, expect } from '@sites/toolshop/fixtures';
import { expectStatus, parseBody } from '@core/api';
import { knownDefect } from '@core/knownDefect';
import type { ProductFilter, ProductsService } from '@sites/toolshop/api/ProductsService';
import { Product, pageOf, productSchema } from '@sites/toolshop/api/models';

const readPage = async (response: APIResponse) => {
  await expectStatus(response, 200);
  return parseBody(response, pageOf(productSchema));
};

/** Productos de todas las paginas de un filtro. */
const readAll = async (products: ProductsService, filter: ProductFilter = {}) => {
  const first = await readPage(await products.list({ ...filter, page: 1 }));
  const data: Product[] = [...first.data];
  for (let page = 2; page <= first.last_page; page++) {
    data.push(...(await readPage(await products.list({ ...filter, page }))).data);
  }
  return { data, total: first.total, lastPage: first.last_page };
};

test.describe('API Products', { tag: ['@api', '@shop', '@regression'] }, () => {
  test('el catalogo devuelve su primera pagina completa', { tag: '@smoke' }, async ({ products }) => {
    const page = await readPage(await products.list());
    expect(page.current_page).toBe(1);
    expect(page.data).toHaveLength(Math.min(page.per_page, page.total));
    expect(page.data).not.toHaveLength(0);
  });

  test('el orden por precio se mantiene entre paginas', async ({ products }) => {
    const pricesOf = async (sort: string) => {
      const first = await readPage(await products.list({ sort, page: 1 }));
      const second = await readPage(await products.list({ sort, page: 2 }));
      expect(second.data, 'Sin segunda pagina no se prueba nada').not.toHaveLength(0);
      return [...first.data, ...second.data].map(({ price }) => price);
    };
    const ascending = await pricesOf('price,asc');
    expect(ascending).toEqual([...ascending].sort((a, b) => a - b));
    const descending = await pricesOf('price,desc');
    expect(descending).toEqual([...descending].sort((a, b) => b - a));
  });

  test('el rango de precio incluye sus dos limites', async ({ products }) => {
    const sort = 'price,asc';
    const { data } = await readPage(await products.list({ sort }));
    // Ni el mas barato ni el ultimo: el rango debe dejar productos fuera por los dos lados.
    const [lowest, highest] = [data[1], data[data.length - 2]];
    const between = `price,${lowest.price},${highest.price}`;
    const found = (await readAll(products, { sort, between })).data;

    const outside = found.filter(({ price }) => price < lowest.price || price > highest.price);
    expect(outside, `Fuera de ${between}`).toEqual([]);
    expect(found.map(({ id }) => id)).toEqual(expect.arrayContaining([lowest.id, highest.id]));
  });

  test('los filtros por categoria y marca solo devuelven sus productos', async ({
    products,
    productForSale,
  }) => {
    const { id, category, brand } = productForSale;
    const inCategory = (await readAll(products, { by_category: category.id })).data;
    expect(inCategory.map((product) => product.id)).toContain(id);
    expect(inCategory.filter((product) => product.category.id !== category.id)).toEqual([]);

    const ofBrand = (await readAll(products, { by_brand: brand.id })).data;
    expect(ofBrand.map((product) => product.id)).toContain(id);
    expect(ofBrand.filter((product) => product.brand.id !== brand.id)).toEqual([]);
  });

  test('la busqueda solo devuelve productos con ese texto', async ({ products }) => {
    const { data } = await readPage(await products.search('pliers'));
    expect(data).not.toHaveLength(0);
    expect(data.filter(({ name }) => !/pliers/i.test(name))).toEqual([]);

    const none = await readPage(await products.search(randomUUID()));
    expect(none.data).toEqual([]);
  });

  test('las paginas no repiten productos y despues de la ultima no hay mas', async ({ products }) => {
    const { data, total, lastPage } = await readAll(products);
    expect(lastPage, 'Con una sola pagina no se prueba nada').toBeGreaterThan(1);
    expect(data).toHaveLength(total);
    expect(new Set(data.map(({ id }) => id)).size).toBe(data.length);

    const next = await readPage(await products.list({ page: lastPage + 1 }));
    expect(next.data).toEqual([]);
  });

  test(
    'los parametros no validos se rechazan sin error del servidor',
    { tag: '@negative' },
    async ({ products }) => {
      const requests = [
        { name: 'ordenar por un campo inexistente', send: () => products.list({ sort: 'foo,asc' }) },
        { name: 'un rango de un campo inexistente', send: () => products.list({ between: 'foo,1,2' }) },
        { name: 'los relacionados de un producto inexistente', send: () => products.related('nope') },
      ];
      for (const { name, send } of requests) {
        const response = await send();
        await knownDefect(`${name} da error 500`, /Received string:\s+"500"/, async () =>
          expect(String(response.status())).toMatch(/^4\d\d$/),
        );
      }
    },
  );
});

import { test as base, expect } from '@core/fixtures';
import { expectStatus, parseBody } from '@core/api';
import { authFile } from '@core/env';
import { SessionState, readSession } from '@core/session';
import { CartsService } from './api/CartsService';
import { FavoritesService } from './api/FavoritesService';
import { InvoicesService } from './api/InvoicesService';
import { PostcodeService } from './api/PostcodeService';
import { ProductFilter, ProductsService } from './api/ProductsService';
import { ReportsService } from './api/ReportsService';
import { UsersService } from './api/UsersService';
import {
  Address,
  addressSchema,
  Customer,
  Product,
  createdCartSchema,
  customerSchema,
  favoriteListSchema,
  pageOf,
  productSchema,
} from './api/models';
import { DOOR } from './data/orders';
import { AccountPage } from './pages/AccountPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { HomePage } from './pages/HomePage';
import { InvoicePage } from './pages/InvoicePage';
import { LoginPage } from './pages/LoginPage';
import { ProductPage } from './pages/ProductPage';
import { NO_SESSION, tokenOf, validSession } from './session';

type ToolshopFixtures = {
  /** Empieza sin sesion: test.use({ visitor: true }). */
  visitor: boolean;
  homePage: HomePage;
  loginPage: LoginPage;
  accountPage: AccountPage;
  productPage: ProductPage;
  checkoutPage: CheckoutPage;
  invoicePage: InvoicePage;
  favoritesPage: FavoritesPage;
  /** API publica, sin sesion. */
  products: ProductsService;
  /** Un producto de venta disponible, con el mismo precio en cualquier ubicacion. */
  productForSale: Product;
  /** Un alquiler. Todos vienen con in_stock falso y aun asi el carrito los acepta. */
  rental: Product;
  /** Un producto de venta agotado. Si no hay ninguno, el test falla y lo dice. */
  outOfStock: Product;
  /** /carts no necesita sesion. */
  carts: CartsService;
  /** Crea un carrito vacio y devuelve su id; se borra al terminar el test, pase o falle. */
  createCart: () => Promise<string>;
  /** Direccion que la API admite en los pedidos. */
  address: Address;
  /** /users sin sesion. */
  anonymousUsers: UsersService;
  /** /invoices sin sesion. */
  anonymousInvoices: InvoicesService;
  /** /favorites sin sesion. */
  anonymousFavorites: FavoritesService;
  /**
   * Token del cliente de prueba, para los servicios con sesion. En el proyecto api, pedirlo puede iniciar sesion:
   * un spec de API que use `customer` o un servicio con sesion necesita test.use({ trace: 'off' }) en el archivo,
   * o con `--trace on` la contrasena quedaria en el trace.
   */
  customerToken: string | undefined;
  /** /users con la sesion del cliente de prueba. En un spec de API, con trace: 'off' (ver customerToken). */
  users: UsersService;
  /** /reports con la sesion del cliente de prueba. En un spec de API, con trace: 'off' (ver customerToken). */
  reports: ReportsService;
  /** /invoices con la sesion del cliente de prueba. En un spec de API, con trace: 'off' (ver customerToken). */
  invoices: InvoicesService;
  /** /favorites con la sesion del cliente de prueba. En un spec de API, con trace: 'off' (ver customerToken). */
  favorites: FavoritesService;
  /**
   * Busca un producto disponible que el cliente no tenga en favoritos, distinto en cada worker. Al terminar,
   * pase o falle el test, quita ese favorito y ningun otro.
   */
  notFavorite: () => Promise<Product>;
  /** Datos actuales del cliente de prueba: cualquiera puede cambiarlos hasta la hora en punto. */
  customer: Customer;
};

type ToolshopWorkerFixtures = {
  /** Sesion del cliente de prueba que usa este worker; si la renueva, no la comparte con otros. */
  workerSession: { state?: SessionState };
};

/** Primer producto del catalogo que cumple la condicion. Se lee cada vez: los id cambian a la hora en punto. */
async function findProduct(
  products: ProductsService,
  kind: string,
  filter: ProductFilter,
  matches: (product: Product) => boolean,
): Promise<Product> {
  for (let page = 1, last = 1; page <= last; page++) {
    const response = await products.list({ ...filter, page });
    await expectStatus(response, 200);
    const { data, last_page } = await parseBody(response, pageOf(productSchema));
    const found = data.find(matches);
    if (found) return found;
    last = last_page;
  }
  throw new Error(`El catalogo no tiene ahora ningun ${kind}: el test no se puede hacer`);
}

export const test = base.extend<ToolshopFixtures, ToolshopWorkerFixtures>({
  workerSession: [async ({}, use) => use({}), { scope: 'worker' }],

  visitor: [false, { option: true }],

  // Reutiliza la sesion de auth.setup.ts y la renueva por API si caducaria durante el test.
  // Playwright prepara storageState antes de empezar el trace, que guardaria la contrasena: un test Web solo
  // inicia sesion por API aqui. Por eso la prepara tambien para los visitantes, que pueden pedir `users`.
  storageState: async ({ storageState, visitor, workerSession, apiRequest }, use, testInfo) => {
    if (!storageState) return use(storageState); // proyectos api y setup
    const known = [workerSession.state, readSession(authFile)];
    workerSession.state = await validSession(known, testInfo.timeout, apiRequest);
    await use(visitor ? NO_SESSION : workerSession.state);
  },

  homePage: ({ page }, use) => use(new HomePage(page)),
  loginPage: ({ page }, use) => use(new LoginPage(page)),
  accountPage: ({ page }, use) => use(new AccountPage(page)),
  productPage: ({ page }, use) => use(new ProductPage(page)),
  favoritesPage: ({ page }, use) => use(new FavoritesPage(page)),
  invoicePage: ({ page }, use) => use(new InvoicePage(page)),
  checkoutPage: ({ page }, use) => use(new CheckoutPage(page)),

  products: ({ apiRequest }, use) => use(new ProductsService(apiRequest)),
  productForSale: async ({ products }, use) =>
    use(
      await findProduct(
        products,
        'producto disponible',
        {},
        (p) => p.in_stock && !p.is_rental && !p.is_location_offer && !p.is_eco_friendly,
      ),
    ),
  rental: async ({ products }, use) =>
    use(await findProduct(products, 'alquiler', { is_rental: true }, (p) => p.is_rental)),
  outOfStock: async ({ products }, use) =>
    use(await findProduct(products, 'producto agotado', {}, (p) => !p.in_stock && !p.is_rental)),

  carts: ({ apiRequest }, use) => use(new CartsService(apiRequest)),
  createCart: async ({ carts }, use) => {
    const ids: string[] = [];
    await use(async () => {
      const response = await carts.create();
      await expectStatus(response, 201);
      const { id } = await parseBody(response, createdCartSchema);
      ids.push(id);
      return id;
    });
    for (const id of ids) await expectStatus(await carts.delete(id), 204);
  },

  address: async ({ apiRequest }, use) => {
    const response = await new PostcodeService(apiRequest).lookup(DOOR);
    await expectStatus(response, 200);
    await use(await parseBody(response, addressSchema));
  },

  anonymousUsers: ({ apiRequest }, use) => use(new UsersService(apiRequest)),
  anonymousInvoices: ({ apiRequest }, use) => use(new InvoicesService(apiRequest)),
  anonymousFavorites: ({ apiRequest }, use) => use(new FavoritesService(apiRequest)),

  customerToken: async ({ storageState, visitor, workerSession, apiRequest }, use, testInfo) => {
    if (!storageState)
      workerSession.state = await validSession([workerSession.state], testInfo.timeout, apiRequest);
    // Otro valor significa que el test cambio storageState y nadie preparo la sesion de este test, aunque
    // workerSession conserve la de uno anterior.
    else if (storageState !== (visitor ? NO_SESSION : workerSession.state))
      throw new Error('No hay sesion preparada: para empezar sin ella usa visitor, no storageState');
    await use(tokenOf(workerSession.state));
  },
  users: ({ apiRequest, customerToken }, use) => use(new UsersService(apiRequest, customerToken)),
  reports: ({ apiRequest, customerToken }, use) => use(new ReportsService(apiRequest, customerToken)),
  invoices: ({ apiRequest, customerToken }, use) => use(new InvoicesService(apiRequest, customerToken)),
  favorites: ({ apiRequest, customerToken }, use) => use(new FavoritesService(apiRequest, customerToken)),
  notFavorite: async ({ products, favorites }, use, testInfo) => {
    const readAll = async () => {
      const response = await favorites.list();
      await expectStatus(response, 200);
      return parseBody(response, favoriteListSchema);
    };
    const chosen: string[] = [];
    await use(async () => {
      const taken = (await readAll()).map(({ product_id }) => product_id);
      // El cliente es el mismo en todos los workers: cada uno elige en su parte del catalogo.
      let index = 0;
      const isMine = () => index++ % testInfo.config.workers === testInfo.parallelIndex;
      const product = await findProduct(
        products,
        'producto disponible que no sea favorito',
        {},
        (p) => isMine() && p.in_stock && !taken.includes(p.id),
      );
      chosen.push(product.id);
      return product;
    });
    if (!chosen.length) return;
    const own = (await readAll()).filter(({ product_id }) => chosen.includes(product_id));
    for (const { id } of own) await expectStatus(await favorites.remove(id), 204);
  },
  customer: async ({ users }, use) => {
    const response = await users.me();
    await expectStatus(response, 200);
    await use(await parseBody(response, customerSchema));
  },
});

export { expect };

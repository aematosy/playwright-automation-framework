import { test, expect } from '@sites/toolshop/fixtures';
import { expectStatus, parseBody } from '@core/api';
import type { FavoritesService } from '@sites/toolshop/api/FavoritesService';
import { favoriteListSchema } from '@sites/toolshop/api/models';

// `favorites` puede iniciar sesion: con `--trace on`, la contrasena quedaria en el trace.
test.use({ trace: 'off' });

/** Favoritos de ese producto. El resto de la lista es de todos y puede cambiar. */
const favoritesOf = async (favorites: FavoritesService, productId: string) => {
  const response = await favorites.list();
  await expectStatus(response, 200);
  const list = await parseBody(response, favoriteListSchema);
  return list.filter(({ product_id }) => product_id === productId);
};

test.describe('API Favorites', { tag: ['@api', '@shop', '@regression'] }, () => {
  test('un favorito se guarda una sola vez y se puede quitar', async ({ favorites, notFavorite }) => {
    const { id: productId } = await notFavorite();
    await expectStatus(await favorites.add(productId), 201);
    const [saved, ...others] = await favoritesOf(favorites, productId);
    expect(saved, 'El favorito no esta en la lista').toBeDefined();
    expect(others).toEqual([]);

    await expectStatus(await favorites.add(productId), 409);
    expect(await favoritesOf(favorites, productId)).toEqual([saved]);

    await expectStatus(await favorites.remove(saved.id), 204);
    expect(await favoritesOf(favorites, productId)).toEqual([]);
  });
});

# Problemas conocidos

[English](../KNOWN_ISSUES.md) · **Español**

Límites de los sitios de ejemplo y del entorno, con lo que se sabe de cada uno. Vuelve al [README](../../README.es.md).

## Entorno

- **Firefox y `Target crashed` (macOS, 6 de diciembre de 2026).** Fallaron 48 de 48 intentos al crear el contexto o la página, también con un solo worker. Con el mismo Firefox y la misma versión de Playwright, el 25 de diciembre pasó en local y en CI. Entre ambas fechas macOS cambió de 27.2.1 a 27.3 y se reinició, así que la causa probable es el sistema, no los tests. No está demostrado cuál de las dos cosas lo resolvió. Si reaparece, reinicia el equipo antes de investigar los tests.
- **Los sitios de ejemplo son públicos.** Una caída o lentitud suya puede hacer fallar los tests.

## orangehrm

- **Es una demo compartida.** Otra persona puede borrar datos a mitad de un test, y por eso el CI solo la ejecuta si se elige a mano (`CI_AUTO=false`). Además, parece reiniciarse a la hora en punto: el 26 de diciembre, a las 15:00, cerró todas las sesiones y pasó de 137 a 97 empleados. Si muchos tests fallan a la vez con "Session Expired", mira la hora y repite.
- **Tiene defectos conocidos**, marcados con `knownDefect()` en [defects.spec.ts](../../tests/orangehrm/defects.spec.ts), [faults.spec.ts](../../tests/orangehrm/faults.spec.ts) y [access.spec.ts](../../tests/orangehrm/auth/access.spec.ts). Si se corrigen, el test avisará. Sus problemas de accesibilidad están en [accessibility.spec.ts](../../tests/orangehrm/accessibility.spec.ts).

## restful-booker

- **Responde 500** al crear una reserva incompleta. El test lo marca con `knownDefect()`.

## the-internet

- **Los textos de `/hovers` no se alcanzan con el teclado:** Tab se salta las figuras, así que sus nombres y enlaces solo aparecen con el ratón. El test lo marca con `knownDefect()` en [hovers.spec.ts](../../tests/the-internet/ui/hovers.spec.ts).
- **La lista de `/dropdown` no tiene nombre accesible.** Está declarado como problema conocido en [accessibility.spec.ts](../../tests/the-internet/accessibility.spec.ts).

## toolshop

- **Borra y recrea su base de datos cada hora en punto**, con identificadores nuevos: un test que cruce esa hora puede fallar. Cualquiera puede cambiar sus datos, también la contraseña del cliente de prueba, y **tres contraseñas incorrectas bloquean la cuenta para todos** hasta el siguiente reinicio. Necesita `TOOLSHOP_USERNAME` y `TOOLSHOP_PASSWORD` en `.env` (en GitHub, dentro del secreto `TOOLSHOP_DOTENV`).
- **Tiene defectos conocidos**, marcados con `knownDefect()`:
  - **Compra** ([faults.spec.ts](../../tests/toolshop/checkout/faults.spec.ts)): un doble clic en Confirm envía dos pedidos, un fallo al confirmar no avisa al cliente y el autorrelleno cambia la calle escrita.
  - **Pedidos por API** ([invoices.spec.ts](../../tests/toolshop/api/invoices.spec.ts)): se puede comprar un carrito vacío, uno ya comprado o un producto agotado, y un pedido rechazado deja una factura.
  - **Carrito**: supera el máximo de 99 unidades si se agrega varias veces ([carts.spec.ts](../../tests/toolshop/api/carts.spec.ts)), y un producto no se puede quitar con el teclado ([cart.spec.ts](../../tests/toolshop/checkout/cart.spec.ts)).
  - **Catálogo**: una respuesta atrasada cambia el orden elegido ([home.spec.ts](../../tests/toolshop/home.spec.ts)), y los parámetros no válidos dan un error 500 ([products.spec.ts](../../tests/toolshop/api/products.spec.ts)).
- **Deja 6 pedidos en cada ejecución completa**, del cliente de prueba y contra reembolso. No se pueden borrar: desaparecen a la hora en punto. Por eso `flow:verify` y `flow:mutate`, que repiten los tests, no conviene usarlos con [purchase.spec.ts](../../tests/toolshop/checkout/purchase.spec.ts) ni [invoices.spec.ts](../../tests/toolshop/api/invoices.spec.ts). Los favoritos del cliente también son compartidos: no lances dos ejecuciones de toolshop a la vez.
- **Se queda sin productos detrás de algunos proxies corporativos** (visto con Zscaler): cortan el método HTTP `QUERY` en HTTP/2. Si te pasa, pon `DISABLE_HTTP2=true` en `.env`: Chromium y Android emulado usarán HTTP/1.1. En Firefox y WebKit el problema sigue.

# Ejecutar en Jenkins

[English](../JENKINS.md) · **Español**

El [Jenkinsfile](../../Jenkinsfile) ejecuta los mismos tests que GitHub Actions dentro de la imagen oficial de Playwright, que ya trae los navegadores. Publica JUnit, el reporte HTML y Allure con su tendencia. Vuelve al [README](../../README.es.md).

## Requisitos

| Qué | Detalle |
|---|---|
| Agente Linux con Docker | El usuario de Jenkins debe poder usar Docker |
| Plugins | Pipeline, Git, Docker Pipeline, JUnit y Allure |
| Herramienta Allure | En **Administrar Jenkins → Tools**, una instalación de *Allure Commandline* |
| Salida a Internet | npm, la imagen de Playwright y los sitios que se prueban |

## Crear el trabajo

1. **Nueva tarea → Pipeline**.
2. En **Pipeline**, elige *Pipeline script from SCM*, *Git*, la URL del repositorio y la rama `main`.
3. Lánzalo una vez. Después aparecen los parámetros, y queda programado cada noche.

| Parámetro | Ejemplo | Vacío significa |
|---|---|---|
| `SITIO` | `saucedemo` | Todos los del CI automático |
| `AMBIENTE` | `staging` | El ambiente base de cada sitio |
| `FILTRO` | `@smoke` | Todos los tests |

## Credenciales

Las demos no necesitan ninguna. Para una aplicación propia, guárdalas en Jenkins y añádelas al `environment` de la etapa **Pruebas**, con los mismos nombres que en GitHub:

```groovy
MIAPP_APP_USERNAME = credentials('miapp-usuario')
MIAPP_APP_PASSWORD = credentials('miapp-clave')
```

Con un ambiente, el nombre lo incluye: `MIAPP_STAGING_APP_PASSWORD`. Cada sitio recibe solo las suyas.

Para otras variables existe `MIAPP_DOTENV`, con líneas `CLAVE=valor`. Jenkins oculta ese secreto entero, pero no cada valor por separado: para una contraseña usa su propia credencial.

## Resultados

- **Tests:** la pestaña de JUnit, con el historial de cada uno.
- **Allure:** causas de los fallos y tendencia. Lo genera el plugin.
- **HTML de Playwright:** en los artefactos de la ejecución. Descárgalo para abrirlo: Jenkins bloquea los scripts de los reportes.

## Diferencias con GitHub Actions

- Los sitios se ejecutan uno tras otro, no en paralelo.
- No compara capturas de pantalla: las de referencia son del Linux de GitHub. Con `VISUAL=true` se activan.
- No abre incidencias ni guarda el historial nocturno; para eso están JUnit y Allure.
- Al actualizar Playwright, cambia también la versión de la imagen en el `Jenkinsfile`. Si no coincide, descarga los navegadores en cada ejecución.

# Running in Jenkins

**English** · [Español](es/JENKINS.md)

The [Jenkinsfile](../Jenkinsfile) runs the same tests as GitHub Actions inside the official Playwright image, which already includes the browsers. It publishes JUnit, the HTML report and Allure with its trend. Back to the [README](../README.md).

## Requirements

| What | Detail |
|---|---|
| Linux agent with Docker | The Jenkins user must be able to use Docker |
| Plugins | Pipeline, Git, Docker Pipeline, JUnit and Allure |
| Allure tool | In **Manage Jenkins → Tools**, an *Allure Commandline* installation |
| Internet access | npm, the Playwright image and the sites under test |

## Create the job

1. **New Item → Pipeline**.
2. Under **Pipeline**, choose *Pipeline script from SCM*, *Git*, the repository URL and the `main` branch.
3. Launch it once. The parameters appear afterwards, and it stays scheduled every night.

| Parameter | Example | Empty means |
|---|---|---|
| `SITIO` (site) | `saucedemo` | All the sites of the automatic CI |
| `AMBIENTE` (environment) | `staging` | The base environment of each site |
| `FILTRO` (filter) | `@smoke` | All the tests |

## Credentials

The demos need none. For your own application, store them in Jenkins and add them to the `environment` of the **Pruebas** (tests) stage, with the same names as in GitHub:

```groovy
MYAPP_APP_USERNAME = credentials('myapp-username')
MYAPP_APP_PASSWORD = credentials('myapp-password')
```

With an environment, the name includes it: `MYAPP_STAGING_APP_PASSWORD`. Each site receives only its own.

For other variables there is `MYAPP_DOTENV`, with `KEY=value` lines. Jenkins hides that secret as a whole, but not each value on its own: for a password, use its own credential.

## Results

- **Tests:** the JUnit tab, with the history of each one.
- **Allure:** failure causes and trend. The plugin generates it.
- **Playwright HTML:** in the artifacts of the run. Download it to open it: Jenkins blocks the scripts of the reports.

## Differences with GitHub Actions

- Sites run one after another, not in parallel.
- Screenshots are not compared: the reference ones are from GitHub's Linux. `VISUAL=true` switches it on.
- It does not open issues or save the nightly history; JUnit and Allure cover that.
- When you update Playwright, change the image version in the `Jenkinsfile` too. If they do not match, it downloads the browsers on every run.

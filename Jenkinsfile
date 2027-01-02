// Ejecuta la misma suite que GitHub Actions y publica los resultados en Jenkins.
// Requisitos y credenciales: docs/JENKINS.md
pipeline {
  agent any

  parameters {
    string(name: 'SITIO', defaultValue: '', description: 'Sitio (vacio = todos los del CI automatico)')
    string(name: 'AMBIENTE', defaultValue: '', description: 'Ambiente (vacio = el base de cada sitio)')
    string(name: 'FILTRO', defaultValue: '', description: 'Filtro por etiqueta o nombre, ej. @smoke')
  }

  // Cada noche. La H reparte la carga entre los trabajos del servidor.
  triggers { cron('H 7 * * *') }

  options {
    timeout(time: 60, unit: 'MINUTES')
    buildDiscarder(logRotator(numToKeepStr: '30', artifactNumToKeepStr: '10'))
    disableConcurrentBuilds()
  }

  stages {
    // Fuera del contenedor: si la imagen falla, no se publican los resultados de la ejecucion anterior.
    stage('Limpiar') {
      steps { sh 'rm -rf reports test-results allure-jenkins allure-report' }
    }
    stage('Pruebas') {
      agent {
        docker {
          // Trae los navegadores y sus dependencias. Conviene que coincida con la version de package.json.
          image 'mcr.microsoft.com/playwright:v1.66.1-noble'
          // Chromium se cierra con la memoria compartida que Docker da por defecto.
          args '--ipc=host'
          reuseNode true
        }
      }
      environment {
        // El usuario de Jenkins no existe en la imagen: sin un HOME propio fallan npm y Firefox.
        HOME = "${WORKSPACE_TMP}/home"
        // Allure necesita Java, que la imagen no trae: de eso se encarga el plugin.
      }
      stages {
        stage('Preparar') {
          steps {
            sh 'mkdir -p "$HOME"'
            sh 'npm ci'
            // No descarga nada si la imagen ya trae la version correcta.
            sh 'npx playwright install chromium firefox webkit'
          }
        }
        stage('Calidad') {
          steps { sh 'npm run typecheck && npm run lint && npm run flow:check' }
        }
        stage('Tests') {
          // Entre comillas simples: los parametros llegan como variables y no se ejecutan como codigo.
          steps { sh 'npm run test:ci -- "$SITIO" "$AMBIENTE" "$FILTRO"' }
          post {
            always { sh 'mv reports/*_unido/allure-results allure-jenkins || echo "Sin resultados de Allure"' }
          }
        }
      }
    }
  }

  post {
    always {
      junit testResults: 'reports/*_unido/junit.xml', allowEmptyResults: true
      archiveArtifacts artifacts: 'reports/*_unido/html/**, reports/*_unido/summary.md', allowEmptyArchive: true
      // Un problema del reporte no debe parecer un fallo de los tests.
      catchError(buildResult: 'UNSTABLE', stageResult: 'UNSTABLE') {
        allure includeProperties: false, results: [[path: 'allure-jenkins']]
      }
    }
  }
}

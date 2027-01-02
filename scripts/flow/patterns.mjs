// Patrones que hacen fragil un test o esconden un fallo. Los usan flow:verify y flow:pr.
export const FORBIDDEN = [
  [/waitForTimeout\(/, 'espera fija'],
  [/networkidle/, 'networkidle no indica que la pagina este lista'],
  [/\b(test|describe)\.only\(/, 'test.only'],
  [/\b(test|describe)\.(skip|fixme)\(/, 'test omitido'],
  [/\btest\.fail\(/, 'test.fail() oculta fallos de limpieza: usa knownDefect'],
  [/\btest\.(slow|setTimeout)\(|[{,]\s*timeout:/, 'tiempo ampliado'],
  [/\bretries\s*:/, 'reintentos'],
  [/force:\s*true/, 'force: true salta las comprobaciones de Playwright'],
  [/\.(nth|first|last)\(/, 'localizador por posicion'],
  [/(xpath=|locator\(\s*['"`]\/\/)/, 'XPath'],
];

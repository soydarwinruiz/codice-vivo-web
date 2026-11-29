# Códice vivo para Windows

Códice vivo es una Biblia de estudio de escritorio. Guarda la biblioteca y los datos personales en el equipo y funciona sin conexión después de importar la biblioteca.

## Instalar en Windows x64

1. Descarga `CodiceVivo-Setup-*.exe` (instalador) o `CodiceVivo-Portable-*.exe` desde **Releases**. También puedes encontrarlos en el artefacto **CodiceVivo-Windows** de una ejecución exitosa del flujo **Windows** en GitHub Actions.
2. Ejecuta el archivo descargado. Los ejecutables generados sin un certificado de firma pueden mostrar una advertencia de SmartScreen.
3. En el primer inicio, pulsa **Elegir archivo de la biblioteca** e importa `codice-vivo-biblioteca.db.gz` o el archivo `.db` descomprimido. El repositorio contiene el código. La biblioteca se obtiene por separado del repositorio privado `biblia-estudio`, en la carpeta `biblioteca`.

## Funciones

- Lector con hasta cuatro versiones en paralelo, lista de libros y capítulos, y panel de estudio sincronizado.
- Búsqueda de pasajes, notas, estudios y entradas de diario, con historial y opción de frase exacta.
- Notas, resaltados, temas, etiquetas, marcadores, diccionario y referencias cruzadas.
- Editor de estudios, diario, planes de lectura, progreso y repaso espaciado SM-2.
- Lectura en voz alta, temas claro, oscuro y sepia, y tamaño de letra ajustable.

Usa `Ctrl+G` para ir a una referencia, `Ctrl+F` para buscar, `←` y `→` para cambiar de capítulo y `F1` para consultar los atajos. El menú contextual de un versículo da acceso a las anotaciones y al resto de acciones.

**Archivo › Abrir carpeta de datos** abre la ubicación de `biblioteca.db` y `usuario.db`. **Archivo › Exportar respaldo** guarda los datos personales en un JSON compatible con Android. Conserva la biblioteca por separado. Al reemplazarla, la aplicación conserva la copia actual hasta que se importe correctamente el archivo nuevo.

## Desarrollo

Requiere Node.js 22.12 o posterior y npm. La interfaz usa Preact y Vite, y Electron ejecuta SQLite nativo en el proceso principal.

```bash
npm ci
npm run desktop:dev      # Abre Electron con recarga en caliente
npm run desktop:build-ui # Compila la interfaz en dist-desktop/
npm run desktop         # Compila y abre la aplicación
npm run dist:win        # En Windows, genera el instalador y el ejecutable portable en release/
```

El flujo **Windows** de GitHub Actions compila los ejecutables x64 y prueba la aplicación instalada con una biblioteca sintética. Al subir una etiqueta como `v1.0.2`, el flujo también crea una Release con los dos ejecutables. Para firmar las versiones etiquetadas, configura un certificado de firma de código compatible con electron-builder en el secreto `CSC_LINK` y su contraseña en `CSC_KEY_PASSWORD`.

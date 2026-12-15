# Mejoras de investigación para Códice Vivo (PC)

Esta rama añade tres herramientas locales al panel de estudio:
- **Guía**: texto, comentario MacArthur, referencias cruzadas deduplicadas e introducción, vinculados a la selección; permite crear un estudio.
- **Concordancia**: palabra o frase exacta, distribución por libros y hasta 80 resultados por filtro en la versión activa. Cuenta filas coincidentes, no frecuencia léxica.
- **Comparar**: selección de traducción base y resaltado de palabras no alineadas. No es una evaluación de fidelidad de traducción.

No cambia el esquema de la biblioteca ni el respaldo Android. No incorpora contenido de terceros. Los recursos se leen de la biblioteca local ya importada. Si faltan tablas opcionales, se muestra un aviso.

Referentes: [Logos Guides](https://support.logos.com/hc/en-us/articles/360017893592-Using-Guides), [e-Sword](https://www.e-sword.net/), [Bible Analyzer](https://www.bibleanalyzer.com/features.html), [STEP Bible](https://www.stepbible.org/), [CrossWire](https://crosswire.org/sword/index.jsp).

Próximos pasos: espacios de trabajo guardados, listas de pasajes, búsqueda booleana, mapas y cronología con datos licenciados, módulos Strong/morfología/interlineal con alineaciones verificadas, conexión opcional a IA local con citas de fuentes y actualización integrada de Windows. No confundir estas propuestas con funciones ya implementadas.

Pruebas: `node scripts/study-tools-check.mjs`; el smoke test de Windows usa una biblioteca sintética y comprueba la guía y concordancia.

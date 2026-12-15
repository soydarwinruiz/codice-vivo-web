import assert from 'node:assert/strict';
import './study-tools-check.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as delay } from 'node:timers/promises';
import { gzipSync } from 'node:zlib';

const [exe, ...args] = process.argv.slice(2);
assert.ok(exe, 'Indica la ruta del ejecutable de Códice vivo');
const temp = mkdtempSync(join(tmpdir(), 'codice-vivo-smoke-'));

function makeLibrary(path, verse) {
  const db = new DatabaseSync(path);
  try {
    db.exec(`
      CREATE TABLE versions (id, name, copyright, ord);
      INSERT INTO versions VALUES ('RVR1960', 'Versión de prueba', '', 1);
    `);
    if (!verse) return;
    db.exec(`
      CREATE TABLE books (id, usfm, name, abbr, testament, chapters);
      WITH RECURSIVE ids(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM ids WHERE i < 66)
      INSERT INTO books SELECT i, 'T' || i, 'Libro de prueba ' || i, 'L' || i, 'NT', 1 FROM ids;
      CREATE TABLE book_abbr (abbr, book);
      CREATE TABLE verses (id INTEGER PRIMARY KEY, version, book, chapter, verse, verse_end, para, text);
      CREATE TABLE headings (version, book, chapter, before_verse, kind, text);
      CREATE TABLE study_notes (id, book, chapter, verse, chapter_end, verse_end, text);
      CREATE TABLE study_intros (book, section, content, ord);
      CREATE TABLE crossrefs (book, chapter, verse, refs);
      CREATE VIRTUAL TABLE verses_fts USING fts5(text);
    `);
    db.prepare("INSERT INTO verses(version,book,chapter,verse,verse_end,para,text) VALUES ('RVR1960', 43, 1, 1, 1, 0, ?)").run(verse);
    db.prepare("INSERT INTO verses_fts(rowid,text) VALUES (1,?)").run(verse);
  } finally {
    db.close();
  }
}

async function waitFor(check, message) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const value = await check();
    if (value) return value;
    await delay(200);
  }
  assert.fail(message);
}

let app;
let socket;
try {
  const first = join(temp, 'first.db');
  const invalid = join(temp, 'invalid.db');
  const next = join(temp, 'next.db');
  const compressed = next + '.gz';
  makeLibrary(first, 'Pasaje sintético inicial');
  makeLibrary(invalid);
  makeLibrary(next, 'Pasaje sintético actualizado');
  writeFileSync(compressed, gzipSync(readFileSync(next)));

  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise(resolveClose => server.close(resolveClose));

  app = spawn(resolve(exe), [`--remote-debugging-port=${port}`, ...args], {
    env: { ...process.env, APPDATA: temp, XDG_CONFIG_HOME: temp, XDG_CACHE_HOME: temp },
    stdio: 'inherit',
  });
  let launchError;
  app.on('error', error => { launchError = error; });
  const page = await waitFor(async () => {
    if (launchError) throw launchError;
    assert.equal(app.exitCode, null, 'La aplicación se cerró antes de estar lista');
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(1000) });
      const pages = await response.json();
      return pages.find(item => item.url.startsWith('app://codice/'));
    } catch {
      return null;
    }
  }, 'No se abrió la ventana de Códice vivo');
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await once(socket, 'open', { signal: AbortSignal.timeout(5000) });

  let sequence = 0;
  async function cdp(method, params = {}) {
    const id = ++sequence;
    const result = await new Promise((resolveResult, reject) => {
      const timeout = setTimeout(() => {
        socket.removeEventListener('message', onMessage);
        reject(new Error('Electron no respondió a '+method));
      }, 15000);
      function onMessage(event) {
        const reply = JSON.parse(event.data);
        if (reply.id !== id) return;
        clearTimeout(timeout);
        socket.removeEventListener('message', onMessage);
        resolveResult(reply);
      }
      socket.addEventListener('message', onMessage);
      socket.send(JSON.stringify({ id, method, params }));
    });
    if (result.error || result.result?.exceptionDetails) throw new Error(JSON.stringify(result));
    return result.result;
  }
  async function evaluate(expression) {
    const result = await cdp('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true});
    return result.result.value;
  }

  const dbCall = (op, params) => evaluate(`window.codiceDesktop.db(999, ${JSON.stringify(op)}, ${JSON.stringify(params)})`);
  const waitForText = async text => {
    try {
      return await waitFor(
        () => evaluate(`document.body?.innerText.includes(${JSON.stringify(text)})`),
        `No apareció el texto «${text}»`,
      );
    } catch (error) {
      console.error('Texto visible al fallar:', await evaluate('document.body?.innerText').catch(() => '(no disponible)'));
      throw error;
    }
  };
  const reload = () => evaluate('setTimeout(() => location.reload(), 0); true');
  const importLibrary = path => dbCall('importLibrary', { path });
  const currentVerse = async () => (await dbCall('query', { db: 'bible', sql: 'SELECT text FROM verses' }))[0].text;

  await waitForText('Elegir archivo de la biblioteca');
  assert.equal((await importLibrary(first)).hasLibrary, true);
  await reload();
  await waitForText('Pasaje sintético inicial');
  await evaluate("Array.from(document.querySelectorAll('.dk-tabs button')).find(b=>b.textContent==='Guía').click(); true");
  await waitForText('Crear estudio de este pasaje');
  await waitForText('Contexto del libro');
  await evaluate("Array.from(document.querySelectorAll('.dk-tabs button')).find(b=>b.textContent==='Concordancia').click(); true");
  await waitForText('Palabra o frase exacta');
  const hits = await dbCall('query', { db: 'bible', sql: 'SELECT v.book, COUNT(*) n FROM verses_fts f JOIN verses v ON v.id=f.rowid WHERE verses_fts MATCH ? AND v.version=? GROUP BY v.book', params: ['"sintético"', 'RVR1960'] });
  assert.deepEqual(hits, [{book:43,n:1}], 'La biblioteca sintética debe ofrecer una coincidencia FTS5');
  // Usar la entrada real de Chromium; el formulario lee el campo al enviarse.
  async function searchConcordance(term) {
    await evaluate("(() => { const field=document.querySelector('.dk-research input[name=term]'); field.focus(); field.select(); return true; })()");
    await cdp('Input.insertText', {text:term});
    assert.equal(await evaluate("document.querySelector('.dk-research input[name=term]').value"),term,'El campo debe conservar lo escrito');
    await evaluate("document.querySelector('.dk-research button[type=submit]').click(); true");
  }
  await searchConcordance('sintético');
  await waitForText('1 versículo coincidente · sintético');
  await waitForText('Resultados · 1 de 1');
  await searchConcordance('inexistente');
  await waitForText('0 versículos coincidentes · inexistente');
  await waitForText('Sin coincidencias.');
  await searchConcordance('sintético');
  await waitForText('1 versículo coincidente · sintético');
  await waitForText('Resultados · 1 de 1');
  console.log('Concordancia: entrada de teclado, coincidencia, ausencia y nueva búsqueda verificadas.');
  await evaluate("Array.from(document.querySelectorAll('.dk-tabs button')).find(b=>b.textContent==='Comentario').click(); true");

  await evaluate("location.hash = '/setup'; true");
  await waitForText('Reemplazar biblioteca');
  await evaluate("Array.from(document.querySelectorAll('button')).find(button => button.textContent === 'Cancelar').click(); true");
  await waitForText('Pasaje sintético inicial');

  await assert.rejects(importLibrary(invalid), /no parece ser la biblioteca/i);
  assert.equal(await currentVerse(), 'Pasaje sintético inicial');
  assert.equal((await importLibrary(compressed)).hasLibrary, true);
  await reload();
  await waitForText('Pasaje sintético actualizado');
  console.log('Arranque, cancelación, rechazo de biblioteca incompleta y reemplazo con gzip verificados.');
} finally {
  socket?.close();
  if (app?.pid && app.exitCode === null && app.signalCode === null) {
    const exited = once(app, 'exit', { signal: AbortSignal.timeout(5000) });
    app.kill();
    await exited;
  }
  rmSync(temp, { recursive: true, force: true, maxRetries: 5 });
}

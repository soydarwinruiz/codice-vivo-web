// Puente hacia SQLite nativo en el proceso principal de Electron.
export const desktop = window.codiceDesktop;
let seq = 0;

// Electron antepone «Error invoking remote method…» a los errores.
const clean = (e) => new Error(String(e?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''));

export async function call(op, args, onProgress) {
  if (!desktop) throw new Error('Abre Códice vivo desde Electron.');
  try {
    return await desktop.db(++seq, op, args, onProgress);
  } catch (e) {
    throw clean(e);
  }
}

export const q = (sql, ...params) => call('query', { db: 'bible', sql, params });
export const uq = (sql, ...params) => call('query', { db: 'user', sql, params });
export const uexec = (sql, ...params) => call('exec', { db: 'user', sql, params });
export const uinsert = (sql, ...params) => call('insert', { db: 'user', sql, params });
export const umany = (statements) => call('execMany', { db: 'user', statements });

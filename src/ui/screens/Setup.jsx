import appIcon from '../../../electron/icon.png';
import { useState } from 'preact/hooks';
import { call, desktop } from '../../db/client.js';
import { Progress } from '../components.jsx';

/** Primera vez: importar la biblioteca (archivo privado) al almacenamiento local del dispositivo. */
export function Setup({ replacing, onCancel, onDone }) {
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  async function pickLibrary() {
    setError(null);
    try {
      setProgress(-1);
      const path = await desktop.pickLibrary();
      if (!path) { setProgress(null); return; }
      setProgress(0);
      await call('importLibrary', { path }, setProgress);
      setProgress(1);
      onDone();
    } catch (err) {
      setError(String(err.message || err));
      setProgress(null);
    }
  }

  return (
    <div class="setup">
      <img src={appIcon} width="72" height="72" style="border-radius:18px" alt="" />
      <h1 class="serif" style="margin-bottom:4px">Códice vivo</h1>
      <p class="muted" style="margin-top:0">Biblia de estudio 100% local para Windows</p>
      <div class="card">
        <h3>{replacing ? 'Reemplazar biblioteca' : 'Preparar la biblioteca (solo la primera vez)'}</h3>
        {replacing ? <p class="small">La biblioteca actual se conserva hasta que el archivo nuevo se importe correctamente.</p> : <ol class="small">
          <li>Descarga el archivo <b>codice-vivo-biblioteca.db.gz</b> desde tu repositorio privado <i>biblia-estudio</i> (carpeta <b>biblioteca</b>).</li>
          <li>Pulsa el botón y elige ese archivo (también sirve el <b>.db</b> ya descomprimido).</li>
          <li>Espera a que termine. Después la app funciona sin Internet.</li>
        </ol>}
        {progress === null ? <div class="row"><button class="btn" onClick={pickLibrary}>Elegir archivo de la biblioteca…</button>{replacing && <button class="btn outline" onClick={onCancel}>Cancelar</button>}</div>
          : progress < 0 ? <p class="small">Esperando el archivo…</p>
          : <div><p class="small">Preparando la biblioteca… {Math.round(progress * 100)} %</p><Progress value={progress} /></div>}
        {error && <p style="color:var(--danger)" class="small">{error}</p>}
      </div>
      <p class="small muted">La biblioteca y tus datos personales se guardan solo en este equipo. Puedes traer tus resaltados y notas de otro equipo con el respaldo JSON (Archivo › Importar respaldo).</p>
    </div>
  );
}

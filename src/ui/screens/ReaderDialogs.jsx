import { useMemo, useState } from 'preact/hooks';
import * as C from '../../data/content.js';
import * as U from '../../data/user.js';
import { useAsync, useUser, nav, Dialog, argb, HIGHLIGHTS, TOPIC_COLORS } from '../components.jsx';

export const splitWords = (t) => t.split(/\s+/).filter(Boolean);

/** Selector libro → capítulo → versículo. */
export function Picker({ current = 1, pickVerse = false, onClose, onPick }) {
  const [t, setT] = useState(current >= 40 ? 'NT' : 'AT');
  const [bk, setBk] = useState(null); const [ch, setCh] = useState(0);
  const vc = useAsync(() => (bk && ch ? C.verseCount(bk.id, ch) : 0), [bk, ch]);
  const title = !bk ? 'Elegir libro' : ch ? `${bk.name} ${ch} · versículo` : bk.name;
  return (
    <Dialog title={title} onClose={onClose} actions={<button class="btn text" onClick={() => { if (ch && bk.chapters > 1) setCh(0); else if (bk) { setBk(null); setCh(0); } else onClose(); }}>{ch && bk?.chapters > 1 ? 'Capítulos' : bk ? 'Libros' : 'Cerrar'}</button>}>
      {!bk ? <>
        <div class="row"><button class={`chip ${t === 'AT' ? 'on' : ''}`} onClick={() => setT('AT')}>Antiguo T.</button><button class={`chip ${t === 'NT' ? 'on' : ''}`} onClick={() => setT('NT')}>Nuevo T.</button></div>
        <div class="grid g3" style="margin-top:8px">{C.books.filter((x) => x.testament === t).map((x) => <button class={`cell ${x.id === current ? 'on' : ''}`} onClick={() => { setBk(x); if (x.chapters === 1) { if (pickVerse) setCh(1); else onPick(x.id, 1, 0); } }}>{x.name}</button>)}</div>
      </> : !ch ? (
        <div class="grid g6">{Array.from({ length: bk.chapters }, (_, i) => i + 1).map((n) => <button class="cell" onClick={() => (pickVerse ? setCh(n) : onPick(bk.id, n, 0))}>{n}</button>)}</div>
      ) : <>
        <button class="btn text" onClick={() => onPick(bk.id, ch, 0)}>Ir al capítulo completo</button>
        <div class="grid g6">{Array.from({ length: vc || 0 }, (_, i) => i + 1).map((n) => <button class="cell" onClick={() => onPick(bk.id, ch, n)}>{n}</button>)}</div>
      </>}
    </Dialog>
  );
}

export function NoteDialog({ b, c, v, existing, onClose }) {
  const [text, setText] = useState(existing?.text || '');
  return (
    <Dialog title={`Nota · ${C.book(b).name} ${c}:${v}`} onClose={onClose} actions={<>
      {existing && <button class="btn text" onClick={async () => { await U.saveNote(existing, b, c, v, ''); onClose(); }}>Eliminar</button>}
      <button class="btn text" onClick={onClose}>Cancelar</button>
      <button class="btn text" onClick={async () => { await U.saveNote(existing, b, c, v, text); onClose(); }}>Guardar</button>
    </>}>
      <textarea class="input" style="min-height:160px" value={text} onInput={(e) => setText(e.target.value)} placeholder="Escribe tu reflexión, aplicación u observación…" />
    </Dialog>
  );
}

export function TopicDialog({ b, c, verses, onClose }) {
  const topics = useUser(() => U.topicsAll());
  const current = useAsync(() => U.topicsOfVerse(b, c, verses[0]), []);
  const [chosen, setChosen] = useState(null);
  const [name, setName] = useState('');
  const ch = chosen ?? current ?? new Set();
  const flip = (id) => { const n = new Set(ch); n.has(id) ? n.delete(id) : n.add(id); setChosen(n); };
  return (
    <Dialog title="Agregar a temas" onClose={onClose} actions={<>
      <button class="btn text" onClick={onClose}>Cancelar</button>
      <button class="btn text" onClick={async () => {
        for (const id of ch) if (!current?.has(id)) await U.addTopicVerse(id, b, c, verses[0], verses[verses.length - 1]);
        for (const id of current || []) if (!ch.has(id)) await U.removeTopicVerse(id, b, c, verses[0]);
        onClose();
      }}>Guardar</button></>}>
      <div class="row"><input class="input" value={name} onInput={(e) => setName(e.target.value)} placeholder="Nuevo tema (p. ej. Fe)" />
        <button class="btn tonal" onClick={async () => { if (!name.trim()) return; const id = await U.createTopic(name, '', TOPIC_COLORS[(topics?.length || 0) % TOPIC_COLORS.length]); const n = new Set(ch); n.add(id); setChosen(n); setName(''); }}>＋</button></div>
      <div class="list" style="margin-top:8px">{(topics || []).map((t) => (
        <div class="item" onClick={() => flip(t.id)}><input type="checkbox" checked={ch.has(t.id)} /><span class="dot" style={{ width: '12px', height: '12px', background: argb(t.color) }} /><div class="grow">{t.name}</div><span class="muted">{t.count}</span></div>
      ))}</div>
      {topics?.length === 0 && <p class="small muted">Crea tu primer tema para agrupar versículos.</p>}
    </Dialog>
  );
}

export function TagDialog({ b, c, verses, onClose }) {
  const tags = useUser(() => U.tagsAll());
  const current = useAsync(() => U.tagsOfVerse(b, c, verses[0]), []);
  const [chosen, setChosen] = useState(null); const [name, setName] = useState('');
  const ch = chosen ?? current ?? new Set();
  return (
    <Dialog title="Etiquetas" onClose={onClose} actions={<>
      <button class="btn text" onClick={onClose}>Cancelar</button>
      <button class="btn text" onClick={async () => {
        for (const id of ch) if (!current?.has(id)) for (const v of verses) await U.addTagVerse(id, b, c, v);
        for (const id of current || []) if (!ch.has(id)) for (const v of verses) await U.removeTagVerse(id, b, c, v);
        onClose();
      }}>Guardar</button></>}>
      <div class="row"><input class="input" value={name} onInput={(e) => setName(e.target.value)} placeholder="Nueva etiqueta (p. ej. promesa)" />
        <button class="btn tonal" onClick={async () => { if (!name.trim()) return; const id = await U.createTag(name); const n = new Set(ch); n.add(id); setChosen(n); setName(''); }}>＋</button></div>
      <div style="margin-top:8px">{(tags || []).map((t) => <button class={`chip ${ch.has(t.id) ? 'on' : ''}`} onClick={() => { const n = new Set(ch); n.has(t.id) ? n.delete(t.id) : n.add(t.id); setChosen(n); }}>#{t.name}</button>)}</div>
      {tags?.length === 0 && <p class="small muted">Sugerencias: promesa, mandato, oración, consuelo, profecía, Cristo, familia.</p>}
    </Dialog>
  );
}

export function WordsDialog({ version, v, existing, onClose }) {
  const words = useMemo(() => splitWords(v.text), [v]);
  const [colors, setColors] = useState(() => { const m = {}; existing.forEach((e) => { for (let i = e.wordStart; i <= e.wordEnd; i++) m[i] = e.color; }); return m; });
  const [picked, setPicked] = useState([]);
  const contiguous = picked.length && Math.max(...picked) - Math.min(...picked) === picked.length - 1;
  const term = contiguous ? [...picked].sort((a, b) => a - b).map((i) => words[i]).join(' ').replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '') : '';
  async function save() {
    const ranges = [];
    Object.keys(colors).map(Number).sort((a, b) => a - b).forEach((i) => {
      const l = ranges[ranges.length - 1];
      if (l && l[1] === i - 1 && l[2] === colors[i]) l[1] = i; else ranges.push([i, i, colors[i]]);
    });
    await U.setWordHighlights(version, v.book, v.chapter, v.verse, ranges); onClose();
  }
  return (
    <Dialog title={`Resaltar palabras · ${C.book(v.book).name} ${v.chapter}:${v.verse}`} onClose={onClose} actions={<><button class="btn text" onClick={onClose}>Cancelar</button><button class="btn text" onClick={save}>Guardar</button></>}>
      <p class="small muted" style="margin-top:0">Toca las palabras que quieres marcar y elige un color.</p>
      <div>{words.map((w, i) => (
        <button class={`chip serif ${picked.includes(i) ? 'on' : ''}`} style={colors[i] != null && !picked.includes(i) ? { background: argb(colors[i]), color: '#000', borderColor: 'transparent' } : {}}
          onClick={() => setPicked(picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i])}>{w}</button>
      ))}</div>
      <div class="row" style="margin-top:10px">
        {HIGHLIGHTS.map((col) => <button class="dot" disabled={!picked.length} style={{ background: argb(col), opacity: picked.length ? 1 : 0.4 }} onClick={() => { const n = { ...colors }; picked.forEach((i) => { n[i] = col; }); setColors(n); setPicked([]); }} />)}
        <button class="icon-btn" disabled={!picked.length} onClick={() => { const n = { ...colors }; picked.forEach((i) => delete n[i]); setColors(n); setPicked([]); }}>⌫</button>
      </div>
      {term && <button class="btn text" onClick={() => { onClose(); nav('/dictionary', { q: term }); }}>📗 Buscar «{term}» en el diccionario</button>}
    </Dialog>
  );
}

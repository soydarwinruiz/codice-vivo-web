import { useEffect, useState } from 'preact/hooks';
import * as C from '../../data/content.js';
import { parseRefs } from '../../domain/refparser.js';
import { wordDiff } from '../../domain/study-tools.js';
import { useAsync, nav, preview, Loading, Linked, toast } from '../components.jsx';

const refKey = r => [r.book,r.chapter,r.verse,r.chapterEnd,r.verseEnd].join(':');
const open = r => nav('/reader', { b:r.book, c:r.chapter, v:r.verse || undefined, ve:r.chapterEnd === r.chapter ? r.verseEnd || undefined : undefined, t:Date.now() });
const ErrorMessage = () => <p class="muted small" role="alert">No se pudo consultar este recurso. Comprueba que la biblioteca incluya los datos correspondientes.</p>;

export function PassageGuide({ b, c, v, ve, version }) {
  const r={book:b,chapter:c,verse:v||0,chapterEnd:c,verseEnd:ve||v||0};
  const data=useAsync(async()=>{
    const [notes, intro, raw, verses] = await Promise.all([
      C.notesForChapter(b,c), C.intro(b),
      C.crossRefsRange(b,c,v||1,ve||v||999),
      C.passage(version,r),
    ]);
    const related=new Map();
    for (const x of parseRefs(raw.join('; '),b,c)) {
      const rr=x.ref;
      if(C.book(rr.book) && rr.chapter>=1 && rr.chapter<=C.book(rr.book).chapters && rr.chapterEnd>=rr.chapter && rr.chapterEnd<=C.book(rr.book).chapters) related.set(refKey(rr),rr);
    }
    const relevant = notes.filter(n=>!v || Array.from({length:Math.max(1,(ve||v)-v+1)},(_,i)=>v+i).some(i=>C.refContains(n,c,i)));
    return {notes:relevant,intro,refs:[...related.values()],verses};
  },[b,c,v,ve,version]);
  const [expanded,setExpanded]=useState(false);
  useEffect(()=>setExpanded(false),[b,c,v,ve,version]);
  return <div class="dk-research">
    <div class="dk-ph"><b>Guía del pasaje</b> · {C.label(r)}</div>
    <p class="muted small">Recursos de tu biblioteca local para estudiar el pasaje seleccionado.</p>
    <button class="btn" onClick={()=>nav('/study-edit',{id:0,b,c,v:v||0,ce:c,ve:ve||v||0})}>Crear estudio de este pasaje</button>
    {data===undefined ? <Loading/> : data===null ? <ErrorMessage/> : <>
      <section><h4>Texto · {version}</h4>
        <div class="serif">{data.verses.slice(0,8).map(x=><div key={x.verse}><b class="small">{C.verseLabel(x)} </b>{x.text}</div>)}</div>
        {!data.verses.length && <p class="muted small">No hay texto para esta selección.</p>}
        {data.verses.length>8 && <p class="muted small">Vista previa de 8 de {data.verses.length} filas. Consulta el texto completo en el lector.</p>}
      </section>
      <section><h4>Comentario MacArthur · {data.notes.length}</h4>
        {data.notes.slice(0,4).map(n=><div class="dk-note" key={n.id}><button class="btn text small" onClick={()=>preview(n)}>{C.label(n)}</button><div class="serif"><Linked text={n.text.length>420?n.text.slice(0,420)+'…':n.text} book={b} chapter={c}/></div></div>)}
        {!data.notes.length && <p class="muted small">Sin comentarios asociados.</p>}
        {!!data.notes.length && <button class="btn text small" onClick={()=>nav('/commentary',{b,c})}>Ver comentario del capítulo</button>}
      </section>
      <section><h4>Referencias cruzadas · {data.refs.length}</h4>
        {data.refs.slice(0,expanded?data.refs.length:12).map(rr=><div class="row dk-related" key={refKey(rr)}><button class="btn text small spacer" onClick={()=>preview(rr)}>{C.label(rr)}</button><button class="tb sm" title="Abrir referencia en el lector" onClick={()=>open(rr)}>Abrir</button></div>)}
        {!data.refs.length && <p class="muted small">Sin referencias asociadas.</p>}
        {data.refs.length>12 && <button class="btn text small" onClick={()=>setExpanded(!expanded)}>{expanded?'Mostrar menos':'Ver todas las referencias'}</button>}
      </section>
      <section><h4>Contexto del libro</h4>
        {data.intro.length ? <><p class="small">{data.intro.map(x=>x.section).join(' · ')}</p><button class="btn text small" onClick={()=>nav('/intro',{b})}>Abrir introducción</button></> : <p class="muted small">Sin introducción disponible.</p>}
      </section>
    </>}
  </div>;
}

export function ConcordanceTab({ q, setQ, version }) {
  const [draft,setDraft]=useState(q||'');
  const [term,setTerm]=useState(q||'');
  const [book,setBook]=useState(null);
  useEffect(()=>{setDraft(q||'');setTerm(q||'');setBook(null);},[q]);
  const data=useAsync(()=>term.trim()?C.concordance(term,version,book):null,[term,version,book]);
  return <div class="dk-research">
    <div class="dk-ph"><b>Concordancia</b> · {version}</div>
    <form onSubmit={e=>{e.preventDefault();const value=e.currentTarget.elements.namedItem('term').value.trim();if(!value)return;setDraft(value);setTerm(value);setBook(null);setQ(value);}}>
      <label class="small">Palabra o frase exacta<input class="dk-in block" type="search" name="term" value={draft} onInput={e=>setDraft(e.target.value)} placeholder="Ej.: gracia, vida eterna"/></label>
      <button class="btn" type="submit" disabled={!draft.trim()}>Analizar</button>
    </form>
    <p class="muted small">Cuenta versículos coincidentes en la versión activa, no repeticiones individuales de la palabra. No es un análisis de lemas griegos o hebreos.</p>
    {!term.trim()?null:data===undefined?<Loading/>:data===null?<ErrorMessage/>:<>
      <section><h4>{data.total} {data.total===1?'versículo coincidente':'versículos coincidentes'} · {term}</h4>
        <label class="small">Filtrar por libro<select class="dk-sel block" value={book??''} onChange={e=>setBook(e.target.value?+e.target.value:null)}>
          <option value="">Todos los libros</option>{data.groups.map(g=><option key={g.book} value={g.book}>{C.book(g.book)?.name||g.book} ({g.n})</option>)}
        </select></label>
        {data.groups.map(g=><button type="button" class={'dk-dist '+(book===g.book?'on':'')} key={g.book} onClick={()=>setBook(book===g.book?null:g.book)} title={String(g.n)+' versículos'}>
          <span>{C.book(g.book)?.name||g.book}</span><span class="dk-dist-track"><span style={{width:(100*g.n/Math.max(1,...data.groups.map(x=>x.n)))+'%'}}/></span><b>{g.n}</b>
        </button>)}
      </section>
      <section><h4>Resultados · {data.hits.length} de {data.shownTotal}</h4>
        {data.shownTotal>data.hits.length && <p class="small muted">Se muestran los primeros 80; selecciona un libro para acotar.</p>}
        <button class="btn text small" onClick={()=>nav('/search',{q:term,t:Date.now()})}>Abrir buscador general</button>
        {data.hits.map(h=><div class="dk-note" key={refKey(h)}><button class="btn text small" onClick={()=>open(h)}>{C.label(h)}</button><div class="serif">{h.text}</div></div>)}
        {!data.hits.length && <p class="muted small">Sin coincidencias.</p>}
      </section>
    </>}
  </div>;
}

export function VersionComparison({ b, c, v, version }) {
  const rows=useAsync(()=>v?C.compare(b,c,v):[],[b,c,v]);
  const [base,setBase]=useState(version);
  const [diff,setDiff]=useState(true);
  useEffect(()=>setBase(version),[version]);
  const baseRow=rows?.find(r=>r.version===base)||rows?.[0];
  if(!v)return <><div class="dk-ph"><b>Comparar versiones</b></div><p class="muted small">Haz clic en un versículo de la Biblia para verlo aquí.</p></>;
  return <div class="dk-research">
    <div class="dk-ph"><b>Comparar versiones</b> · {C.book(b).name} {c}:{v}</div>
    {rows===undefined?<Loading/>:rows===null?<ErrorMessage/>:!rows.length?<p class="muted small">Sin traducciones para este versículo.</p>:<>
      <label class="small">Versión base<select class="dk-sel block" value={baseRow.version} onChange={e=>setBase(e.target.value)}>{rows.map(r=><option key={r.version} value={r.version}>{r.version} · {r.name}</option>)}</select></label>
      <label class="small row"><input type="checkbox" checked={diff} onChange={e=>setDiff(e.target.checked)}/> Resaltar palabras diferentes</label>
      {diff && <p class="small muted">El resaltado indica palabras no alineadas con la versión base. No implica errores ni diferencias doctrinales; no compara puntuación ni mayúsculas.</p>}
      {rows.map(r=><div class="dk-cmp" key={r.version}><div class="row"><b>{r.version}</b><span class="muted small spacer">{r.version===baseRow.version?'Base':r.name}</span><button class="tb sm" title="Copiar" onClick={async()=>{try{await navigator.clipboard.writeText(r.text+' — '+C.book(b).name+' '+c+':'+v+' ('+r.version+')');toast('Copiado');}catch{toast('No se pudo copiar');}}}>Copiar</button></div>
        <div class="serif">{diff&&r.version!==baseRow.version?wordDiff(baseRow.text,r.text).map((p,i)=>p.changed?<mark class="dk-diff" key={i}>{p.text}</mark>:p.text):r.text}</div></div>)}
    </>}
  </div>;
}

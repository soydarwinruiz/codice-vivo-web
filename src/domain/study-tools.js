// Herramientas puras: consulta literal de FTS5 y alineación de palabras (LCS).
export function wordMatch(query) {
  const words=String(query||'').normalize('NFC').match(/[\p{L}\p{M}\p{N}]+/gu)||[];
  return words.length ? '"'+words.join(' ')+'"' : '';
}

export function wordDiff(base, target) {
  const split = s => String(s||'').match(/[\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+/gu)||[];
  const norm = s => s.normalize('NFC').toLocaleLowerCase('es');
  const isWord = s => /[\p{L}\p{N}]/u.test(s);
  const aa=split(base).filter(isWord).map(norm), chunks=split(target);
  const bb=chunks.filter(isWord).map(norm);
  if(aa.length>400||bb.length>400) return chunks.map(text=>({text,changed:false}));
  const dp=Array.from({length:aa.length+1},()=>new Uint16Array(bb.length+1));
  for(let i=aa.length-1;i>=0;i--)for(let j=bb.length-1;j>=0;j--)dp[i][j]=aa[i]===bb[j]?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1]);
  const same=new Set(); let i=0,j=0;
  while(i<aa.length&&j<bb.length){if(aa[i]===bb[j]){same.add(j);i++;j++;}else if(dp[i+1][j]>=dp[i][j+1])i++;else j++;}
  let k=0;
  return chunks.map(text=>({text,changed:isWord(text)?!same.has(k++):false}));
}

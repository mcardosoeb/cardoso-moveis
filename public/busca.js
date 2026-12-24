// Busca da galeria: ignora acento, plural e ordem das palavras, e conhece nomes diferentes para a mesma coisa.
const JUNTAS = [['guarda roupa', 'guardaroupa'], ['criado mudo', 'criadomudo'], ['mesa de cabeceira', 'criadomudo'], ['area de servico', 'lavanderia'], ['area gourmet', 'gourmet'], ['home office', 'escritorio'], ['closed', 'closet']];
const IGUAIS = [['guardaroupa', 'roupeiro', 'closet'], ['banheiro', 'lavabo'], ['quarto', 'dormitorio', 'suite'], ['tv', 'televisao'], ['madeira', 'amadeirado', 'madeirado'], ['escritorio', 'escrivaninha'], ['gourmet', 'churrasqueira'], ['cristaleira', 'vitrine'], ['ripado', 'ripa'], ['bancada', 'balcao', 'gabinete'], ['nota', 'recibo', 'comprovante'], ['crianca', 'infantil'], ['espelho', 'espelhado'], ['led', 'iluminacao']];
const VAZIAS = new Set(['a', 'o', 'as', 'os', 'e', 'de', 'da', 'do', 'das', 'dos', 'em', 'na', 'no', 'nas', 'nos', 'com', 'para', 'por', 'um', 'uma']);

const singular = p => p.length < 4 ? p : p.replace(/(oes|aes)$/, 'ao').replace(/ais$/, 'al').replace(/eis$/, 'el').replace(/ns$/, 'm').replace(/([rz])es$/, '$1').replace(/([^s])s$/, '$1');
export function palavras(t) {
  t = ' ' + String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
  for (const [a, b] of JUNTAS) t = t.replace(new RegExp(` ${a.replaceAll(' ', 's? ')}s? `, 'g'), ` ${b} `);
  return t.split(' ').filter(p => p && !VAZIAS.has(p)).map(singular);
}
const variantes = p => [p, ...IGUAIS.filter(g => g.some(x => singular(x) === p)).flat().map(singular)];

/** Cada item traz `campos`: pares [texto, peso]. Só fica quem tem todas as palavras; o mais parecido vem primeiro. */
export function procurar(itens, consulta) {
  const termos = palavras(consulta).map(variantes);
  if (!termos.length) return [...itens];
  return itens.map((item, i) => {
    const campos = item.campos.map(([t, peso]) => [palavras(t), peso]);
    let pontos = 0;
    for (const [digitada, ...outras] of termos) {
      let melhor = 0;
      for (const [l, peso] of campos) {
        if (l.includes(digitada)) melhor = Math.max(melhor, peso * 3);
        else if (l.some(p => outras.includes(p))) melhor = Math.max(melhor, peso * 2);
        else if (digitada.length > 1 && l.some(p => p.startsWith(digitada))) melhor = Math.max(melhor, peso);
      }
      if (!melhor) return null;
      pontos += melhor;
    }
    return { item, i, pontos };
  }).filter(Boolean).sort((a, b) => b.pontos - a.pontos || a.i - b.i).map(x => x.item);
}

/** Fotos com mais palavras em comum. Palavra rara vale mais do que a que está em quase todas. */
export function parecidas(alvo, itens, max = 6) {
  const chaves = x => new Set(x.marcas.map(m => palavras(m).join(' '))), quantas = new Map(), l = itens.map(x => [x, chaves(x)]);
  for (const [, s] of l) for (const c of s) quantas.set(c, (quantas.get(c) ?? 0) + 1);
  const minhas = chaves(alvo);
  return l.filter(([x]) => x.arquivo !== alvo.arquivo).map(([x, s]) => [x, [...minhas].reduce((n, c) => n + (s.has(c) ? 1 / quantas.get(c) : 0), 0)])
    .filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, max).map(([x]) => x);
}

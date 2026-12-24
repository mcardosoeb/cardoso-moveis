// Servidor do aplicativo. Node 22, sem dependências.
import http from 'node:http';
import { readFileSync, createReadStream, statSync, existsSync, writeFileSync, renameSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { abrirBanco } from './servidor/banco.js';
import { criarAuth, publico, sha } from './servidor/auth.js';
import { executar, visao, galeria, fotosSemDescricao, descreverFoto, juntarFoto, paginaCliente, mes, pode, Falha } from './lib/nucleo.js';
import { hojeSP } from './lib/regras.js';
import { estadoDemo } from './lib/demo.js';

const AQUI = dirname(fileURLToPath(import.meta.url)), PUB = join(AQUI, 'public');
export const VERSAO = JSON.parse(readFileSync(join(AQUI, 'package.json'), 'utf8')).version;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf', '.webm': 'audio/webm', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg' };
const CSP = "default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

// Descobre o tipo pelo conteúdo; o que o navegador declara não vale.
function tipoReal(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ['f', 'jpg'];
  if (b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return ['f', 'png'];
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return ['f', 'webp'];
  if (b.readUInt32BE(0) === 0x1a45dfa3) return ['a', 'webm'];
  if (b.toString('latin1', 4, 8) === 'ftyp') return ['a', 'm4a'];
  if (b.toString('latin1', 0, 4) === 'OggS') return ['a', 'ogg'];
  if (b.toString('latin1', 0, 5) === '%PDF-') return ['d', 'pdf'];
  return null;
}

export async function criarServidor({ pasta, admin, demo = false, proxy = false, seguro = false, autor = 'Cardoso', relogio = () => new Date(), chaveFotos = '' }) {
  const banco = abrirBanco(pasta), auth = criarAuth(banco, relogio);
  const hoje = () => hojeSP(relogio()), id = () => randomBytes(8).toString('hex'), token = () => randomBytes(24).toString('base64url');
  if (demo && !banco.ler().projetos.length) banco.mudar(hoje(), st => { Object.assign(st, { ...estadoDemo(hoje(), id, token), usuarios: st.usuarios }); });
  if (admin?.email) await auth.primeiroAdmin(admin.email, admin.senha, admin.config);

  const arquivos = new Map();
  function estatico(nome) {
    if (!arquivos.has(nome)) {
      const p = join(PUB, nome);
      if (!/^[\w.-]+$/.test(nome) || !existsSync(p) || !statSync(p).isFile()) return null;
      let c = readFileSync(p);
      if (/\.(html|js)$/.test(nome)) c = Buffer.from(c.toString().replaceAll('__VERSAO__', VERSAO).replaceAll('__AUTOR__', autor.replace(/[<>&"'`\\$]/g, '')).replaceAll('__ANO__', hoje().slice(0, 4)));
      arquivos.set(nome, { c, gz: /\.(html|js|css|svg)$/.test(nome) ? gzipSync(c) : null, tipo: TIPOS[extname(nome)] ?? 'application/octet-stream' });
    }
    return arquivos.get(nome);
  }

  // Limite de pedidos por endereço, em memória.
  const contas = new Map();
  const limpa = setInterval(() => { const t = Date.now(); for (const [k, v] of contas) if (v.ate < t) contas.delete(k); }, 60e3); limpa.unref();
  function limitar(chave, max, ms) {
    const t = Date.now(); let c = contas.get(chave);
    if (!c || c.ate < t) contas.set(chave, c = { n: 0, ate: t + ms });
    if (++c.n > max) throw new Falha(429, 'Muitos pedidos seguidos. Espere um pouco e tente de novo.');
  }

  async function ler(req, max) {
    const partes = []; let n = 0;
    for await (const p of req) { n += p.length; if (n > max) throw new Falha(413, 'O arquivo é grande demais.'); partes.push(p); }
    return Buffer.concat(partes);
  }
  function enviarArquivo(req, res, nome, titulo) {
    const p = join(pasta, 'arquivos', nome);
    if (!/^[fad][0-9a-f]{32}\.[a-z0-9]{3,4}$/.test(nome) || !existsSync(p)) throw new Falha(404, 'Arquivo não encontrado.');
    const t = statSync(p).size, h = { 'Content-Type': TIPOS[extname(nome)], 'Cache-Control': 'private, max-age=86400', 'Accept-Ranges': 'bytes' };
    if (titulo) { h['Cache-Control'] = 'private, no-store'; h['Content-Disposition'] = `inline; filename*=UTF-8''${encodeURIComponent(titulo.replace(/[\\/:*?"<>|']/g, ' ') + extname(nome))}`; }
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    if (m && (m[1] || m[2])) {
      const i = m[1] ? Number(m[1]) : Math.max(0, t - Number(m[2])), f = m[1] && m[2] ? Math.min(Number(m[2]), t - 1) : t - 1;
      if (i > f) { res.writeHead(416, { 'Content-Range': `bytes */${t}` }); return res.end(); }
      res.writeHead(206, { ...h, 'Content-Range': `bytes ${i}-${f}/${t}`, 'Content-Length': f - i + 1 });
      return createReadStream(p, { start: i, end: f }).pipe(res);
    }
    res.writeHead(200, { ...h, 'Content-Length': t }); createReadStream(p).pipe(res);
  }

  async function atender(req, res) {
    const url = new URL(req.url, 'http://x'), rota = url.pathname, get = req.method === 'GET' || req.method === 'HEAD';
    const ip = proxy ? String(req.headers['x-real-ip'] ?? req.socket.remoteAddress) : req.socket.remoteAddress;
    const h = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': CSP, 'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=()', 'X-Robots-Tag': 'noindex, nofollow' };
    if (seguro) h['Strict-Transport-Security'] = 'max-age=31536000';
    for (const [k, v] of Object.entries(h)) res.setHeader(k, v);
    const json = (corpo, status = 200, extra = {}) => { const t = JSON.stringify(corpo); res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra }); res.end(t); };

    if (rota === '/saude') return json({ ok: true, versao: VERSAO });
    if (!rota.startsWith('/api/')) {
      if (!get) throw new Falha(405, 'Método não aceito.');
      const nome = rota === '/' ? 'index.html' : /^\/p\/[\w-]{32}$/.test(rota) ? 'cliente.html' : rota.slice(1), a = estatico(nome);
      if (!a) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Página não encontrada.'); }
      const gz = a.gz && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
      res.writeHead(200, { 'Content-Type': a.tipo, 'Cache-Control': nome.endsWith('.woff2') ? 'public, max-age=31536000, immutable' : 'no-cache', Vary: 'Accept-Encoding', ...(gz ? { 'Content-Encoding': 'gzip' } : {}) });
      return res.end(gz ? a.gz : a.c);
    }

    // Página do cliente: pública, só com o link secreto.
    const pub = /^\/api\/publico\/([\w-]{32})(?:\/(f[0-9a-f]{32}\.[a-z]{3,4}))?$/.exec(rota);
    if (pub && get) {
      limitar('p' + ip, 240, 60e3);
      const d = paginaCliente(banco.ler(), pub[1]);
      if (!pub[2]) return json({ ...d, hoje: hoje() });
      if (!d.fotos.some(f => f.id === pub[2])) throw new Falha(404, 'Foto não encontrada.');
      return enviarArquivo(req, res, pub[2]);
    }

    limitar('g' + ip, 600, 60e3);
    // Descrição das fotos feita de fora: a chave só guarda foto nova e lista, abre e descreve as de trabalho ainda sem descrição.
    if (rota === '/api/descrever' || rota.startsWith('/api/descrever/')) {
      const dada = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1] ?? '';
      if (String(chaveFotos).length < 32 || !timingSafeEqual(Buffer.from(sha(dada)), Buffer.from(sha(chaveFotos)))) { limitar('d' + ip, 20, 15 * 60e3); throw new Falha(404, 'Endereço não encontrado.'); }
      const faltam = fotosSemDescricao(banco.ler()), n = rota.slice(15);
      if (get && !n) return json({ faltam });
      if (get && faltam.includes(n)) return enviarArquivo(req, res, n);
      if (req.method === 'POST' && n === 'nova') {
        const c = await ler(req, 8e6), t = c.length > 12 && tipoReal(c);
        if (t?.[0] !== 'f') throw new Falha(400, 'Envie uma foto (JPG, PNG ou WebP).');
        // O nome sai do conteúdo: enviar a mesma foto outra vez não cria cópia.
        const novo = `f${createHash('sha256').update(c).digest('hex').slice(0, 32)}.${t[1]}`, dest = join(pasta, 'arquivos', novo);
        writeFileSync(dest + '.tmp', c, { mode: 0o600 }); renameSync(dest + '.tmp', dest);
        banco.mudar(hoje(), st => juntarFoto(st, novo, url.searchParams.get('trabalho'), relogio().toISOString(), id()));
        return json({ arquivo: novo });
      }
      if (req.method !== 'POST' || n) throw new Falha(404, 'Foto não encontrada.');
      let b; try { b = JSON.parse((await ler(req, 64e3)).toString()); } catch (e) { throw e instanceof Falha ? e : new Falha(400, 'Pedido inválido.'); }
      banco.mudar(hoje(), st => descreverFoto(st, b, relogio().toISOString()));
      return json({ faltam: faltam.length - 1 });
    }
    // Pedidos que mudam algo só valem vindos do próprio site.
    if (!get) {
      const o = req.headers.origin, site = req.headers['sec-fetch-site'];
      let mesmo = false; try { mesmo = !!o && new URL(o).host === req.headers.host; } catch { /* origem inválida */ }
      if (!mesmo || site && site !== 'same-origin') throw new Falha(403, 'Pedido recusado.');
    }
    const sessao = /(?:^|;\s*)sessao=([0-9a-f]{64})/.exec(req.headers.cookie ?? '')?.[1];
    const biscoito = (v, s) => ({ 'Set-Cookie': `sessao=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${s}${seguro ? '; Secure' : ''}` });
    const corpo = async () => { try { return JSON.parse((await ler(req, 64e3)).toString() || '{}') ?? {}; } catch (e) { if (e instanceof Falha) throw e; throw new Falha(400, 'Pedido inválido.'); } };

    if (req.method === 'POST') {
      if (rota === '/api/entrar') { limitar('l' + ip, 20, 15 * 60e3); const r = await auth.entrar(await corpo()); return json({}, 200, biscoito(r.token, r.segundos)); }
      if (rota === '/api/cadastro') { limitar('c' + ip, 5, 60 * 60e3); await auth.cadastrar(await corpo()); return json({}); }
      if (rota === '/api/esqueci') { limitar('c' + ip, 5, 60 * 60e3); auth.esqueci(await corpo()); return json({}); }
      if (rota === '/api/sair') { auth.sair(sessao); return json({}, 200, biscoito('', 0)); }
    }
    const u = auth.quem(sessao);
    if (!u) throw new Falha(401, 'Entre para continuar.');
    if (rota === '/api/eu' && get) return json(publico(u));
    if (rota === '/api/senha' && !get) { limitar('s' + u.id, 10, 15 * 60e3); await auth.trocarSenha(u, sessao, await corpo()); return json({}); }
    if (u.trocarSenha) throw new Falha(403, 'Troque a senha provisória antes de continuar.');

    if (get) {
      if (rota === '/api/tudo') { const ym = url.searchParams.get('mes'); return json({ ...visao(banco.ler(), u, hoje(), /^\d{4}-(0[1-9]|1[0-2])$/.test(ym ?? '') ? ym : undefined), eu: publico(u), versao: VERSAO, demo, pendentes: u.papel === 'ADMIN' ? banco.ler().usuarios.filter(x => x.status === 'PENDENTE' || x.pediuSenha).length : 0 }); }
      if (rota === '/api/galeria') return json(galeria(banco.ler(), u));
      if (rota.startsWith('/api/arquivos/')) {
        const n = rota.slice(14);
        // Contrato tem CPF e preço: só abre para quem vê o dinheiro, e só enquanto estiver no projeto.
        if (n[0] === 'd') {
          const d = pode(u, 'dinheiro') && banco.ler().projetos.flatMap(p => p.contratos).find(x => x.arquivo === n);
          if (!d) throw new Falha(404, 'Arquivo não encontrado.');
          return enviarArquivo(req, res, n, d.nome);
        }
        if (!pode(u, 'dinheiro') && !banco.ler().registros.some(r => r.foto === n || r.audio === n) && !banco.ler().galeria.some(g => g.arquivo === n)) throw new Falha(404, 'Arquivo não encontrado.');
        return enviarArquivo(req, res, n);
      }
      if (rota === '/api/usuarios' && u.papel === 'ADMIN') return json(banco.ler().usuarios.map(publico));
      if (rota === '/api/planilha' && pode(u, 'dinheiro')) {
        const ym = url.searchParams.get('mes'); if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym ?? '')) throw new Falha(400, 'Mês inválido.');
        const c = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replaceAll('"', '""')}"`; };
        const l = mes(banco.ler(), ym, hoje()).lancamentos.map(x => [c(x.data.split('-').reverse().join('/')), c(x.tipo), c(x.nome), c(x.projeto), (x.valor / 100).toFixed(2).replace('.', ',')].join(';'));
        res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="marcenaria-${ym}.csv"`, 'Cache-Control': 'no-store' });
        return res.end('\ufeff' + ['Data;Tipo;Descrição;Projeto;Valor', ...l].join('\r\n'));
      }
      throw new Falha(404, 'Endereço não encontrado.');
    }
    if (req.method !== 'POST') throw new Falha(405, 'Método não aceito.');
    if (rota === '/api/arquivos') {
      limitar('a' + u.id, 60, 10 * 60e3);
      const contrato = url.searchParams.get('tipo') === 'contrato';
      if (contrato && !pode(u, 'dinheiro')) throw new Falha(403, 'Você não tem permissão para isso.');
      const b = await ler(req, contrato ? 20e6 : 8e6), t = b.length > 12 && tipoReal(b);
      if (contrato && (!t || t[0] === 'a')) throw new Falha(400, 'Envie o contrato em PDF ou em foto (JPG, PNG ou WebP).');
      if (!t || !contrato && t[0] === 'd') throw new Falha(400, 'Envie uma foto (JPG, PNG ou WebP) ou um áudio.');
      const nome = `${contrato ? 'd' : t[0]}${randomBytes(16).toString('hex')}.${t[1]}`, dest = join(pasta, 'arquivos', nome);
      writeFileSync(dest + '.tmp', b, { mode: 0o600 }); renameSync(dest + '.tmp', dest);
      return json({ id: nome });
    }
    const usr = /^\/api\/usuarios\/([0-9a-f]{16})$/.exec(rota);
    if (usr) { if (u.papel !== 'ADMIN') throw new Falha(403, 'Só o administrador muda usuários.'); return json(await auth.administrar(u, usr[1], await corpo())); }
    const b = await corpo(), ctx = { u, hoje: hoje(), agora: relogio().toISOString(), id, token };
    return json(rota === '/api/simular' ? executar(banco.ler(), rota, b, ctx) : banco.mudar(hoje(), st => executar(st, rota, b, ctx)));
  }

  return http.createServer((req, res) => atender(req, res).catch(e => {
    if (!(e instanceof Falha)) console.error('Erro inesperado:', e);
    if (res.headersSent) return res.destroy();
    const f = e instanceof Falha ? e : new Falha(500, 'Algo deu errado. Tente de novo.');
    if (f.status === 413) res.setHeader('Connection', 'close');
    res.writeHead(f.status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ erro: f.message, ...f.extra }));
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const env = process.env, demo = env.DEMO === '1', producao = env.NODE_ENV === 'production';
  let admin = { email: env.ADMIN_EMAIL, senha: env.ADMIN_SENHA, config: JSON.parse(env.CONFIG_INICIAL || '{}') };
  if (demo && !admin.email) admin = { email: 'demo@exemplo.com', senha: 'demonstracao' };
  const pasta = env.DATA_DIR ?? env.RAILWAY_VOLUME_MOUNT_PATH ?? join(AQUI, 'data', demo ? 'demo' : 'real');
  if (producao && !env.DATA_DIR && !env.RAILWAY_VOLUME_MOUNT_PATH) { console.error('Falta o volume: defina DATA_DIR. Sem ele, os dados somem a cada publicação.'); process.exit(1); }
  const s = await criarServidor({ pasta, admin, demo, proxy: !!env.RAILWAY_ENVIRONMENT_ID || env.PROXY === '1', seguro: producao, autor: env.RODAPE_AUTOR || 'Cardoso', chaveFotos: env.CHAVE_FOTOS });
  const porta = Number(env.PORT) || 3000;
  s.listen(porta, () => console.log(`Marcenaria Cardoso ${VERSAO} na porta ${porta}`));
  process.on('SIGTERM', () => { s.close(() => process.exit(0)); setTimeout(() => process.exit(0), 5000).unref(); });
}

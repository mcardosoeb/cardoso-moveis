// Login, sessões, usuários e bloqueio por tentativas.
import { scrypt, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { Falha } from '../lib/nucleo.js';

const derivar = promisify(scrypt), CUSTO = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const DIAS = 30, TENTATIVAS = 5, ESPERA = 15 * 60e3;
export const sha = t => createHash('sha256').update(t).digest('hex');
const falha = (s, m) => { throw new Falha(s, m); };

export async function cifrar(senha) {
  const sal = randomBytes(16);
  return sal.toString('hex') + ':' + (await derivar(senha, sal, 32, CUSTO)).toString('hex');
}
async function confere(senha, guardada) {
  const [sal, h] = guardada.split(':');
  return timingSafeEqual(await derivar(senha, Buffer.from(sal, 'hex'), 32, CUSTO), Buffer.from(h, 'hex'));
}
const FALSA = await cifrar(randomBytes(12).toString('hex'));

const senhaBoa = s => typeof s === 'string' && s.length >= 8 && s.length <= 200 ? s : falha(400, 'A senha precisa ter pelo menos 8 caracteres.');
const emailBom = e => { e = String(e ?? '').trim().toLowerCase(); return /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120 ? e : falha(400, 'E-mail inválido.'); };
export const publico = u => ({ id: u.id, nome: u.nome, email: u.email, papel: u.papel, status: u.status, permissoes: u.permissoes, trocarSenha: !!u.trocarSenha, pediuSenha: !!u.pediuSenha });

export function criarAuth(banco, relogio) {
  const agora = () => relogio().getTime();
  const mudar = f => banco.mudar(relogio().toISOString().slice(0, 10), f);
  const anotar = (st, por, oque) => { st.historico.push({ em: relogio().toISOString(), por, oque }); if (st.historico.length > 1000) st.historico.shift(); };

  return {
    async primeiroAdmin(email, senha, config = {}) {
      if (banco.ler().usuarios.some(u => u.papel === 'ADMIN')) return;
      const u = { id: randomBytes(8).toString('hex'), nome: 'Administrador', email: emailBom(email), senha: await cifrar(senhaBoa(senha)), papel: 'ADMIN', status: 'ATIVO', permissoes: {}, trocarSenha: true };
      mudar(st => { st.usuarios.push(u); for (const k of Object.keys(st.config)) if (typeof config[k] === typeof st.config[k]) st.config[k] = config[k]; });
    },
    async entrar({ email, senha }) {
      email = String(email ?? '').trim().toLowerCase(); senha = String(senha ?? '').slice(0, 200);
      const u = banco.ler().usuarios.find(x => x.email === email);
      const preso = u?.presoAte > agora();
      const ok = await confere(senha, u && !preso ? u.senha : FALSA);
      if (preso) falha(429, 'Muitas tentativas. Espere 15 minutos e tente de novo.');
      if (!u || !ok) {
        if (u) mudar(st => { const x = st.usuarios.find(y => y.id === u.id); x.erros = (x.erros ?? 0) + 1; if (x.erros >= TENTATIVAS) { x.erros = 0; x.presoAte = agora() + ESPERA; anotar(st, x.nome, 'Login bloqueado por senhas erradas'); } });
        falha(401, 'E-mail ou senha não conferem.');
      }
      if (u.status === 'PENDENTE') falha(403, 'Seu cadastro ainda espera a aprovação do administrador.');
      if (u.status !== 'ATIVO') falha(403, 'Seu acesso está bloqueado. Fale com o administrador.');
      const token = randomBytes(32).toString('hex');
      mudar(st => {
        const x = st.usuarios.find(y => y.id === u.id); x.erros = 0; delete x.presoAte;
        st.sessoes = st.sessoes.filter(s => s.ate > agora()); st.sessoes.push({ id: sha(token), usuarioId: u.id, ate: agora() + DIAS * 864e5 });
      });
      return { token, segundos: DIAS * 86400 };
    },
    quem(token) {
      if (!token) return null;
      const st = banco.ler(), h = sha(token), s = st.sessoes.find(x => x.id === h && x.ate > agora());
      return s ? st.usuarios.find(u => u.id === s.usuarioId && u.status === 'ATIVO') ?? null : null;
    },
    sair(token) { if (token) mudar(st => { const h = sha(token); st.sessoes = st.sessoes.filter(s => s.id !== h); }); },
    async cadastrar({ nome, email, senha }) {
      nome = String(nome ?? '').trim(); if (!nome || nome.length > 60) falha(400, 'Preencha o seu nome.');
      email = emailBom(email); const h = await cifrar(senhaBoa(senha)), st = banco.ler();
      // A resposta é a mesma com e-mail já usado, para não revelar quem tem conta.
      if (st.usuarios.some(u => u.email === email) || st.usuarios.filter(u => u.status === 'PENDENTE').length >= 30) return;
      mudar(st => { st.usuarios.push({ id: randomBytes(8).toString('hex'), nome, email, senha: h, papel: 'MARCENEIRO', status: 'PENDENTE', permissoes: {} }); anotar(st, nome, 'Pediu cadastro'); });
    },
    esqueci({ email }) {
      email = String(email ?? '').trim().toLowerCase();
      const u = banco.ler().usuarios.find(x => x.email === email);
      if (u && !u.pediuSenha) mudar(st => { st.usuarios.find(x => x.id === u.id).pediuSenha = true; });
    },
    async trocarSenha(u, token, { atual, nova }) {
      if (!await confere(String(atual ?? '').slice(0, 200), u.senha)) falha(400, 'A senha atual não confere.');
      if (senhaBoa(nova) === atual) falha(400, 'Escolha uma senha diferente da atual.');
      const h = await cifrar(nova), s = sha(token);
      mudar(st => { const x = st.usuarios.find(y => y.id === u.id); x.senha = h; delete x.trocarSenha; delete x.pediuSenha; st.sessoes = st.sessoes.filter(y => y.usuarioId !== u.id || y.id === s); anotar(st, u.nome, 'Trocou a própria senha'); });
    },
    async administrar(adm, id, b) {
      const alvo = banco.ler().usuarios.find(u => u.id === id) ?? falha(404, 'Usuário não encontrado.');
      const perde = b.acao === 'bloquear' || b.acao === 'apagar' || b.acao === 'papel' && b.papel !== 'ADMIN';
      if (alvo.id === adm.id && b.acao !== 'renomear') falha(400, 'Você não pode mudar o seu próprio acesso.');
      if (perde && alvo.papel === 'ADMIN' && banco.ler().usuarios.filter(u => u.papel === 'ADMIN' && u.status === 'ATIVO').length < 2) falha(400, 'Precisa sobrar pelo menos um administrador.');
      const nova = b.acao === 'redefinir' ? randomBytes(6).toString('base64url') : null, h = nova && await cifrar(nova);
      return mudar(st => {
        const u = st.usuarios.find(x => x.id === id), sairDeTudo = () => { st.sessoes = st.sessoes.filter(s => s.usuarioId !== id); };
        if (b.acao === 'aprovar') u.status = 'ATIVO';
        else if (b.acao === 'bloquear') { u.status = 'BLOQUEADO'; sairDeTudo(); }
        else if (b.acao === 'apagar') { st.usuarios = st.usuarios.filter(x => x.id !== id); sairDeTudo(); }
        else if (b.acao === 'papel' && ['ADMIN', 'MARCENEIRO'].includes(b.papel)) u.papel = b.papel;
        else if (b.acao === 'permissoes') u.permissoes = { dinheiro: !!b.dinheiro, projetos: !!b.projetos };
        else if (b.acao === 'renomear') { const n = String(b.nome ?? '').trim(); if (!n || n.length > 60) falha(400, 'Preencha o nome.'); u.nome = n; }
        else if (b.acao === 'redefinir') { u.senha = h; u.trocarSenha = true; delete u.pediuSenha; delete u.presoAte; u.erros = 0; sairDeTudo(); }
        else falha(400, 'Ação inválida.');
        anotar(st, adm.nome, `Usuário ${u.nome}: ${b.acao}`);
        return nova ? { senha: nova } : {};
      });
    },
  };
}

/* Modo demonstração: ative com ?demo no endereço (ex.: index.html?demo).
   Substitui o FinanceiroCloud por um armazenamento local com dados fictícios.
   Nada é enviado ao Supabase; os dados ficam só neste navegador (localStorage). */
(() => {
  if (!new URLSearchParams(location.search).has('demo')) return;
  const KEY = 'financeiro-demo-v1';
  const files = new Map();
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const now = new Date(), todayIso = iso(now);
  const day = (monthOffset, d) => {
    const base = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const last = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    return iso(new Date(base.getFullYear(), base.getMonth(), Math.min(d, last)));
  };
  const shift = (date, n) => { const d = new Date(date + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  let seq = 0;
  const id = () => 'demo-' + (++seq);
  const half = p => p ? (Number(p.slice(8, 10)) <= 15 ? '1' : '2') : '';
  const blank = { conta: '', responsavel: '', custo: '', necessario: '', modelo: '', cartao: '', depositante: '', confirmacao: '' };
  const regs = [];
  function add(o) {
    const pago = o.pago === undefined ? o.vencimento < todayIso : o.pago;
    const pagamento = pago ? (o.pagamento || shift(o.vencimento, o.atraso || 0)) : '';
    const r = { ...blank, id: id(), grupo: o.grupo || '', parcela: o.parcela || 1, parcelaTotal: o.parcelaTotal || 1,
      tipo: o.tipo, descricao: o.descricao, categoria: o.categoria || '', valor: o.valor, vencimento: o.vencimento,
      pagamento: pagamento > todayIso ? '' : pagamento, quinzena: '' };
    for (const k of ['conta', 'responsavel', 'custo', 'necessario', 'modelo', 'cartao', 'depositante', 'confirmacao',
      'contratoId', 'origem', 'compraEm', 'planejada', 'naoEssencial', 'encargos', 'prioridade', 'observacoes']) if (o[k] !== undefined) r[k] = o[k];
    r.quinzena = half(r.pagamento);
    regs.push(r);
  }
  const varia = (base, m, amp) => Math.round((base + Math.sin(m * 1.7) * amp) * 100) / 100;

  for (let m = -6; m <= 2; m++) {
    const futuro = m > 0;
    add({ tipo: 'Receita', descricao: 'Salário — Ana', categoria: 'SALÁRIO', valor: 7400, vencimento: day(m, 5), conta: 'Conta Principal', responsavel: 'Ana', depositante: 'Empresa Aurora', confirmacao: 'Confirmado', pago: !futuro && day(m, 5) <= todayIso });
    add({ tipo: 'Receita', descricao: 'Salário — Bruno', categoria: 'SALÁRIO', valor: 5900, vencimento: day(m, 6), conta: 'Conta Principal', responsavel: 'Bruno', depositante: 'Estúdio Norte', confirmacao: 'Confirmado', pago: !futuro && day(m, 6) <= todayIso });
    if (m % 2 === 0) add({ tipo: 'Receita', descricao: 'Projeto freelance', categoria: 'EXTRA', valor: varia(1200, m, 300), vencimento: day(m, 22), conta: 'Conta Principal', responsavel: 'Bruno', depositante: 'Cliente avulso', confirmacao: 'Confirmado', pago: !futuro && day(m, 22) <= todayIso });
    const fixas = [
      ['Aluguel', 'CASA', 2350, 10, 'FIXO', 'Sim', 'PIX'],
      ['Condomínio', 'CASA', 640, 10, 'FIXO', 'Sim', 'BOLETO'],
      ['Energia elétrica', 'CASA', varia(210, m, 45), 15, 'VARIAVEL', 'Sim', 'DÉBITO AUTOMÁTICO'],
      ['Internet e celular', 'CASA', 189.9, 12, 'FIXO', 'Sim', 'DÉBITO AUTOMÁTICO'],
      ['Escola de inglês', 'ESTUDO', 420, 8, 'FIXO', 'Não', 'BOLETO'],
      ['Plano de saúde', 'SAÚDE', 980, 20, 'FIXO', 'Sim', 'BOLETO']
    ];
    for (const [descricao, categoria, valor, d, custo, necessario, modelo] of fixas) {
      const venc = day(m, d), atrasada = m === 0 && descricao === 'Energia elétrica';
      add({ tipo: 'Despesa', descricao, categoria, valor, vencimento: venc, conta: 'Conta Principal', responsavel: 'Casa', custo, necessario, modelo,
        pago: futuro ? false : atrasada ? false : venc < todayIso, atraso: d % 3 === 0 ? 1 : 0 });
    }
    for (const [i, d] of [3, 11, 19, 26].entries()) {
      const venc = day(m, d);
      if (futuro) continue;
      add({ tipo: 'Despesa', descricao: 'Mercado', categoria: 'ALIMENTAÇÃO', valor: varia(410 + i * 25, m + i, 90), vencimento: venc, conta: 'Conta Principal', responsavel: 'Casa', custo: 'VARIAVEL', necessario: 'Sim', modelo: 'DÉBITO', pago: venc <= todayIso });
    }
    if (!futuro) add({ tipo: 'Investimento', descricao: 'Reserva de emergência', categoria: 'Renda fixa', valor: 900, vencimento: day(m, 7), conta: 'Corretora', responsavel: 'Casa', pago: day(m, 7) <= todayIso });
  }

  // Cartões e compras parceladas (vencimento = vencimento da fatura)
  const cartoes = [
    { nome: 'Cartão Azul', emissor: 'Banco Exemplo', bandeira: 'Visa', limite: 9000, fechamento: 3, vencimento: 10, status: 'Ativo', cor: '#2345c7' },
    { nome: 'Cartão Verde', emissor: 'Cooperativa Modelo', bandeira: 'Mastercard', limite: 4500, fechamento: 20, vencimento: 27, status: 'Ativo', cor: '#1e7a55' }
  ];
  function compra(cartao, dueDay, startOffset, descricao, categoria, total, n, essencial, planejada) {
    const grupo = 'g-' + id(), base = Math.floor(total * 100 / n);
    for (let i = 0; i < n; i++) {
      const venc = day(startOffset + i, dueDay), cents = i === n - 1 ? Math.round(total * 100) - base * (n - 1) : base;
      add({ tipo: 'Despesa', descricao, categoria, valor: cents / 100, vencimento: venc, cartao, modelo: 'CRÉDITO', custo: 'VARIAVEL', responsavel: 'Casa',
        necessario: essencial ? 'Sim' : 'Não', grupo, parcela: i + 1, parcelaTotal: n, compraEm: shift(day(startOffset, dueDay), -20),
        planejada, naoEssencial: !essencial, encargos: 0, prioridade: 'Normal', observacoes: '' });
    }
  }
  compra('Cartão Azul', 10, -4, 'Geladeira', 'CASA', 3890, 10, true, true);
  compra('Cartão Azul', 10, -2, 'Passagens de férias', 'LAZER', 2760, 6, false, true);
  compra('Cartão Verde', 27, -1, 'Tênis de corrida', 'SAÚDE', 699, 3, false, false);
  for (let m = -5; m <= 0; m++) {
    compra('Cartão Azul', 10, m, 'Restaurantes do mês', 'LAZER', varia(380, m, 120), 1, false, false);
    compra('Cartão Verde', 27, m, 'Combustível', 'TRANSPORTE', varia(520, m, 80), 1, true, true);
    compra('Cartão Verde', 27, m, 'Streaming e apps', 'ASSINATURAS', 89.7, 1, false, true);
  }

  // Contrato de crédito com parcelas vinculadas
  const contrato = { id: '1', banco: 'Banco Exemplo', debito: 'Financiamento do carro', valor: 41400, dia: 15, primeira: day(-10, 15), ultima: day(25, 15), n: 36 };
  for (let i = 0; i < 36; i++) {
    const venc = day(-10 + i, 15);
    if (venc > day(6, 28)) break;
    add({ tipo: 'Pagamento de empréstimo', descricao: contrato.debito, categoria: 'Parcela de empréstimo', valor: 1150, vencimento: venc, conta: contrato.banco,
      grupo: 'contrato-1', contratoId: '1', parcela: i + 1, parcelaTotal: 36, origem: 'Contrato de crédito 1', pago: venc < todayIso });
  }
  // completa as parcelas restantes como em aberto
  for (let i = regs.filter(r => r.contratoId === '1').length; i < 36; i++)
    add({ tipo: 'Pagamento de empréstimo', descricao: contrato.debito, categoria: 'Parcela de empréstimo', valor: 1150, vencimento: day(-10 + i, 15), conta: contrato.banco,
      grupo: 'contrato-1', contratoId: '1', parcela: i + 1, parcelaTotal: 36, origem: 'Contrato de crédito 1', pago: false });

  const uniq = k => [...new Set(regs.map(r => r[k]).filter(v => typeof v === 'string' && v))];
  const labels = ['descricao', 'custo', 'modelo', 'conta', 'cartao', 'categoria', 'responsavel', 'depositante', 'confirmacao'];
  const tipos = ['Despesa', 'Receita', 'Investimento', 'Empréstimo recebido', 'Pagamento de empréstimo', 'Contratos de crédito'];
  const porTipo = Object.fromEntries(tipos.map(t => [t, Object.fromEntries(labels.map(k => [k,
    [...new Set(regs.filter(r => r.tipo === t).map(r => r[k]).filter(v => typeof v === 'string' && v))]]))]));
  porTipo['Contratos de crédito'].conta = ['Banco Exemplo'];
  porTipo['Contratos de crédito'].descricao = ['Financiamento do carro'];
  porTipo['Empréstimo recebido'].categoria = ['Empréstimo pessoal', 'Financiamento'];
  for (const t of tipos) for (const k of labels) porTipo[t][k] ??= [];

  const seed = {
    version: 9, lastCreditId: 1, porTipo,
    registros: regs, creditos: [contrato],
    listas: Object.fromEntries(labels.map(k => [k, uniq(k)])),
    cartoes,
    planoCartao: { renda: '13300', essenciais: '6800', reserva: '1500', teto: '', reducao: '20%', alertaLimite: '80%' },
    desafioCartao: { dias: 30, inicio: '', tetoNaoEssencial: '', categoriasRestritas: '', excecoes: [] },
    listaDesejos: []
  };

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
  const json = v => new Response(JSON.stringify(v), { status: 200, headers: { 'Content-Type': 'application/json' } });
  if (!read()) localStorage.setItem(KEY, JSON.stringify({ revisao: 1, estado: seed }));

  function badge() {
    const nav = document.getElementById('nav');
    if (!nav || document.getElementById('cloudAccount')) return;
    const wrap = document.createElement('div'); wrap.id = 'cloudAccount';
    const label = document.createElement('span'); label.textContent = 'Modo demonstração · dados fictícios';
    const reset = document.createElement('button'); reset.type = 'button'; reset.textContent = 'Restaurar dados';
    reset.onclick = () => { localStorage.removeItem(KEY); location.reload(); };
    wrap.append(label, reset); nav.after(wrap);
  }

  function demoNotice() {
    const n = document.getElementById('dbNotice');
    if (!n) return;
    const set = () => { if (/nuvem/i.test(n.textContent)) n.textContent = 'Modo demonstração: os dados são fictícios e ficam só neste navegador.'; };
    new MutationObserver(set).observe(n, { childList: true, characterData: true, subtree: true });
    set();
  }

  window.FinanceiroCloud = {
    async ensureSignedIn() { badge(); demoNotice(); return true; },
    async state(route, options = {}) {
      if (route !== 'estado') throw new Error('Rota indisponível no modo demonstração.');
      const saved = read();
      if (!options.method || options.method === 'GET') return json(saved || { revisao: 0, estado: null });
      const payload = JSON.parse(options.body || '{}');
      if (Number(payload.revisao) !== Number(saved?.revisao || 0)) throw new Error('A base mudou em outra aba. Recarregue a página antes de salvar.');
      const next = Number(payload.revisao) + 1;
      localStorage.setItem(KEY, JSON.stringify({ revisao: next, estado: payload.estado }));
      return json({ revisao: next });
    },
    async file(key, blob) {
      if (blob) { files.set(key, blob); return key; }
      if (!files.has(key)) throw new Error('No modo demonstração, os comprovantes ficam só até recarregar a página.');
      return files.get(key);
    }
  };
})();

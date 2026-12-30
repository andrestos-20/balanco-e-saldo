/* Etapa B: pagar fatura inteira, lançamentos recorrentes e vínculo de parcelas
   dos contratos antigos. Carregado depois do app: usa as funções e os dados dele
   (dados, commit, cardRows, ...) e não muda nenhuma fórmula de cálculo. */
(() => {
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const brDate = d => d ? d.split('-').reverse().join('/') : '—';

  /* ---------- 1. Pagar fatura ---------- */
  const invoiceBox = el('div', {id: 'invoiceList'});
  $('cardProjection').closest('.panel').prepend(el('h3', {textContent: 'Faturas em aberto'}), invoiceBox, el('hr', {className: 'invoice-sep'}));

  function openInvoices() {
    const filter = cv('cardFilter'), limit = ym(addMonths(startMonth() + '-01', 1)), groups = new Map();
    for (const r of cardRows(filter)) {
      if (r.pagamento || !r.vencimento || monthKey(r.vencimento) > limit) continue;
      const key = r.cartao + '|' + monthKey(r.vencimento);
      if (!groups.has(key)) groups.set(key, {cartao: r.cartao, mes: monthKey(r.vencimento), rows: []});
      groups.get(key).rows.push(r);
    }
    return [...groups.values()].sort((a, b) => a.mes.localeCompare(b.mes) || a.cartao.localeCompare(b.cartao, 'pt-BR'));
  }
  function drawInvoices() {
    const list = openInvoices();
    if (!list.length) { invoiceBox.innerHTML = '<p class="muted">Nenhuma fatura em aberto até o próximo mês.</p>'; return; }
    invoiceBox.innerHTML = '<table><thead><tr><th>Cartão</th><th>Fatura</th><th>Vencimento</th><th>Itens</th><th>Em aberto</th><th>Situação</th><th>Ações</th></tr></thead><tbody>' +
      list.map((g, i) => {
        const due = g.rows.map(r => r.vencimento).sort()[0], late = g.rows.some(r => status(r) === 'Atrasado');
        return `<tr><td>${safe(g.cartao)}</td><td>${safe(monthLabel(g.mes))}</td><td>${brDate(due)}</td><td>${g.rows.length}</td><td>${money(sum(g.rows))}</td><td><span class="${late ? 'bad' : 'warn'}">${late ? 'Atrasada' : 'Pendente'}</span></td><td><button class="primary" data-invoice="${i}">Pagar fatura</button></td></tr>`;
      }).join('') + '</tbody></table>';
    invoiceBox.querySelectorAll('[data-invoice]').forEach(b => b.onclick = () => openInvoiceDialog(list[Number(b.dataset.invoice)]));
  }

  const dlg = el('dialog', {id: 'invoiceDialog'});
  dlg.innerHTML = `<form id="invoiceForm"><h3>Pagar fatura</h3><p id="invoiceSummary"></p><div id="invoiceItems"></div>
    <label for="invoiceDate">Data do pagamento</label><input id="invoiceDate" type="date" required>
    <label for="invoiceFile">Comprovante (opcional)</label><input id="invoiceFile" type="file" accept="application/pdf,image/*">
    <p id="invoiceMsg" role="status"></p>
    <div class="actions"><button class="primary" type="submit" id="invoiceOK">Confirmar pagamento</button> <button type="button" id="invoiceCancel">Cancelar</button></div></form>`;
  document.body.append(dlg);
  let invoice = null;
  function openInvoiceDialog(g) {
    invoice = {cartao: g.cartao, ids: g.rows.map(r => r.id)};
    $('invoiceForm').reset(); $('invoiceDate').value = today(); $('invoiceMsg').textContent = ''; $('invoiceOK').disabled = false;
    $('invoiceSummary').textContent = `${g.cartao} · fatura de ${monthLabel(g.mes)} · ${g.rows.length} item(ns) · ${money(sum(g.rows))}`;
    $('invoiceItems').innerHTML = '<details><summary>Ver itens</summary><table><tbody>' + g.rows.slice().sort((a, b) => a.vencimento.localeCompare(b.vencimento))
      .map(r => `<tr><td>${safe(r.descricao)}${r.parcelaTotal > 1 ? ` <small>(${safe(r.parcela)}/${safe(r.parcelaTotal)})</small>` : ''}</td><td>${brDate(r.vencimento)}</td><td>${money(r.valor)}</td></tr>`).join('') + '</tbody></table></details>';
    dlg.showModal();
  }
  $('invoiceCancel').onclick = () => dlg.close();
  $('invoiceForm').onsubmit = async e => {
    e.preventDefault();
    const date = $('invoiceDate').value, file = $('invoiceFile').files[0];
    if (!invoice || !validDate(date)) { $('invoiceMsg').textContent = 'Informe a data do pagamento.'; return; }
    // Só baixa o que continua em aberto no momento da confirmação.
    const rows = invoice.ids.map(id => dados.find(r => r.id === id)).filter(r => r && !r.pagamento);
    if (!rows.length) { dlg.close(); return; }
    $('invoiceOK').disabled = true; $('invoiceMsg').textContent = file ? 'Guardando comprovante…' : 'Salvando…';
    try {
      const key = file ? uid() : null;
      if (file) await fileStore(key, file);
      if (await commit(() => { for (const r of rows) { r.pagamento = date; if (file) { r.fileId = key; r.fileName = file.name; } } })) dlg.close();
      else $('invoiceMsg').textContent = 'Não foi possível salvar. A fatura continua em aberto.';
    } catch { $('invoiceMsg').textContent = 'Falha ao guardar o comprovante. A fatura continua em aberto.'; }
    finally { $('invoiceOK').disabled = false; }
  };
  const baseRenderCards = renderCards;
  renderCards = function () { baseRenderCards(); drawInvoices(); };

  /* ---------- 2. Lançamentos recorrentes ---------- */
  const repeat = el('select', {id: 'repeatMode'});
  repeat.append(new Option('Dividir o valor total em parcelas', 'parcelas'), new Option('Repetir o mesmo valor todo mês', 'mensal'));
  const repeatWrap = el('div', {}, el('label', {htmlFor: 'repeatMode', textContent: 'Forma de lançamento'}), repeat);
  const repeatNote = el('div', {className: 'full', hidden: true}, el('small', {textContent: 'Cria um lançamento por mês com o mesmo valor, a partir do vencimento informado. Cada mês pode ser pago, editado ou excluído separadamente.'}));
  $('parcelas').parentElement.before(repeatWrap);
  $('notaParcelas').after(repeatNote);
  function syncRepeat() {
    const p = $('parcelas'), available = !p.parentElement.hidden && !p.disabled;
    repeatWrap.hidden = !available; repeat.disabled = !available;
    if (!available) repeat.value = 'parcelas';
    const monthly = repeat.value === 'mensal';
    repeatNote.hidden = !monthly; if (monthly) $('notaParcelas').hidden = true;
    if (monthly) {
      document.querySelector('label[for="parcelas"]').textContent = 'Quantidade de meses';
      document.querySelector('label[for="valor"]').textContent = 'Valor por mês (R$)';
      p.max = '120';
    } else p.max = '360';
  }
  const baseFormMode = formMode;
  formMode = function () { baseFormMode(); syncRepeat(); };
  repeat.onchange = () => formMode();
  const baseReset = reset;
  reset = function () { repeat.value = 'parcelas'; baseReset(); };
  const baseSubmit = $('form').onsubmit;
  $('form').onsubmit = async e => {
    if (repeat.value !== 'mensal' || repeat.disabled || $('editId').value) return baseSubmit(e);
    e.preventDefault();
    const n = Number($('parcelas').value), valor = Number($('valor').value),
      obj = Object.fromEntries(fields.filter(k => !$(k).disabled).map(k => [k, $(k).value.trim()]));
    if (!modelos[obj.tipo] || !obj.descricao || !validDate(obj.vencimento) || !Number.isInteger(n) || n < 1 || n > 120 || !Number.isFinite(valor) || valor <= 0)
      return alert('Confira descrição, valor por mês, data e quantidade de meses (de 1 a 120).');
    const cents = Math.round(valor * 100), grupo = uid();
    if (await commit(() => {
      if (!porTipo[obj.tipo].descricao.includes(obj.descricao)) porTipo[obj.tipo].descricao.push(obj.descricao);
      for (let i = 0; i < n; i++) dados.push({...obj, id: uid(), grupo, parcela: 1, parcelaTotal: 1, recorrencia: 'Mensal', recorrenciaSeq: i + 1, recorrenciaTotal: n,
        valor: cents / 100, vencimento: addMonths(obj.vencimento, i), pagamento: i ? '' : obj.pagamento});
    })) { reset(); tab('lancamentos'); }
  };
  syncRepeat();

  /* ---------- 3. Vincular parcelas dos contratos antigos ---------- */
  const daysBetween = (a, b) => Math.abs((Date.parse(a) - Date.parse(b)) / 86400000);
  const sameName = (a, b) => { const x = normCreditText(a), y = normCreditText(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); };
  function planContract(c) {
    const expected = splitCreditCents(centsCredit(c.valor), c.n), now = today(), used = new Set(), items = [];
    for (let i = 0; i < c.n; i++) {
      const due = addMonths(c.primeira, i), cents = expected[i];
      const match = dados.find(r => !r.contratoId && !used.has(r.id) && ['Pagamento de empréstimo', 'Despesa'].includes(r.tipo) && r.vencimento &&
        monthKey(r.vencimento) === monthKey(due) && daysBetween(r.vencimento, due) <= 5 && sameName(r.descricao, c.debito) &&
        Math.abs(centsCredit(r.valor) - cents) <= Math.max(5, cents * 0.01));
      if (match) { used.add(match.id); items.push({i, due, acao: 'vincular', r: match}); }
      else if (due >= now) items.push({i, due, acao: 'criar', cents});
      else items.push({i, due, acao: 'sem'});
    }
    return items;
  }
  // Contratos pagos por um débito conjunto (pagaContratos) ficam fora do vínculo automático, para não criar parcelas em dobro.
  const unlinked = () => creditos.filter(c => c && Number(c.n) > 0 && Number(c.valor) > 0 && validDate(c.primeira) && !dados.some(r => String(r.contratoId || '') === String(c.id) || String(r.pagaContratos || '').split(',').includes(String(c.id))));
  const linkBox = el('div', {id: 'contractLink'});
  $('contracts').before(linkBox);
  function drawLinkBox() {
    const n = unlinked().length;
    linkBox.replaceChildren();
    if (!n) return;
    const b = el('button', {type: 'button', textContent: 'Revisar e vincular'}); b.onclick = openLinkDialog;
    linkBox.append(el('div', {className: 'notice'}, `${n} contrato(s) sem parcelas vinculadas. Por isso eles não aparecem nas contas a pagar. `, b));
  }
  const linkDlg = el('dialog', {id: 'linkDialog'});
  document.body.append(linkDlg);
  function openLinkDialog() {
    const plans = unlinked().map(c => ({c, items: planContract(c)}));
    const count = (p, a) => p.items.filter(x => x.acao === a).length;
    linkDlg.innerHTML = `<h3>Vincular parcelas dos contratos</h3>
      <p>Para cada contrato, o sistema procura lançamentos que já existem (mesmo nome, mesmo mês e valor parecido) e cria só as parcelas futuras que faltam. Nada é apagado e os valores dos lançamentos existentes não mudam.</p>
      <table><thead><tr><th></th><th>Contrato</th><th>Período</th><th>Vincular existentes</th><th>Criar futuras</th><th>Passadas sem registro</th></tr></thead><tbody>${plans.map((p, k) => {
        const useful = count(p, 'vincular') + count(p, 'criar') > 0;
        return `<tr><td><input type="checkbox" data-plan="${k}" ${useful ? 'checked' : 'disabled'} aria-label="Incluir contrato ${safe(p.c.id)}"></td><td><b>${safe(p.c.debito)}</b><br><small>${safe(p.c.banco || '')} · ${p.c.n}x de ${money(p.c.valor / p.c.n)}</small></td><td>${brDate(p.c.primeira)} a ${brDate(p.c.ultima)}</td><td>${count(p, 'vincular')}</td><td>${count(p, 'criar')}</td><td>${count(p, 'sem')}</td></tr>`;
      }).join('')}</tbody></table>
      <details><summary>Ver lançamentos que serão vinculados</summary>${plans.map(p => p.items.filter(x => x.acao === 'vincular').map(x => `<p><small>${safe(p.c.debito)} ${x.i + 1}/${p.c.n} ← ${safe(x.r.descricao)} · ${brDate(x.r.vencimento)} · ${money(x.r.valor)}${x.r.pagamento ? ' · pago' : ''}</small></p>`).join('')).join('') || '<p class="muted">Nenhum lançamento existente encontrado.</p>'}</details>
      <p><small>"Passadas sem registro" são parcelas com vencimento já passado e sem lançamento correspondente. Elas não são criadas e ficam fora das contas a pagar. Se você editar o contrato depois, o sistema recalcula o cronograma e pode recriá-las como em aberto.</small></p>
      <p id="linkMsg" role="status"></p>
      <div class="actions"><button class="primary" type="button" id="linkOK">Vincular selecionados</button> <button type="button" id="linkCancel">Cancelar</button></div>`;
    $('linkCancel').onclick = () => linkDlg.close();
    $('linkOK').onclick = async () => {
      const chosen = [...linkDlg.querySelectorAll('[data-plan]:checked')].map(x => plans[Number(x.dataset.plan)]);
      if (!chosen.length) { $('linkMsg').textContent = 'Selecione ao menos um contrato.'; return; }
      $('linkOK').disabled = true;
      const ok = await commit(() => {
        for (const p of chosen) {
          const fresh = planContract(p.c); // recalcula sobre os dados atuais
          for (const x of fresh) {
            if (x.acao === 'vincular') Object.assign(x.r, {contratoId: String(p.c.id), parcela: x.i + 1, parcelaTotal: p.c.n, grupo: x.r.grupo || contractGroup(p.c.id)});
            if (x.acao === 'criar') dados.push(contractInstallment(p.c, x.i, x.cents));
          }
        }
      });
      $('linkOK').disabled = false;
      if (ok) { linkDlg.close(); renderCredits(); }
    };
    linkDlg.showModal();
  }
  const baseRenderCredits = renderCredits;
  renderCredits = function () { baseRenderCredits(); drawLinkBox(); };
  const baseRender = render;
  render = function () { baseRender(); drawLinkBox(); };
  /* ---------- 4. Pagamento dos contratos: mês atual e próximos 3 meses ----------
     Só soma as parcelas já existentes por mês de vencimento. Contrato sem parcelas
     vinculadas entra pela parcela média (valor / n) e é marcado como estimado.
     Um lançamento pode ser marcado como pagamento conjunto de vários contratos
     (campo pagaContratos = "id1,id2"): as parcelas estimadas desses contratos no
     mês do lançamento passam a contar como pagas quando ele tem baixa. */
  const payBox = el('div', {id: 'contractPay', className: 'panel'});
  const tabsBar = $('credito').querySelector('.executive-tabs');
  if (tabsBar) tabsBar.after(payBox); else $('contracts').closest('.panel').before(payBox);

  const cName = c => c.debito || c.banco || 'Contrato ' + c.id;
  const isLinked = c => dados.some(r => String(r.contratoId || '') === String(c.id));
  const estimatedIn = k => creditos.filter(c => c && !isLinked(c) && validDate(c.primeira) && validDate(c.ultima) && Number(c.n) > 0 && monthKey(c.primeira) <= k && k <= monthKey(c.ultima));
  const jointIds = r => String(r.pagaContratos || '').split(',').filter(Boolean);
  const jointIn = k => dados.filter(r => r.pagaContratos && monthKey(r.vencimento) === k);

  function contractMonth(k) {
    let total = 0, paid = 0, estimado = false;
    const encerram = [], joint = jointIn(k), covered = new Map();
    for (const r of joint) for (const id of jointIds(r)) covered.set(id, r);
    for (const c of creditos) {
      if (!c) continue;
      const rows = dados.filter(r => String(r.contratoId || '') === String(c.id));
      if (rows.length) {
        const mes = rows.filter(r => monthKey(r.vencimento) === k);
        total += sum(mes); paid += sum(mes.filter(r => r.pagamento));
        const last = rows.map(r => monthKey(r.vencimento)).sort().pop();
        if (mes.length && last === k) encerram.push(cName(c));
      }
    }
    for (const c of estimatedIn(k)) {
      const v = Number(c.valor) / Number(c.n), r = covered.get(String(c.id));
      total += v;
      if (r) { if (r.pagamento) paid += v; } else estimado = true;
      if (monthKey(c.ultima) === k) encerram.push(cName(c));
    }
    return {k, total, paid, open: Math.max(0, total - paid), estimado, encerram, joint, semVinculo: estimatedIn(k).filter(c => !covered.has(String(c.id)))};
  }
  const short = k => new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, 1).toLocaleDateString('pt-BR', {month: 'short'}).replace('.', '');
  function drawContractPay() {
    const meses = [0, 1, 2, 3].map(n => contractMonth(startMonth(n))), [atual, ...prox] = meses;
    if (!meses.some(m => m.total > 0)) { payBox.hidden = true; return; }
    payBox.hidden = false;
    const max = Math.max(...meses.map(m => m.total), 1), pct = atual.total ? Math.round(atual.paid / atual.total * 100) : 0;
    const queda = atual.total - prox[2].total, quedaPct = atual.total ? Math.round(queda / atual.total * 100) : 0;
    const delta = m => {
      const d = m.total - atual.total;
      if (Math.abs(d) < 0.005) return '<span class="cp-delta">igual</span>';
      return `<span class="cp-delta ${d < 0 ? 'down' : 'up'}">${d < 0 ? '▼' : '▲'} ${money(Math.abs(d))}</span>`;
    };
    const fins = meses.flatMap(m => m.encerram.map(n => `${safe(n)} (${short(m.k)})`));
    const jointLine = atual.joint.map(r => `<span class="cp-joint">Pagamento conjunto: <b>${safe(r.descricao)}</b> · ${money(Number(r.valor))} · ${r.pagamento ? 'pago em ' + brDate(r.pagamento) : 'em aberto'} <button type="button" class="cp-link" data-unjoint="${safe(r.id)}">Desfazer</button></span>`).join('');
    const pend = meses.some(m => m.semVinculo.length);
    payBox.innerHTML = `
      <div class="cp-head"><h3>Pagamento dos contratos</h3>${meses.some(m => m.estimado) ? '<span class="muted">inclui estimativa de contratos sem parcelas vinculadas</span>' : ''}</div>
      <div class="cp-grid">
        <div class="cp-now">
          <span class="muted">${safe(monthLabel(atual.k).replace(/^./, c => c.toUpperCase()))}</span>
          <strong class="cp-total">${money(atual.total)}</strong>
          <div class="cp-bar" role="img" aria-label="${pct}% pago"><i style="width:${pct}%"></i></div>
          <div class="cp-split"><span class="ok">${money(atual.paid)} pago</span><span class="${atual.open ? 'warn' : 'ok'}">${money(atual.open)} a pagar</span></div>
        </div>
        <div class="cp-next">
          ${meses.map((m, i) => `<div class="cp-col${i ? '' : ' cur'}"><div class="cp-track"><i style="height:${Math.round(m.total / max * 100)}%"></i></div><span class="cp-m">${short(m.k)}</span><span class="cp-v">${money(m.total)}</span>${i ? delta(m) : '<span class="cp-delta">atual</span>'}</div>`).join('')}
        </div>
      </div>
      ${jointLine || pend ? `<div class="cp-joints">${jointLine}${pend ? '<button type="button" id="cpJointBtn">Informar pagamento conjunto</button>' : ''}</div>` : ''}
      <p class="cp-foot">${queda > 0.005 ? `Em 3 meses a parcela mensal cai <b>${money(queda)}</b> (${quedaPct}%).` : queda < -0.005 ? `Em 3 meses a parcela mensal sobe <b>${money(-queda)}</b>.` : 'Nos próximos 3 meses a parcela mensal fica igual.'}${fins.length ? ' Última parcela: ' + fins.join(', ') + '.' : ''}</p>`;
    const jb = payBox.querySelector('#cpJointBtn'); if (jb) jb.onclick = () => openJoint(meses.find(m => m.semVinculo.length).k);
    payBox.querySelectorAll('[data-unjoint]').forEach(b => b.onclick = async () => {
      const id = b.dataset.unjoint;
      if (!confirm('Desfazer o vínculo deste lançamento com os contratos? O lançamento não é alterado de outra forma.')) return;
      await commit(() => { const r = dados.find(x => x.id === id); if (r) delete r.pagaContratos; });
    });
  }

  /* Diálogo: escolher o lançamento que paga vários contratos de uma vez. */
  const jdlg = el('dialog', {id: 'jointDialog'});
  jdlg.innerHTML = `<form id="jointForm"><h3>Pagamento conjunto dos contratos</h3>
    <p class="muted">Use quando um único débito paga as parcelas de vários contratos. O lançamento não muda de valor nem de data; só passa a contar como pagamento desses contratos no quadro.</p>
    <label for="jointMonth">Mês</label><select id="jointMonth"></select>
    <label for="jointRec">Lançamento que pagou</label><select id="jointRec" required></select>
    <fieldset id="jointList"><legend>Contratos pagos por ele</legend></fieldset>
    <p id="jointSum" class="muted"></p>
    <label class="cp-check" id="jointRepeatRow"><input type="checkbox" id="jointRepeat" checked> Aplicar também aos meses seguintes deste lançamento recorrente</label>
    <div class="actions"><button class="primary" type="submit">Vincular pagamento</button> <button type="button" id="jointCancel">Cancelar</button></div></form>`;
  document.body.append(jdlg);
  const jm = jdlg.querySelector('#jointMonth'), jr = jdlg.querySelector('#jointRec'), jl = jdlg.querySelector('#jointList'), js = jdlg.querySelector('#jointSum'), jRepRow = jdlg.querySelector('#jointRepeatRow');
  jdlg.querySelector('#jointCancel').onclick = () => jdlg.close();

  function fillJoint() {
    const k = jm.value, contracts = estimatedIn(k), est = contracts.reduce((s, c) => s + Number(c.valor) / Number(c.n), 0);
    const cands = dados.filter(r => ['Despesa', 'Pagamento de empréstimo'].includes(r.tipo) && !r.contratoId && monthKey(r.vencimento) === k)
      .sort((a, b) => Math.abs(Number(a.valor) - est) - Math.abs(Number(b.valor) - est));
    jr.innerHTML = cands.length ? cands.map(r => `<option value="${safe(r.id)}">${safe(r.descricao)} · ${money(Number(r.valor))} · venc. ${brDate(r.vencimento)}${r.pagamento ? ' · pago' : ''}</option>`).join('') : '<option value="">Nenhuma despesa neste mês</option>';
    jl.innerHTML = '<legend>Contratos pagos por ele</legend>' + contracts.map(c => `<label class="cp-check"><input type="checkbox" value="${safe(c.id)}" checked> ${safe(cName(c))} · ${money(Number(c.valor) / Number(c.n))}</label>`).join('');
    updJoint();
  }
  function updJoint() {
    const r = dados.find(x => x.id === jr.value), ids = [...jl.querySelectorAll('input:checked')].map(i => i.value);
    const s = creditos.filter(c => ids.includes(String(c.id))).reduce((t, c) => t + Number(c.valor) / Number(c.n), 0);
    js.textContent = r ? `Parcelas marcadas: ${money(s)} · lançamento: ${money(Number(r.valor))}${Math.abs(s - Number(r.valor)) > 0.01 ? ' (valores diferentes; confira)' : ' (valores iguais)'}` : '';
    jRepRow.hidden = !(r && r.grupo);
  }
  jm.onchange = fillJoint; jr.onchange = updJoint; jl.onchange = updJoint;
  function openJoint(k) {
    jm.innerHTML = [0, 1, 2, 3].map(n => startMonth(n)).map(m => `<option value="${m}">${safe(monthLabel(m))}</option>`).join('');
    jm.value = k; fillJoint(); jdlg.showModal();
  }
  jdlg.querySelector('#jointForm').onsubmit = async e => {
    e.preventDefault();
    const id = jr.value, ids = [...jl.querySelectorAll('input:checked')].map(i => i.value);
    if (!id) return alert('Escolha o lançamento que pagou os contratos.');
    if (!ids.length) return alert('Marque pelo menos um contrato.');
    const base = dados.find(x => x.id === id); if (!base) return;
    const repeat = base.grupo && jdlg.querySelector('#jointRepeat').checked, from = monthKey(base.vencimento);
    const ok = await commit(() => {
      for (const r of dados) {
        if (r.id === id || (repeat && r.grupo === base.grupo && monthKey(r.vencimento) > from)) r.pagaContratos = ids.join(',');
      }
    });
    if (ok) jdlg.close();
  };

  const baseCredits2 = renderCredits;
  renderCredits = function () { baseCredits2(); drawContractPay(); };
  const baseRender2 = render;
  render = function () { baseRender2(); drawContractPay(); };

  // Se os dados já carregaram antes deste arquivo, desenha agora.
  if (revision !== null) { drawInvoices(); drawLinkBox(); drawContractPay(); }
})();

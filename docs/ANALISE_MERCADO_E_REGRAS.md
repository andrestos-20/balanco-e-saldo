# Leitura geral, mercado, regras e isolamento — 28/12/2026

## 1. Leitura geral

O sistema é forte em **controle de compromissos** (o que vence, o que já foi pago, parcelas, contratos, faturas) e fraco em **visão de patrimônio** (saldo de cada conta, orçamento por categoria, metas). É uma caderneta de contas a pagar muito bem feita, que cresceu para gestão financeira.

| Pontos fortes | Pontos fracos |
|---|---|
| Regras de parcelamento e contratos corretas em centavos | Sem saldo por conta bancária (não dá para conciliar com o extrato) |
| Fatura do cartão calculada pelo ciclo (fechamento/vencimento) | Sem orçamento mensal por categoria |
| Leitura automática de comprovantes (PDF, imagem, XML de NF-e) | Sem lançamentos recorrentes sem fim (salário, aluguel) |
| Simulador de compra, espera de 48 h e desafio de controle | Sem transferência entre contas próprias |
| Conta conjunta com segurança no banco (RLS) | Pagar uma fatura exige dar baixa em cada compra |
| Backup completo com comprovantes, sem depender do serviço | Página inicial de 13 MB; sem app instalável (PWA) |

## 2. Comparação com o mercado

| Recurso | Este sistema | Mobills / Organizze (BR) | Monarch / YNAB (EUA) |
|---|---|---|---|
| Lançamentos, categorias e relatórios | ✓ | ✓ | ✓ |
| Cartão com fatura e parcelas | ✓ (ciclo calculado) | ✓ | parcial (EUA não usa parcelado) |
| Contratos de empréstimo com cronograma | ✓ | parcial | parcial |
| Leitura de comprovante (OCR) | ✓ | — | — |
| Simulador de compra e espera de 48 h | ✓ | — | — |
| Sincronização bancária automática | — | ✓ no plano pago (Open Finance) | ✓ |
| Saldo por conta e patrimônio | — | ✓ | ✓ |
| Orçamento por categoria | — (só teto global de cartões) | ✓ | ✓ (base do YNAB) |
| Recorrência automática | — | ✓ | ✓ |
| Uso a dois | ✓ convite e mesmos dados | não encontrei carteira compartilhada nativa documentada | ✓ (Monarch e YNAB incluem o parceiro na assinatura) |
| "Meu / seu / nosso" por lançamento | parcial (campo Responsável) | — | ✓ (Monarch) |
| App de celular | site responsivo | ✓ | ✓ |
| Custo | grátis (Supabase e Cloudflare no plano gratuito) | plano grátis limitado; recursos avançados pagos | assinatura (~US$ 100/ano) |

Fontes consultadas: [Mobills, finanças compartilhadas](https://www.mobills.com.br/blog/educacao-financeira/financas-compartilhadas/), [Mobills, apps de controle financeiro 2026](https://www.mobills.com.br/blog/apps-de-controle-financeiro/), [Tecnoblog, comunidade](https://tecnoblog.net/comunidade/t/app-gerenciamento-financeiro/6032.md), [Origin, apps para casais 2026](https://useorigin.com/resources/blog/best-joint-budgeting-apps-for-couples-in-2026), [Finder, apps para casais](https://www.finder.com/budgeting/budgeting-apps-for-couples), [NerdWallet, melhores apps 2026](https://www.nerdwallet.com/finance/learn/best-budget-apps). Preços e recursos mudam: confira nos sites oficiais.

**Leitura:** o diferencial deste sistema é o controle de dívidas e cartões em estilo brasileiro, a privacidade (dados só seus, sem agregador bancário) e o custo zero. O que falta para competir no dia a dia são saldo por conta, orçamento por categoria e recorrência. Sincronização bancária via Open Finance exige empresa regulada ou agregador pago; não é viável para um projeto pessoal.

## 3. As regras fazem sentido?

| # | Regra atual | Avaliação | Sugestão |
|---|---|---|---|
| R1 | Posição do Mês pela data do pagamento; em aberto pelo vencimento | ✓ Correto (regime de caixa, o padrão dos apps) | Manter |
| R2 | Resultado do mês sem investimentos | ✓ Faz sentido como "quanto sobrou para guardar" | Mostrar "Investido no mês" ao lado, para não esconder o aporte |
| R3 | **Empréstimo recebido conta como receita** | ⚠ Infla o resultado: pegar R$ 10 mil emprestados aparece como "sobra" de R$ 10 mil | Tratar como entrada de financiamento, fora do resultado (ou em linha separada) |
| R4 | Pagamento de empréstimo conta como despesa | ✓ Aceitável em regime de caixa | Manter (coerente com R3 corrigido) |
| R5 | Compras de cartão entram pelo vencimento da fatura | ✓ Correto (é quando o dinheiro sai) | Manter |
| R6 | Compra **no dia do fechamento** entra na fatura atual | ⚠ Na maioria dos cartões, compras no dia do fechamento já vão para a fatura seguinte | Conferir com seus cartões; se for o caso, trocar `≤` por `<` |
| R7 | Pagar a fatura = dar baixa em cada compra | ⚠ Trabalhoso e propenso a erro | Botão "Pagar fatura" que baixa todas as compras daquele vencimento de uma vez |
| R8 | Utilização do limite inclui parcelas futuras | ✓ Correto (o banco bloqueia o limite das parcelas) | Manter |
| R9 | Quinzena pela data de pagamento | ✓ Conforme o requisito | Manter |
| R10 | Estorno como despesa negativa | ✓ Funciona | Manter |
| R11 | Contas fixas cadastradas como "parcelas" | ⚠ Gambiarra para recorrência | Criar recorrência mensal sem fim definido |
| R12 | Contratos antigos sem parcelas vinculadas | ⚠ Contratos não aparecem como contas a pagar | Vincular com prévia antes de gravar |
| R13 | Gráfico de evolução: "Despesas pagas" inclui investimentos | ⚠ Contradiz o card "Saldo realizado" | Separar investimentos na barra |

## 4. Uso por outras pessoas: isolamento dos dados

**Teste feito no banco em produção (28/12/2026):** simulei um usuário estranho autenticado e tentei ler e alterar os dados. Resultado: 0 linhas de dados, 0 comprovantes, 0 convites visíveis, 0 registros alteráveis. Visitantes sem login não têm acesso a nenhuma tabela ou função.

**Conclusão: hoje, outras pessoas podem criar conta e usar o sistema sem ver os dados umas das outras.** A separação é feita pelo próprio banco (RLS), não só escondendo telas.

Condições para continuar seguro:
1. **Manter "Confirm email" ligado no Supabase Auth.** O convite da conta conjunta vale para o e-mail convidado e exige e-mail confirmado. Se a confirmação for desligada, alguém poderia criar conta com o e-mail convidado antes da pessoa certa e aceitar o convite. Hoje está ligada.
2. Ativar a proteção contra senhas vazadas (está desligada).
3. Antes de abrir para outras pessoas: recuperação de senha, política de privacidade (LGPD), opção de excluir a própria conta e limite de uso por pessoa (o plano gratuito do Supabase tem cotas).
4. Cada casal continua limitado a um titular e um membro.

## 5. Novo design (branch `redesign-minimalista`)

Tema "Caderneta": papel branco frio, texto em tinta azul-marinho, um único destaque em azul caneta; verde para o que entrou ou foi pago, âmbar para pendente, vermelho para atrasado. Números na fonte Bahnschrift (já vem no Windows), com algarismos alinhados. Indicadores numa faixa única de extrato, tabelas no estilo livro-caixa, abas internas como controle segmentado, login com uma folha pautada.

- Arquivo `theme.css` carregado por último; **nenhuma regra ou cálculo alterado**.
- Modo demonstração (`?demo`) com dados fictícios, só no navegador, para testar e para o portfólio.
- Testado: desktop e celular, login, registro de pagamento (gravação, quinzena e indicadores recalculados), sem erros no console.
- Ainda não publicado na Cloudflare.

## 6. Marca (decisão de 28/12/2026)

- **Nome oficial: Balanço & Saldo.** As iniciais BS remetem aos dois termos de fechamento de contas.
- **Logo:** `logo.svg`, monograma BS branco sobre azul-marinho `#1b2540`, com sublinhado duplo em `#7f97f0` (o traço contábil do saldo final). Também é o favicon.
- Aplicado no título da aba, no menu lateral (com a linha "Gestão financeira"), no topo (celular ou menu fechado) e na tela de login.
- Alternativas consideradas e descartadas: Base Sólida, Bens & Saldos.

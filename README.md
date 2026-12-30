<p align="center"><img src="logo.svg" width="72" alt="Logo Balanço & Saldo"></p>

# Balanço & Saldo

Gestão financeira pessoal e de casal: contas a pagar, receitas, cartões de crédito, contratos de empréstimo e planejamento de compras, numa única página web.

O app foi feito para uso real da minha família e roda em produção. Este repositório contém o código-fonte **sem nenhum dado pessoal**. Para ver funcionando, abra o modo demonstração, que usa dados fictícios gerados no navegador.

## Como ver a demonstração

1. Baixe ou clone o repositório.
2. Sirva a pasta com qualquer servidor estático, por exemplo `npx serve .` ou `python -m http.server`.
3. Abra `http://localhost:<porta>/?demo`.

No modo demonstração nada é enviado para a internet: os dados ficam no `localStorage` do navegador e o botão "Restaurar dados" recria o exemplo.

## Funcionalidades

- **Posição do mês:** receitas recebidas, despesas pagas, resultado (sem contar empréstimos recebidos, que aparecem à parte) e o que falta pagar até o fim do mês.
- **Evolução financeira:** comparação entre meses, despesas por categoria e por quinzena.
- **Lançamentos:** despesas, receitas, investimentos, empréstimos, parcelas e lançamentos mensais recorrentes, com baixa de pagamento.
- **Cartões de crédito:** cálculo do ciclo de fatura (fechamento e vencimento), pagamento da fatura inteira em um clique e limite comprometido com parcelas futuras.
- **Contratos de crédito:** financiamentos e empréstimos com geração de parcelas, vínculo de lançamentos já existentes (com prévia), resumo do pagamento do mês com a queda prevista nos próximos 3 meses e pagamento conjunto (um débito que quita vários contratos).
- **Planejamento de crédito:** simulador de compra e lista de desejos com espera de 48 horas.
- **Comprovantes:** anexos com leitura automática de PDF e imagem (OCR) no próprio navegador.
- **Conta conjunta:** convite por e-mail confirmado para o casal compartilhar os mesmos dados.
- **Backup:** exportação e importação em JSON e CSV.
- **Acesso:** cadastro com confirmação de e-mail, recuperação de senha e mensagens em português.

## Arquitetura

| Camada | Tecnologia |
|---|---|
| Interface | HTML, CSS e JavaScript puros, sem framework e sem etapa de build |
| Bibliotecas embutidas | JSZip, PDF.js e Tesseract.js (OCR em português) |
| Autenticação | Supabase Auth via REST (e-mail e senha) |
| Dados | PostgreSQL no Supabase: um documento JSONB por titular, com controle de concorrência otimista por revisão |
| Arquivos | Supabase Storage em bucket privado, separado por usuário |
| Hospedagem | Cloudflare Pages |

### Segurança e isolamento de dados

A separação entre usuários é feita **no banco**, não na interface:

- Row Level Security em todas as tabelas: cada usuário só lê e grava as próprias linhas.
- A conta conjunta usa funções `SECURITY DEFINER` com `search_path` vazio, e o convite só vale para um e-mail confirmado.
- O Storage segue a mesma regra, com pastas por titular.
- O frontend usa apenas a chave pública do Supabase. Nenhuma credencial administrativa fica no código.

O esquema completo está em [`supabase/migrations`](supabase/migrations).

## Como rodar com o seu próprio banco

1. Crie um projeto no [Supabase](https://supabase.com) e aplique as migrações de `supabase/migrations`, em ordem.
2. Copie `cloud-config.example.js` para `cloud-config.js` e preencha a URL do projeto e a chave pública.
3. Publique a pasta em qualquer hospedagem estática.

O `cloud-config.js` está no `.gitignore` e nunca deve ser versionado.

## Documentação

- [Análise de mercado e revisão das regras de cálculo](docs/ANALISE_MERCADO_E_REGRAS.md)
- [E-mails e configurações de autenticação](docs/EMAILS_E_AUTENTICACAO.md)

## Estrutura

```
index.html                 app completo (interface, regras e bibliotecas embutidas)
cloud-adapter.js           login, sincronização e conta conjunta com o Supabase
demo-adapter.js            modo demonstração com dados fictícios (?demo)
recursos.js                pagar fatura, lançamentos recorrentes, vínculo e resumo de contratos
theme.css                  tema visual
logo.svg                   marca
cloud-config.example.js    modelo de configuração
supabase/migrations/       esquema, políticas e funções do banco
```

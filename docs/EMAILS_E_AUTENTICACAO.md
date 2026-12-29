# E-mails e configurações de autenticação (Supabase)

Ajustes feitos no painel do Supabase, em **Authentication**. Nenhum deles altera dados.

## 1. Endereços do site

**Authentication › URL Configuration**

| Campo | Valor |
|---|---|
| Site URL | `https://SEU-SITE.pages.dev` |
| Redirect URLs | `https://SEU-SITE.pages.dev/**` |

Sem isso, o link do e-mail pode voltar para `localhost` ou ser recusado.

## 2. Força da senha

**Authentication › Sign In / Providers › Email**

| Campo | Valor |
|---|---|
| Minimum password length | `8` |
| Password requirements | `Lowercase, uppercase letters and digits` (ou ao menos letras e números) |
| Confirm email | **ligado** (a conta conjunta depende disso) |

A proteção contra senhas vazadas ("Prevent use of leaked passwords") só existe no plano Pro do Supabase.

## 3. Provedor de e-mail (SMTP)

O serviço de e-mail padrão do Supabase **só entrega para membros da organização no Supabase**, tem limite baixo por hora e serve apenas para testes. Para a confirmação de conta e a recuperação de senha chegarem a qualquer pessoa, configure um SMTP próprio em **Authentication › Emails › SMTP Settings**.

Opções com plano gratuito: Resend, Brevo, Amazon SES. Use como remetente um nome como `Balanço & Saldo`.

## 4. Modelos de e-mail em português

**Authentication › Emails › Templates**. Cole o assunto e o corpo de cada modelo.

### Confirm signup

Assunto: `Confirme sua conta no Balanço & Saldo`

```html
<div style="font-family:Segoe UI,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#1b2540">
  <div style="display:inline-block;background:#1b2540;color:#fff;font-weight:700;font-size:18px;padding:8px 10px;border-radius:9px;border-bottom:4px double #7f97f0">BS</div>
  <h1 style="font-size:22px;margin:24px 0 8px">Confirme seu e-mail</h1>
  <p style="color:#5a6580;line-height:1.55">Recebemos o cadastro da sua conta no Balanço &amp; Saldo. Para ativá-la, confirme que este e-mail é seu.</p>
  <p style="margin:28px 0"><a href="{{ .ConfirmationURL }}" style="background:#2345c7;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">Confirmar e-mail</a></p>
  <p style="color:#8a93a8;font-size:13px;line-height:1.5">Se você não criou esta conta, ignore esta mensagem.</p>
</div>
```

### Reset password

Assunto: `Crie uma nova senha no Balanço & Saldo`

```html
<div style="font-family:Segoe UI,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#1b2540">
  <div style="display:inline-block;background:#1b2540;color:#fff;font-weight:700;font-size:18px;padding:8px 10px;border-radius:9px;border-bottom:4px double #7f97f0">BS</div>
  <h1 style="font-size:22px;margin:24px 0 8px">Nova senha</h1>
  <p style="color:#5a6580;line-height:1.55">Recebemos um pedido para trocar a senha da sua conta no Balanço &amp; Saldo. O link vale por 1 hora e só pode ser usado uma vez.</p>
  <p style="margin:28px 0"><a href="{{ .ConfirmationURL }}" style="background:#2345c7;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">Criar nova senha</a></p>
  <p style="color:#8a93a8;font-size:13px;line-height:1.5">Se você não pediu a troca, ignore esta mensagem. Sua senha atual continua valendo.</p>
</div>
```

### Change email address

Assunto: `Confirme seu novo e-mail no Balanço & Saldo`

```html
<div style="font-family:Segoe UI,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#1b2540">
  <div style="display:inline-block;background:#1b2540;color:#fff;font-weight:700;font-size:18px;padding:8px 10px;border-radius:9px;border-bottom:4px double #7f97f0">BS</div>
  <h1 style="font-size:22px;margin:24px 0 8px">Confirme o novo e-mail</h1>
  <p style="color:#5a6580;line-height:1.55">Foi pedida a troca do e-mail da sua conta de {{ .Email }} para {{ .NewEmail }}.</p>
  <p style="margin:28px 0"><a href="{{ .ConfirmationURL }}" style="background:#2345c7;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">Confirmar novo e-mail</a></p>
  <p style="color:#8a93a8;font-size:13px;line-height:1.5">Se você não pediu esta troca, ignore esta mensagem.</p>
</div>
```

## Como o site trata os links

- **Confirmação de conta:** o link volta ao site já com a pessoa conectada.
- **Recuperação de senha:** o link abre a tela "Nova senha". A senha nova precisa ter 8 caracteres, com letras e números.
- **Link vencido ou já usado:** a tela de entrada mostra "Este link expirou ou já foi usado. Peça um novo."
- O token do link é conferido no servidor antes de virar sessão e é apagado da barra de endereço.

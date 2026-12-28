(() => {
  const cfg = window.FINANCEIRO_CLOUD_CONFIG || {};
  const bucket = 'financeiro-comprovantes';
  const sessionKey = 'financeiro_supabase_session_v1';
  let activeUser = null;
  let loginWaiter = null;
  const configReady = () => /^https:\/\//.test(cfg.supabaseUrl || '') && !!cfg.supabaseAnonKey && !String(cfg.supabaseUrl).includes('COLE_AQUI');
  const json = value => new Response(JSON.stringify(value), {status:200, headers:{'Content-Type':'application/json'}});
  const readSession = () => { try { return JSON.parse(localStorage.getItem(sessionKey) || 'null'); } catch { return null; } };
  const saveSession = value => { localStorage.setItem(sessionKey, JSON.stringify(value)); activeUser = value?.user || null; };
  async function authRequest(path, body) {
    const r = await fetch(cfg.supabaseUrl + '/auth/v1/' + path, {
      method:'POST', headers:{'Content-Type':'application/json','apikey':cfg.supabaseAnonKey}, body:JSON.stringify(body)
    });
    const data = await r.json().catch(()=>({}));
    if (!r.ok) throw new Error(data.msg || data.message || data.error_description || data.error || 'Falha na autenticação.');
    return data;
  }
  async function currentSession() {
    let s = readSession();
    if (!s?.access_token || !s?.refresh_token) return null;
    if (Number(s.expires_at || 0) * 1000 < Date.now() + 45000) {
      try {
        const fresh = await authRequest('token?grant_type=refresh_token', {refresh_token:s.refresh_token});
        s = {...fresh, expires_at:Math.floor(Date.now()/1000) + Number(fresh.expires_in || 3600)};
        saveSession(s);
      } catch { localStorage.removeItem(sessionKey); activeUser=null; return null; }
    }
    activeUser = s.user || null;
    return s;
  }
  async function apiFetch(path, options={}) {
    const s = await currentSession();
    if (!s) throw new Error('Sua sessão expirou. Entre novamente.');
    return fetch(cfg.supabaseUrl + path, {
      ...options,
      headers:{apikey:cfg.supabaseAnonKey, Authorization:'Bearer '+s.access_token, ...(options.headers||{})},
      cache:'no-store'
    });
  }
  function loginDialog() {
    let dlg = document.getElementById('cloudLogin');
    if (dlg) return dlg;
    dlg = document.createElement('dialog'); dlg.id='cloudLogin';
    dlg.setAttribute('aria-labelledby','loginTitle');
    dlg.innerHTML = `<div class="entry-layout"><section class="entry-intro"><span class="entry-brand"><img src="logo.svg" alt="" width="30" height="30">Balanço &amp; Saldo</span><h2>Seu mês em perspectiva.</h2><p>Acompanhe o que entrou, o que falta pagar e os planos que vocês querem realizar juntos.</p><div class="entry-art" aria-hidden="true"></div></section>
    <form id="cloudLoginForm"><h2 id="loginTitle">Entrar</h2><p>Use seu e-mail para acessar sua conta.</p>
    <label for="cloudEmail">E-mail</label><input id="cloudEmail" type="email" autocomplete="username" required>
    <label for="cloudPassword">Senha</label><input id="cloudPassword" type="password" autocomplete="current-password" minlength="6" required>
    <p id="cloudLoginMsg" role="status"></p><button id="cloudSignIn" class="primary" type="submit">Entrar</button><button id="cloudSignUp" type="button">Criar conta</button></form></div>`;
    const style=document.createElement('style');style.textContent=`
    #cloudLogin{padding:0;width:min(780px,94vw);max-height:94dvh;border:1px solid #35525b;border-radius:22px;background:#101d2b;color:#eff7fa}
    #cloudLogin::backdrop{background:#08111bf5} .entry-layout{display:grid;grid-template-columns:.9fr 1fr}
    .entry-intro{position:relative;overflow:hidden;padding:34px;background:linear-gradient(145deg,#19423e,#102e38);min-width:0}.entry-brand{color:#a9f3db;font-weight:650}.entry-intro h2{margin:46px 0 12px;font-size:32px;line-height:1.09;letter-spacing:-.04em}.entry-intro p,#cloudLoginForm p{color:#bfced5;line-height:1.55}
    .entry-art{height:70px;margin-top:26px;background:repeating-linear-gradient(145deg,transparent 0 14px,#85eadb44 15px,transparent 17px);border-radius:50%}
    #cloudLoginForm{padding:32px;display:flex;flex-direction:column;gap:6px}#cloudLoginForm h2{font-size:23px;margin:0}#cloudLoginForm label{margin:6px 0 0}#cloudLoginForm button{min-height:42px}#cloudLoginMsg:empty{margin:5px}#cloudLoginForm #cloudLoginMsg{color:#a5f0da}
    .joint-dialog button{margin:4px 6px 4px 0}@media(max-width:620px){.entry-layout{grid-template-columns:1fr}.entry-intro{padding:18px 24px}.entry-intro h2,.entry-intro p,.entry-art{display:none}#cloudLoginForm{padding:24px}}`;
    document.head.append(style);
    dlg.addEventListener('cancel',e=>e.preventDefault());
    document.body.append(dlg);
    const form=dlg.querySelector('#cloudLoginForm'), msg=dlg.querySelector('#cloudLoginMsg');
    form.addEventListener('submit',async e=>{
      e.preventDefault(); const btn=dlg.querySelector('#cloudSignIn'); btn.disabled=true; msg.textContent='Conectando…';
      try { const data=await authRequest('token?grant_type=password',{email:dlg.querySelector('#cloudEmail').value.trim(),password:dlg.querySelector('#cloudPassword').value});
        saveSession({...data,expires_at:Math.floor(Date.now()/1000)+Number(data.expires_in||3600)}); dlg.close(); if(loginWaiter){loginWaiter(true);loginWaiter=null;}
      } catch(err){msg.textContent=err.message;} finally{btn.disabled=false;}
    });
    dlg.querySelector('#cloudSignUp').addEventListener('click',async()=>{
      const email=dlg.querySelector('#cloudEmail').value.trim(),password=dlg.querySelector('#cloudPassword').value,btn=dlg.querySelector('#cloudSignUp');
      if(!email||password.length<6){msg.textContent='Informe o e-mail e uma senha com pelo menos 6 caracteres.';return;}
      btn.disabled=true;msg.textContent='Criando conta…';
      try { const data=await authRequest('signup',{email,password});
        if(data.access_token){saveSession({...data,expires_at:Math.floor(Date.now()/1000)+Number(data.expires_in||3600)});dlg.close();if(loginWaiter){loginWaiter(true);loginWaiter=null;}}
        else msg.textContent='Conta criada. Confirme o e-mail recebido e depois entre aqui.';
      } catch(err){msg.textContent=err.message;} finally{btn.disabled=false;}
    });
    return dlg;
  }
  async function ensureSignedIn() {
    if(!configReady()){const n=document.getElementById('dbNotice');if(n)n.textContent='Configure o Supabase em cloud-config.js antes de entrar.';return false;}
    const s=await currentSession(); if(s){activeUser=s.user; addAccountControls(); return true;}
    document.querySelector('main')?.setAttribute('inert','');document.getElementById('nav')?.setAttribute('inert','');
    const d=loginDialog(); d.showModal();
    return new Promise(resolve=>{loginWaiter=ok=>{if(ok){activeUser=readSession()?.user||null;addAccountControls();resolve(true);}else resolve(false);};});
  }
  let selectedOwner = null;
  const accountKey = () => 'financeiro-conta-' + activeUser.id;
  async function rpc(name, payload = {}) {
    const response = await apiFetch('/rest/v1/rpc/financeiro_' + name, {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)
    });
    const result = await response.json().catch(()=>null);
    if (!response.ok) throw new Error(result?.message || 'Falha ao consultar a conta conjunta.');
    return result;
  }
  function switchAccount(id) {
    sessionStorage.setItem(accountKey(),id);
    location.reload();
  }
  async function jointDialog() {
    const dlg = document.createElement('dialog');
    dlg.className='joint-dialog';
    const title=document.createElement('h2');
    title.textContent='Conta conjunta';
    const close=document.createElement('button');
    close.textContent='Fechar'; close.onclick=()=>dlg.close();
    const body=document.createElement('div'), msg=document.createElement('p');
    msg.setAttribute('role','status');
    dlg.append(title,body,msg,close); document.body.append(dlg);
    dlg.onclose=()=>dlg.remove();dlg.showModal();
    function line(text){const p=document.createElement('p');p.textContent=text;body.append(p)}
    function button(label,fn){
      const b=document.createElement('button');b.textContent=label;body.append(b);
      b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){msg.textContent=e.message}finally{b.disabled=false}};
    }
    async function draw(){
      const rows=await rpc('pares');body.replaceChildren();
      const mine=rows.find(r=>r.titular===activeUser.id);
      const shared=rows.find(r=>r.titular===selectedOwner);
      line('Você está usando '+(selectedOwner===activeUser.id?'sua conta pessoal.':'a conta de '+(shared?.nome||'seu cônjuge')+'.'));
      if(selectedOwner!==activeUser.id)button('Abrir minha conta',()=>switchAccount(activeUser.id));
      if(!mine){
        line('Convide seu cônjuge para ver e editar seus lançamentos, contratos e comprovantes. O convite aparece aqui quando a pessoa entra com o e-mail confirmado.');
        const email=document.createElement('input');email.type='email';email.required=true;email.placeholder='E-mail do cônjuge';email.setAttribute('aria-label',email.placeholder);body.append(email);
        button('Criar convite',async()=>{if(!email.reportValidity())return;await rpc('convidar',{p_email:email.value});await draw()});
      }
      for(const r of rows){
        const own=r.titular===activeUser.id;
        line(own?(r.ativo?'Compartilhada com ':'Convite para ')+r.email:(r.ativo?'Conta compartilhada por ':'Convite de ')+r.nome);
        if(!r.ativo)line('Expira em '+new Date(r.expira).toLocaleDateString('pt-BR'));
        if(!own&&!r.ativo)button('Aceitar e abrir conta',async()=>{await rpc('aceitar',{p_titular:r.titular});switchAccount(r.titular)});
        if(!own&&r.ativo&&selectedOwner!==r.titular)button('Abrir conta conjunta',()=>switchAccount(r.titular));
        button(r.ativo?'Encerrar compartilhamento':own?'Cancelar convite':'Recusar convite',async()=>{
          if(!confirm(r.ativo?'Encerrar o acesso compartilhado? Os dados ficam com o titular.':'Remover este convite?'))return;
          await rpc('desvincular',{p_titular:r.titular});
          if(!own&&selectedOwner===r.titular)switchAccount(activeUser.id);else await draw();
        });
      }
    }
    try{await draw()}catch(e){msg.textContent=e.message}
  }
  function addAccountControls(){
    selectedOwner=sessionStorage.getItem(accountKey())||activeUser.id;
    if(document.getElementById('cloudAccount'))return;
    const nav=document.getElementById('nav');if(!nav)return;
    const wrap=document.createElement('div');wrap.id='cloudAccount';wrap.style.cssText='display:flex;gap:8px;align-items:center;margin:8px 0;color:#b8c6d8;font-size:12px';
    const label=document.createElement('span');label.textContent='☁ '+(activeUser?.email||'Conta conectada');
    const out=document.createElement('button');out.type='button';out.textContent='Sair';out.onclick=()=>{localStorage.removeItem(sessionKey);location.reload()};
    const shared=document.createElement('button');shared.textContent='Conta conjunta';shared.onclick=jointDialog;if(selectedOwner!==activeUser.id)label.textContent+=' · Conta conjunta';wrap.append(label,shared,out);nav.after(wrap);
  }
  async function state(route, options={}) {
    if(route!=='estado')throw new Error('Rota indisponível na versão nuvem.');
    const s=await currentSession();if(!s)throw new Error('Sua sessão expirou. Entre novamente.');
    const userId=selectedOwner||s.user.id;
    if(userId!==s.user.id && (!options.method || options.method==='GET')){
      const pairs=await rpc('pares');
      if(!pairs.some(p=>p.titular===userId && p.ativo)){switchAccount(s.user.id);throw new Error('O acesso compartilhado foi encerrado.');}
    }
    if(!options.method || options.method==='GET'){
      const url='/rest/v1/financeiro_estado?select=revision,state&user_id=eq.'+encodeURIComponent(userId);
      const r=await apiFetch(url);const rows=await r.json().catch(()=>[]);
      if(!r.ok)throw new Error('Não foi possível ler os dados na nuvem. Confira o schema Supabase.');
      if(!rows.length)return json({revisao:0,estado:null});
      const saved = rows[0].state;
      // Backups can carry original receipts. Copy them to this user's private
      // folder before the first save can replace the imported snapshot.
      for (const receipt of saved.arquivos || []) {
        const bytes = Uint8Array.from(atob(receipt.bytes), char => char.charCodeAt(0));
        await file(receipt.id, new Blob([bytes], {type:receipt.type || 'application/octet-stream'}));
      }
      return json({revisao:Number(rows[0].revision),estado:saved});
    }
    const payload=JSON.parse(options.body||'{}'),expected=Number(payload.revisao),next=expected+1;
    let r;
    if(expected===0){
      r=await apiFetch('/rest/v1/financeiro_estado',{method:'POST',headers:{'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({user_id:userId,revision:next,state:payload.estado})});
    } else {
      r=await apiFetch('/rest/v1/financeiro_estado?user_id=eq.'+encodeURIComponent(userId)+'&revision=eq.'+expected,{method:'PATCH',headers:{'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({revision:next,state:payload.estado,updated_at:new Date().toISOString()})});
    }
    const rows=await r.json().catch(()=>[]);
    if(r.status===409||r.status===412||r.ok&&!rows.length)throw new Error('A base mudou em outra sessão. Recarregue a página antes de salvar.');
    if(!r.ok)throw new Error('Não foi possível salvar na nuvem. Confira a conexão e as políticas do banco.');
    return json({revisao:next});
  }
  async function file(id, blob) {
    const s=await currentSession();if(!s)throw new Error('Sua sessão expirou. Entre novamente.');
    const path=encodeURIComponent(selectedOwner||s.user.id)+'/'+encodeURIComponent(id);
    if(blob){
      const r=await apiFetch('/storage/v1/object/'+bucket+'/'+path,{method:'POST',headers:{'Content-Type':blob.type||'application/octet-stream','x-upsert':'true'},body:blob});
      if(!r.ok)throw new Error('Falha ao guardar comprovante na nuvem.');return id;
    }
    const r=await apiFetch('/storage/v1/object/authenticated/'+bucket+'/'+path);
    if(!r.ok)throw new Error('Comprovante não encontrado ou sem acesso.');return r.blob();
  }
  window.FinanceiroCloud={ensureSignedIn,state,file};
})();

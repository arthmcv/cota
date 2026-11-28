// Cota — cliente mínimo do Supabase (Auth + REST), sem bibliotecas externas.
window.CotaAPI = (() => {
  const C = window.COTA_CONFIG || {};
  const U = (C.SUPABASE_URL || '').replace(/\/+$/, '');
  const K = C.SUPABASE_ANON_KEY || '';
  const SK = 'cota-sessao';
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SK)); } catch (e) {}
  const guardar = x => { s = x; try { x ? localStorage.setItem(SK, JSON.stringify(x)) : localStorage.removeItem(SK); } catch (e) {} };

  const ERROS = [
    [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
    [/email not confirmed/i, 'Confirme seu e-mail pelo link que enviamos e depois entre aqui.'],
    [/already registered|already been registered/i, 'Esse e-mail já tem conta. Entre com a senha.'],
    [/password should be at least|weak password/i, 'A senha precisa ter pelo menos 6 caracteres.'],
    [/signups not allowed|signup is disabled/i, 'Novos cadastros estão desativados neste app.'],
    [/rate limit|too many/i, 'Muitas tentativas. Espere um minuto e tente de novo.'],
    [/failed to fetch|network|load failed/i, 'Sem conexão com a internet.']
  ];
  const traduz = m => { for (const [re, t] of ERROS) if (re.test(m || '')) return t; return m || 'Algo deu errado.'; };
  const erro = (j, st) => new Error(traduz(j && (j.error_description || j.msg || j.message || j.error) || ('Erro ' + st)));

  async function chamar(url, opt) {
    let r;
    try { r = await fetch(url, opt); } catch (e) { throw new Error(traduz(e.message)); }
    const txt = await r.text();
    let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = { message: txt }; }
    if (!r.ok) { const e = erro(j, r.status); e.status = r.status; throw e; }
    return j;
  }
  const auth = (path, body) => chamar(U + '/auth/v1/' + path, {
    method: 'POST', headers: { apikey: K, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const sessao = j => ({ access_token: j.access_token, refresh_token: j.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: j.user ? { id: j.user.id, email: j.user.email } : (s && s.user) });

  let renovando = null;
  async function token(forcar) {
    if (!s) throw Object.assign(new Error('Sessão encerrada.'), { status: 401 });
    if (forcar || s.expires_at - 60 < Date.now() / 1000) {
      renovando = renovando || auth('token?grant_type=refresh_token', { refresh_token: s.refresh_token })
        .then(j => guardar(sessao(j)))
        .catch(e => { if (e.status && e.status < 500) guardar(null); throw e; })
        .finally(() => { renovando = null; });
      await renovando;
    }
    return s.access_token;
  }

  async function rest(method, path, body, prefer, tentou) {
    const h = { apikey: K, Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' };
    if (prefer) h.Prefer = prefer;
    try {
      return await chamar(U + '/rest/v1/' + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch (e) {
      if (e.status === 401 && !tentou) { await token(true); return rest(method, path, body, prefer, true); }
      throw e;
    }
  }

  const voltar = () => location.origin + location.pathname;
  // Links dos e-mails (confirmação, convite, recuperação) chegam com a sessão no #hash
  function sessaoDoLink() {
    const h = new URLSearchParams(location.hash.replace(/^#/, ''));
    if (h.get('error_description')) { history.replaceState(null, '', voltar()); return {erro: traduz(h.get('error_description').replace(/\+/g, ' '))}; }
    if (!h.get('access_token')) return null;
    let user = null;
    try { const p = JSON.parse(atob(h.get('access_token').split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); user = {id: p.sub, email: p.email}; } catch (e) {}
    guardar({access_token: h.get('access_token'), refresh_token: h.get('refresh_token'),
      expires_at: +h.get('expires_at') || Math.floor(Date.now() / 1000) + (+h.get('expires_in') || 3600), user});
    history.replaceState(null, '', voltar());
    return {tipo: h.get('type') || 'signup'};
  }

  return {
    configurado: !!(U && K && !/COLE_AQUI/.test(U + K)),
    url: U, chave: K,
    sessao: () => s,
    entrar: async (email, senha) => { guardar(sessao(await auth('token?grant_type=password', { email, password: senha }))); return s; },
    cadastrar: (email, senha) => auth('signup?redirect_to=' + encodeURIComponent(voltar()), { email, password: senha }),
    recuperar: email => auth('recover?redirect_to=' + encodeURIComponent(voltar()), { email }),
    novaSenha: async senha => chamar(U + '/auth/v1/user', { method: 'PUT', headers: { apikey: K, Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' }, body: JSON.stringify({ password: senha }) }),
    sessaoDoLink,
    sair: async () => {
      try { if (s) await chamar(U + '/auth/v1/logout', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + s.access_token } }); } catch (e) {}
      guardar(null);
    },
    ler: (tab, q) => rest('GET', tab + '?' + q),
    inserir: (tab, row) => rest('POST', tab, row, 'return=representation'),
    gravar: (tab, row, conflito) => rest('POST', tab + '?on_conflict=' + conflito, row, 'resolution=merge-duplicates,return=representation'),
    alterar: (tab, filtro, row) => rest('PATCH', tab + '?' + filtro, row, 'return=representation'),
    apagar: (tab, filtro) => rest('DELETE', tab + '?' + filtro),
    rpc: (fn, args) => rest('POST', 'rpc/' + fn, args || {})
  };
})();

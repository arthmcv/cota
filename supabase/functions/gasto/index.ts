// Cota — Edge Function "gasto"
// 1) O Atalho do iPhone chama esta função a cada pagamento com Apple Pay.
//    Ela registra o gasto no banco e manda a notificação do Cota (com o ícone do app).
// 2) O app chama com {"teste": true} para enviar uma notificação de teste.
//
// Segredos necessários (Edge Functions → Secrets): VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY.
// Em "Verify JWT", deixe DESLIGADO: a função confere a chave do Atalho ou o login por conta própria.
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const APP = "https://arthmcv.github.io/cota/";

// carrega o web-push só na hora de enviar: se algo faltar, o gasto é registrado mesmo assim e o erro vem explicado
// deno-lint-ignore no-explicit-any
let webpush: any = null;
async function push() {
  if (webpush) return webpush;
  const pub = Deno.env.get("VAPID_PUBLIC_KEY"), priv = Deno.env.get("VAPID_PRIVATE_KEY");
  if (!pub || !priv) throw new Error("faltam os segredos VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY (Edge Functions → Secrets)");
  const mod = await import("npm:web-push@3.6.7");
  const wp = mod.default ?? mod;
  wp.setVapidDetails(APP, pub, priv);
  return (webpush = wp);
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });

type Destino = { endpoint: string; p256dh: string; auth: string };

async function sb(path: string, apikey: string, body?: unknown, bearer?: string) {
  const h: Record<string, string> = { apikey, "Content-Type": "application/json" };
  if (bearer) h.Authorization = "Bearer " + bearer;
  const r = await fetch(URL_SB + "/rest/v1/" + path, { method: body === undefined ? "GET" : "POST", headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text();
  let d: unknown = null; try { d = t ? JSON.parse(t) : null; } catch { d = t; }
  if (!r.ok) throw new Error(typeof d === "object" && d && "message" in d ? String((d as { message: string }).message) : "Erro " + r.status);
  return d;
}

async function enviar(destinos: Destino[], msg: Record<string, unknown>, aoExpirar: (endpoint: string) => Promise<unknown>) {
  if (!destinos.length) return 0;
  const wp = await push();
  const payload = JSON.stringify(msg);
  let enviados = 0;
  await Promise.all(destinos.map(async (d) => {
    try {
      await wp.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, { TTL: 60 * 60 * 24, urgency: "high" });
      enviados++;
    } catch (e) {
      const st = (e as { statusCode?: number }).statusCode;
      if (st === 404 || st === 410) await aoExpirar(d.endpoint).catch(() => {}); // iPhone desativou: remove o destino
      else console.error("push falhou", st, (e as Error).message);
    }
  }));
  return enviados;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ ok: true, info: "Função gasto do Cota no ar. Use POST." , segredos: !!(Deno.env.get("VAPID_PUBLIC_KEY") && Deno.env.get("VAPID_PRIVATE_KEY")) });
  const apikey = req.headers.get("apikey") ?? "";
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return json({ ok: false, erro: "corpo inválido" }, 400); }

  try {
    // ---- teste pelo app (usuário logado) ----
    if (body.teste) {
      const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
      if (!jwt) return json({ ok: false, erro: "faça login" }, 401);
      const destinos = await sb("push_destinos?select=endpoint,p256dh,auth", apikey, undefined, jwt) as Destino[];
      if (!destinos.length) return json({ ok: false, erro: "nenhum aparelho com notificações ativas" });
      const n = await enviar(destinos, { title: "Notificações do Cota ativadas", body: "É assim que seus gastos e alertas de cota vão chegar.", tag: "teste", url: APP },
        (ep) => fetch(URL_SB + "/rest/v1/push_destinos?endpoint=eq." + encodeURIComponent(ep), { method: "DELETE", headers: { apikey, Authorization: "Bearer " + jwt } }));
      return json({ ok: n > 0, enviados: n });
    }

    // ---- compra vinda do Atalho ----
    const args = { p_token: String(body.p_token ?? ""), p_valor: String(body.p_valor ?? ""), p_loja: String(body.p_loja ?? ""), p_cartao: String(body.p_cartao ?? "") };
    const res = await sb("rpc/registrar_gasto", apikey, args) as Record<string, unknown>;
    if (res?.ok && !res.duplicado) {
      try {
        const destinos = await sb("rpc/destinos_push", apikey, { p_token: args.p_token }) as Destino[];
        const enviados = await enviar(destinos, { title: res.titulo, body: res.corpo, tag: "gasto-" + res.id, url: APP + (res.categoria === "pendente" ? "#inicio" : "#transacoes") },
          (ep) => sb("rpc/remover_destino", apikey, { p_token: args.p_token, p_endpoint: ep }));
        return json({ ...res, notificacoes: enviados });
      } catch (e) {
        return json({ ...res, notificacoes: 0, erro_notificacao: (e as Error).message }); // o gasto já foi salvo
      }
    }
    return json(res);
  } catch (e) {
    return json({ ok: false, erro: (e as Error).message }, 500);
  }
});

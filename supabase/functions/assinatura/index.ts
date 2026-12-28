// Cria e cancela assinatura no Asaas. SOMENTE SANDBOX. NÃO TESTADO contra o Asaas (falta a chave de teste).
// Segredos: ASAAS_API_KEY (sandbox), APP_ORIGIN
import { createClient } from "npm:@supabase/supabase-js@2";
const ASAAS = "https://api-sandbox.asaas.com/v3";
const PRECOS: Record<string, Record<string, number>> = { essencial: { mensal: 9.9, anual: 99 }, completo: { mensal: 16.9, anual: 169 } }; // o preço vale o do servidor
const cors = { "Access-Control-Allow-Origin": Deno.env.get("APP_ORIGIN") ?? "", "Access-Control-Allow-Headers": "authorization,apikey,content-type" };
const out = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
async function asaas(path: string, method = "GET", body?: unknown) {
  const r = await fetch(ASAAS + path, { method, headers: { access_token: Deno.env.get("ASAAS_API_KEY")!, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.errors?.[0]?.description ?? "erro no gateway");
  return j;
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: { user } } = await db.auth.getUser(req.headers.get("authorization")?.replace("Bearer ", "") ?? "");
  if (!user) return out({ error: "não autenticado" }, 401);
  try {
    const b = await req.json();
    const { data: a } = await db.from("assinaturas").select("*").eq("user_id", user.id).single();
    if (b.acao === "cancelar") {
      if (a?.gateway_id) await asaas("/subscriptions/" + a.gateway_id, "DELETE");
      await db.from("assinaturas").update({ cancelada_em: new Date().toISOString() }).eq("user_id", user.id);
      return out({ ok: true });
    }
    const valor = PRECOS[b.plano]?.[b.periodo];
    if (!valor || b.recorrencia !== true || !/^(\d{11}|\d{14})$/.test(b.cpf ?? "")) return out({ error: "dados inválidos" }, 400);
    if (a?.gateway_id && !a.cancelada_em) return out({ error: "você já tem assinatura ativa" }, 409);
    await db.from("consentimentos").insert({ user_id: user.id, tipo: "recorrencia", versao: String(b.versao).slice(0, 40) });
    const cliente = await asaas("/customers", "POST", { name: user.email, email: user.email, cpfCnpj: b.cpf, externalReference: user.id });
    const hoje = new Date().toISOString().slice(0, 10);
    const s = await asaas("/subscriptions", "POST", { customer: cliente.id, billingType: "UNDEFINED", value: valor, nextDueDate: hoje, cycle: b.periodo === "anual" ? "YEARLY" : "MONTHLY", description: "Meu Caixa " + b.plano });
    await db.from("assinaturas").update({ plano: b.plano, periodo: b.periodo, gateway_id: s.id, vencimento: hoje, cancelada_em: null }).eq("user_id", user.id);
    const p = await asaas(`/subscriptions/${s.id}/payments`);
    return out({ url: p.data?.[0]?.invoiceUrl });
  } catch (e) {
    return out({ error: (e as Error).message }, 500);
  }
});

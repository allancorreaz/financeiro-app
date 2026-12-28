// Webhook do Asaas (SANDBOX). Publicar com verify_jwt=false; autentica pelo token do próprio Asaas.
// Segredo necessário (nunca no repositório): ASAAS_WEBHOOK_TOKEN
import { createClient } from "npm:@supabase/supabase-js@2";
Deno.serve(async (req) => {
  const token = Deno.env.get("ASAAS_WEBHOOK_TOKEN");
  if (req.method !== "POST" || !token || req.headers.get("asaas-access-token") !== token) return new Response("negado", { status: 401 });
  const e = await req.json().catch(() => null);
  if (!e?.id || !e?.event || !e?.payment?.subscription) return new Response("ignorado");
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { error } = await db.rpc("processar_pagamento", { evento_id: e.id, tipo: e.event, assinatura_gateway: e.payment.subscription });
  return new Response(error ? "erro" : "ok", { status: error ? 500 : 200 });
});

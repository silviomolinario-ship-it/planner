// Edge Function: prioriza as tarefas do dia com o Claude.
// Deploy: supabase functions deploy prioritize
// Segredo: supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM = `Você ordena as tarefas de um dia de trabalho de Silvio (suporte de sustentação em um banco/fintech).
Receba a lista em JSON e devolva SOMENTE um JSON, sem texto extra, no formato:
{"itens":[{"id":"<id>","prioridade":"urgente|importante|normal","motivo":"<até 15 palavras>"}],"ordem":["<id>", "..."]}
Regras:
- "urgente": precisa sair hoje, tem horário próximo ou prazo curto, ou bloqueia outras pessoas.
- "importante": avança objetivos ou projetos, mas pode esperar algumas horas.
- "normal": rotina, administrativo ou sem impacto imediato.
- "ordem" vai do que deve ser feito primeiro ao último.
- Use só os ids recebidos. Não invente tarefas.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const key = Deno.env.get("ANTHROPIC_API_KEY");
    if (!key) return json({ erro: "ANTHROPIC_API_KEY não configurada" }, 500);
    const body = await req.json();
    const tarefas = Array.isArray(body?.tarefas) ? body.tarefas.slice(0, 60) : [];
    if (!tarefas.length) return json({ itens: [], ordem: [] });

    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-haiku-5-5",
        max_tokens: 1500,
        system: SYSTEM,
        messages: [{ role: "user", content: "Data: " + (body.data || "") + "\nTarefas:\n" + JSON.stringify(tarefas) }],
      }),
    });
    if (!resp.ok) {
      const detalhe = (await resp.text()).slice(0, 300);
      return json({ erro: "Falha na API do Claude (" + resp.status + "): " + detalhe }, 502);
    }
    const out = await resp.json();
    const text = (out.content || []).map((c) => c.text || "").join("");
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return json({ erro: "Resposta sem JSON" }, 502);
    return json(JSON.parse(match[0]));
  } catch (err) {
    return json({ erro: "Erro interno: " + (err && err.message ? err.message : "desconhecido") }, 500);
  }
});

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { ...CORS, "content-type": "application/json" } });
}

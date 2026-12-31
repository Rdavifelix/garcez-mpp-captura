// api/lead.js — recebe o cadastro das capturas e coloca a pessoa no fluxo do ManyChat (Vercel Node function).
//
// POST com o mesmo JSON que vai para o Make. Cria o contato pelo WhatsApp e aplica a tag que dispara a automação.
// O corpo pode vir como text/plain: assim o navegador não faz preflight e o envio sobrevive ao redirect da página.
//
// Envs: MANYCHAT_API_KEY (obrigatória), MANYCHAT_TAG (padrão [Onboarding][WB]), PENDENCIAS_WEBHOOK_URL (opcional).
// Quem não entra no fluxo vira uma linha na planilha com page_id = manychat-pendente e o motivo em cta_id;
// o event_id é o mesmo da linha do cadastro, onde estão nome e telefone.

const API = "https://api.manychat.com/fb/";
const ORIGEM = "https://lp.luizgarcez.com.br";

async function mc(caminho, corpo) {
  const r = await fetch(API + caminho, {
    method: corpo ? "POST" : "GET",
    headers: { Authorization: `Bearer ${process.env.MANYCHAT_API_KEY}`, "Content-Type": "application/json" },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(7000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.status !== "success") {
    const e = new Error(`${r.status} ${JSON.stringify(j.details || j.message || "sem detalhe")}`);
    e.status = r.status;
    throw e;
  }
  return j.data;
}

// Celular brasileiro em E.164. Número antigo de 8 dígitos (começa em 6–9) ganha o nono dígito.
function telefone(v) {
  let d = String(v || "").replace(/\D/g, "");
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  if (/^[1-9]\d[6-9]\d{7}$/.test(d)) d = d.slice(0, 2) + "9" + d.slice(2);
  return /^[1-9]\d{9,10}$/.test(d) ? "+55" + d : "";
}

// Compara DDD + 8 últimos dígitos: o WhatsApp guarda parte dos números sem o nono dígito.
const chave = (v) => { const d = String(v || "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, ""); return d.slice(0, 2) + d.slice(-8); };

async function buscar(lead, fone) {
  const consultas = ["findBySystemField?phone=" + encodeURIComponent(fone)];
  if (lead.email) consultas.push("findBySystemField?email=" + encodeURIComponent(lead.email));
  // A API não busca por WhatsApp; o nome (completo, dobrado como em importações antigas, e só o primeiro) traz até 100 candidatos.
  for (const n of new Set([lead.name, `${lead.first_name || ""} ${lead.last_name || ""}`.trim(), lead.name && `${lead.name} ${lead.name}`, lead.first_name])) if (n) consultas.push("findByName?name=" + encodeURIComponent(n));
  for (const q of consultas) {
    const r = await mc("subscriber/" + q).catch((e) => { if (e.status === 400 || e.status === 404) return null; throw e; });
    // Só serve o contato que tem este mesmo WhatsApp; outro receberia a mensagem no lugar da pessoa.
    const c = [].concat(r || []).find((x) => x.id && chave(x.whatsapp_phone) === chave(fone));
    if (c) return c;
  }
  return null;
}

async function contato(lead, fone) {
  const base = { first_name: lead.first_name || lead.name || "", last_name: lead.last_name || "", whatsapp_phone: fone };
  const recusado = (e) => { if (e.status !== 400) throw e; return e; };
  // O e-mail vai junto para o contato poder ser encontrado em um próximo cadastro.
  const a = await mc("subscriber/createSubscriber", lead.email ? { ...base, email: lead.email, has_opt_in_email: false } : base).catch(recusado);
  if (!(a instanceof Error)) return a;
  const existente = await buscar(lead, fone);
  if (existente) return existente;
  // O e-mail pode pertencer a outro contato: tenta só com o WhatsApp.
  const b = lead.email ? await mc("subscriber/createSubscriber", base).catch(recusado) : a;
  if (!(b instanceof Error)) return b;
  throw b;
}

async function pendencia(lead, motivo) {
  console.error("manychat-pendente", lead.event_id, motivo);
  if (!process.env.PENDENCIAS_WEBHOOK_URL) return;
  await fetch(process.env.PENDENCIAS_WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page_id: "manychat-pendente", event_id: lead.event_id, cta_id: motivo.slice(0, 300), submitted_at: new Date().toISOString() }),
    signal: AbortSignal.timeout(5000),
  }).catch((e) => console.error("pendencia não registrada", lead.event_id, e.message));
}

module.exports = async (req, res) => {
  const send = (status, body) => { res.statusCode = status; res.setHeader("Content-Type", "application/json; charset=utf-8"); res.end(JSON.stringify(body)); };
  res.setHeader("Access-Control-Allow-Origin", ORIGEM);
  res.setHeader("Access-Control-Allow-Headers", "content-type");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  if (req.method === "OPTIONS") { res.statusCode = 204; return res.end(); }
  // GET: diz se a chave funciona e se a tag existe, sem enviar nada.
  if (req.method === "GET") {
    try {
      const tags = await mc("page/getTags");
      return send(200, { chave: true, tag: tags.some((t) => t.name === (process.env.MANYCHAT_TAG || "[Onboarding][WB]")) });
    } catch (e) { return send(503, { chave: false, configurada: !!process.env.MANYCHAT_API_KEY, status: e.status || null }); }
  }
  if (req.method !== "POST") return send(405, { error: "method" });
  if (req.headers.origin !== ORIGEM) return send(403, { error: "origem" });

  let lead;
  try { lead = typeof req.body === "string" ? JSON.parse(req.body) : Buffer.isBuffer(req.body) ? JSON.parse(req.body.toString()) : req.body; } catch { /* tratado abaixo */ }
  if (!lead || typeof lead !== "object") return send(400, { error: "JSON inválido" });
  if (/@exemplo\.com$/i.test(lead.email || "")) return send(200, { ok: true, ignorado: "teste" });

  try {
    const fone = telefone(lead.phone_e164 || lead.phone);
    if (!fone) throw new Error("telefone inválido");
    if (!process.env.MANYCHAT_API_KEY) throw new Error("MANYCHAT_API_KEY não configurada");
    const tag = process.env.MANYCHAT_TAG || "[Onboarding][WB]";
    const c = await contato(lead, fone);
    // Cadastro repetido na mesma turma: a mensagem já foi disparada.
    if ((c.tags || []).some((t) => t.name === tag)) return send(200, { ok: true, repetido: true });
    await mc("subscriber/addTagByName", { subscriber_id: Number(c.id), tag_name: tag });
    send(200, { ok: true });
  } catch (e) {
    await pendencia(lead, e.message);
    send(502, { error: "pendente" });
  }
};

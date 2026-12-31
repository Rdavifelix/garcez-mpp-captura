// Testes da função com o ManyChat simulado. Uso: node manychat-lead/teste.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const handler = createRequire(import.meta.url)("./api/lead.js");
process.env.MANYCHAT_API_KEY = "teste";
process.env.PENDENCIAS_WEBHOOK_URL = "https://pendencias.test/";
console.error = () => {};
const FONE = "+5548999990000";
const base = { event_id: "e1", name: "Ana Lima", first_name: "Ana", last_name: "Lima", email: "ana@site.com", phone: "48999990000", phone_e164: FONE };

async function rodar(lead, respostas = {}, origin = "https://lp.luizgarcez.com.br") {
  const chamadas = [];
  globalThis.fetch = async (url, o = {}) => {
    const corpo = o.body ? JSON.parse(o.body) : null;
    const nome = url.includes("pendencias") ? "pendencia" : url.split("/subscriber/")[1].split("?")[0];
    chamadas.push({ nome, corpo, url });
    const r = respostas[nome]?.(corpo, url) ?? [200, { status: "success", data: { id: "7", tags: [] } }];
    return { ok: r[0] < 400, status: r[0], json: async () => r[1] };
  };
  let out;
  const res = { setHeader() {}, end(b) { out = b && JSON.parse(b); } };
  await handler({ method: "POST", headers: { origin }, body: typeof lead === "string" ? lead : JSON.stringify(lead) }, res);
  return { status: res.statusCode, out, chamadas, nomes: chamadas.map((c) => c.nome) };
}
const erro = () => [400, { status: "error", message: "Validation error" }];
const acha = (c) => () => [200, { status: "success", data: c }];

let r = await rodar(base);
assert.deepEqual([r.status, r.nomes], [200, ["createSubscriber", "addTagByName"]]);
assert.deepEqual(r.chamadas[1].corpo, { subscriber_id: 7, tag_name: "[Onboarding][WB]" });
assert.equal(r.chamadas[0].corpo.whatsapp_phone, FONE);

r = await rodar({ ...base, phone_e164: "+554899990000" });
assert.equal(r.chamadas[0].corpo.whatsapp_phone, FONE, "nono dígito");

r = await rodar(base, { createSubscriber: erro, findBySystemField: acha({ id: "9", whatsapp_phone: "+554899990000", tags: [] }) });
assert.equal(r.chamadas.at(-1).corpo.subscriber_id, 9, "contato existente");

r = await rodar(base, { createSubscriber: erro, findBySystemField: acha({ id: "9", whatsapp_phone: FONE, tags: [{ name: "[Onboarding][WB]" }] }) });
assert.ok(r.out.repetido && !r.nomes.includes("addTagByName"), "repetido não reenvia");

r = await rodar(base, { createSubscriber: (c) => (c.email ? erro() : undefined), findBySystemField: acha({ id: "9", whatsapp_phone: "+5511988887777" }) });
assert.equal(r.chamadas.at(-1).corpo.subscriber_id, 7, "e-mail de outra pessoa não recebe a tag");

r = await rodar(base, { createSubscriber: erro, findBySystemField: erro, findByName: acha([{ id: "3", whatsapp_phone: "+5511988887777" }, { id: "4", whatsapp_phone: FONE, tags: [] }]) });
assert.equal(r.chamadas.at(-1).corpo.subscriber_id, 4, "achado pelo nome com o mesmo WhatsApp");

r = await rodar(base, { createSubscriber: erro, findBySystemField: erro, findByName: erro });
assert.deepEqual([r.status, r.nomes.at(-1), r.chamadas.at(-1).corpo.event_id], [502, "pendencia", "e1"]);

r = await rodar(base, { createSubscriber: () => [401, {}] });
assert.deepEqual(r.nomes, ["createSubscriber", "pendencia"], "chave inválida vira pendência");

r = await rodar({ ...base, phone: "00", phone_e164: "+5500000000000" });
assert.deepEqual(r.nomes, ["pendencia"], "telefone inválido");
r = await rodar({ ...base, email: "x@exemplo.com" });
assert.deepEqual(r.nomes, []);
assert.equal((await rodar(base, {}, "https://outro.com")).status, 403);
assert.equal((await rodar("{ruim")).status, 400);
console.log("ok");

# Luiz Garcez — Funil MPP (Captura → Obrigado)

Estrutura pronta para publicar, baseada nas páginas atuais em luizgarcez.com.br (mpp-07/08/12/13).

```
Garcez/
├── assets/            # logo, depoimentos e fundos (hero.webp, quem-sou.webp, secao-02.webp + versões mobile)
├── captura/index.html # página de captura — estrutura visual das páginas antigas, copy do Google Doc (O fim do patrimônio no CPF)
├── captura-sem-patrimonio/index.html # cópia de captura/ (page_id mpp-captura-sem-patrimonio). Desde 09/10 nenhuma captura pergunta patrimônio: status_qualificacao = nao_perguntado
├── captura-v2/index.html # página de captura — estrutura do modelo "Revolução" (metodoagendacheia.com) com identidade Garcez
├── captura-1-alugueis/index.html # cópia de captura/ com headline de aluguéis (page_id mpp-captura-1-alugueis)
├── captura-2-imposto/index.html  # cópia de captura/ com headline do imposto do patrimônio (page_id mpp-captura-2-imposto)
├── captura-3-heranca/index.html  # cópia de captura/ com headline de proteger e transferir aos filhos/43% (page_id mpp-captura-3-heranca)
├── aulas/index.html   # blog de lançamento: vaga confirmada, vídeo, 3 aulas, convite à família, escritório, casos e dúvidas (page_id mpp-aulas). Ajustes no MPP_CONFIG do topo; pendências aparecem como [INSERIR: ...]
├── obrigado-b/index.html # versão B da obrigado (page_id mpp-obrigado-b): "Sua vaga ainda não foi confirmada", pesquisa de 3 perguntas (imóveis, patrimônio, % imobilizado) e botão do grupo logo abaixo. Respostas vão para PESQUISA_WEBHOOK_URL (JSON com lead_id) e para o Pixel (SurveyAnswer / SurveyComplete)
└── obrigado/index.html# página de obrigado — 1 botão → grupo do WhatsApp (link do XPzap)
└── manychat-lead/    # função na Vercel (projeto garcez-manychat): coloca cada cadastro no fluxo do ManyChat. Testes: node manychat-lead/teste.mjs
└── dashboard/         # dashboard de captação (leads da planilha + gasto Meta) — ver dashboard/README.md
```

## Fluxo

1. Visitante clica em qualquer CTA → abre o modal com Nome, E-mail, WhatsApp.
2. Submit faz POST JSON no webhook do Make (obrigatório) com nome, e-mail, telefone, patrimônio (`patrimonio`, `patrimonio_label`, `qualificado` true/false, `status_qualificacao`), UTMs, fbclid/gclid, landing_url, referrer, page_id e cta_id. Pixel Meta (1213118886545108) em todas as páginas com fallback `<noscript>`. Os eventos `Lead` e `CompleteRegistration` disparam ao abrir a página de obrigado, com `eventID` = `lead_id` (e `lead_id-cr`) recebido pela URL da captura (deduplicação). Tracker CAPI é opcional.
   UTMs são capturadas na primeira visita e guardadas 30 dias no navegador (first-touch), então chegam mesmo se o lead voltar sem parâmetros.
   Para testar o webhook: `./teste-webhook.sh` (o cenário no Make precisa estar ligado ou em modo de escuta).
3. Sucesso → redireciona para `obrigado/` preservando a query string (UTMs).
4. Obrigado: único botão verde → `GROUP_URL` (hoje o convite direto do WhatsApp; UTMs só são anexadas a links de redirect como XPzap).

## O que configurar antes de publicar

| Onde | Chave | Valor |
|---|---|---|
| `captura/index.html` (topo) | `WEBHOOK_URL` | webhook do Make que recebe todo formulário (já preenchido) |
| `captura/index.html` (topo) | `TRACKER_URL` | endpoint do tracker Meta CAPI/GA4 (opcional, vazio = desligado) |
| `captura/index.html` (topo) | `PAGE_ID` | nome da variação, vai no campo `page_id` do payload |
| `captura/index.html` (topo) | `OBRIGADO_URL` | caminho da página de obrigado |
| `captura/index.html` | `G-XXXXXXXXXX` | ID do GA4 (está placeholder nas páginas atuais também) |
| `obrigado/index.html` (topo) | `GROUP_URL` | **link de redirect do XPzap** |
| `obrigado/index.html` (topo) | `TRACKER_URL` | mesmo endpoint da captura, ou `''` |

## Variações de headline já usadas (hero H1 + subtítulo)

- **mpp-07** — "Proteja e potencialize seu patrimônio da Reforma Tributária!"
- **mpp-08** — "Acabou a sonegação de imóveis em 2026." (Receita cruza dados com IA)
- **mpp-12** — "Sua família pode perder até 40% no inventário."
- **mpp-13** — "Seus filhos podem herdar sem pagar uma fortuna de imposto."

Para criar nova variação: duplicar `captura/`, trocar só o bloco `<h1>` + `.hero-sub` e o `TRACKER_URL`.

### Variações de headline do Workshop (02/12/2026)

Mesma página `captura/` (formulário, seções e rastreamento idênticos); mudam só o `<h1>`, o `.hero-sub`, a meta description e o `PAGE_ID`. Sem a linha "O fim do patrimônio no CPF.".

| Pasta | page_id | Headline |
|---|---|---|
| `captura-1-alugueis/` | `mpp-captura-1-alugueis` | Como reduzir drasticamente o imposto retido em seus aluguéis de forma legal, protegendo seus imóveis e patrimônio da Reforma Tributária. |
| `captura-2-imposto/` | `mpp-captura-2-imposto` | A forma secreta e lícita de reduzir drasticamente o imposto do seu patrimônio. Entenda como prevenir antes que o ano mude e o imposto triplique. |
| `captura-3-heranca/` | `mpp-captura-3-heranca` | Como PROTEGER e TRANSFERIR o patrimônio para seus filhos sem ser cobrado pelo imposto e pagar 43% do que você levou a vida inteira para construir. |

Subtítulo das três: "Faça o seu cadastro para a aula e entenda como se prevenir."
O número da pasta é o número da head (1, 2, 3). Os slugs antigos sem número (`captura-alugueis`, `captura-imposto`, `captura-heranca`) redirecionam pelo `404.html` da raiz, preservando UTMs.
Ao mudar a data do evento, trocar também nessas três pastas.

## Fotos do Luiz

As fotos do Luiz já estão nos fundos do hero (`assets/hero.webp`) e da seção "Quem é o Dr. Luiz Garcez?"
(`assets/quem-sou.webp`), idênticos ao site atual. A pasta do Drive não era acessível; se quiser trocar a foto,
basta substituir esses arquivos mantendo o nome.

## Copy

As duas capturas e a obrigado seguem o Google Doc "Versão 01" (O fim do patrimônio no CPF). Variação de headline reservada no doc, ainda não usada:
"Como transferir seu patrimônio para seus filhos sem passar pelo inventário e sem perder até 43% do que você levou a vida inteira para construir."

## Pendências / decisões

- Data do evento: 10 de Janeiro (domingo), 19:30, nas 6 capturas (hero, título da seção, FAQ e meta description). Ao mudar de turma, trocar em todas.
- A página de obrigado atual do site tem redirect automático em 10s + botão de suporte. A nova versão é
  propositalmente simples (só o botão), conforme pedido; se quiser o redirect automático de volta, avisar.

## Dashboard de captação

Em `dashboard/` (HTML único + função Vercel). Lê a planilha de leads do Make e, se configurado, o gasto da Meta; a aba "Decisão por criativo" ranqueia os anúncios por custo por qualificado e diz escalar / manter / otimizar / pausar. Rodar local: `node dashboard/dev.mjs` → http://localhost:8790. Detalhes e variáveis em [dashboard/README.md](dashboard/README.md).

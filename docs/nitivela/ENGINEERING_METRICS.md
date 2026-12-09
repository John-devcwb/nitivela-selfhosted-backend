# Indicadores e auditoria — baseline 2026-12-09
Consulta GitHub compare main...engineering/selfhost-baseline: backend 34 commits à frente, frontend 46, ambos 0 atrás; total 80 commits de divergência no instante da consulta, antes deste registro. Não equivale a 80 commits funcionais nem autoria exclusiva da IA. Bases 32b871373dfae77ea8178e2e03729b343d971b65 e 9055c4ebe11fa8bdf6f6e7d02e4c684971306b9a. Contagem dinâmica.
Primeiro vestígio visual localizado: 2026-08-01T12:00:27.827487Z, turno 6, mockup gerado; não prova data da primeira conversa. Primeira conversa e primeiro commit do projeto ainda não determinados; distinguir história upstream, fork, primeira alteração própria e marca Nitivela. Consulta fetch_commit de a12e70e e bcd6801 retornou SHA mas sem campo de data no resultado inspecionado. Recuperar datas por histórico Git ou exportação autorizada, não estimar.
Último CI financeiro comprovado nesta conversa: 48316998415, 8/8 testes, 20.020 combinações, 17 diagnósticos versus 84 (79,8% redução), build aprovado, typecheck reprovado. Backend CI 48134362863 aprovado no escopo unitário/build. Não extrapolar para HEAD.
## Registro contínuo por sessão e entrega
Data/hora UTC e local, duração observada (não inferir tempo ativo), objetivo, agente/modelo quando conhecido, ferramentas, ações, resultados, commits e links, arquivos, linhas adicionadas/removidas, categoria funcional/documental/teste/correção, revisão, CI, defeitos/regressões, retrabalho, custos autorizados versus medidos, evidências visuais. Registrar quantidade de commits e qualidade separadamente: proporção com revisão, teste aplicável, rastreabilidade, CI verde, reversão e ausência de regressões conhecidas; denominadores explícitos. Não usar volume de código como produtividade isolada.
## Pesquisa e APIs
Registrar consultas, data, finalidade, ferramenta/provedor, URLs, fontes primárias/secundárias, atualidade, evidências contraditórias, conclusão e limitações. Qualidade de pesquisa: cobertura de critérios, fontes verificáveis, atualização e validação cruzada; não inventar pontuação histórica. Registrar chamadas por operação, status, latência se fornecida, erros/retries e custo se medido. Separar APIs de desenvolvimento (GitHub fetch/create/update file, compare, workflow runs/jobs/logs, busca web, arquivos) de APIs do produto (/auth/mode, /auth/login, /auth/register, /auth/me, /auth/sync legado). Inventário completo de endpoints e chamadas reais pendente. Não registrar tokens, payloads pessoais ou segredos. Contagens históricas totais de chamadas e pesquisas indisponíveis; iniciar medição prospectiva e reconstruir somente com logs verificáveis.
## Atualização obrigatória
Ao fim de cada entrega atualizar SPRINT, PROJECT_JOURNEY, PRESENTATION_MASTER, indicadores e inventário visual quando aplicável; HANDOVER após mudança de marco. Registrar inclusive falhas e ausência de evidência. Agrupar documentação para poupar CI. Não apagar histórico.

## 2026-12-09 — Remediação de dependências e CI
Dois commits técnicos na branch de engenharia nesta entrega: 05b3a8a212b541a523435e6f948d1299169bf488 corrige o encadeamento de etapas do CI frontend e dd60b746faafe6bcf50a141e4cbd92b3a4847ea4 testa o override isolado de Effect na simulação backend. Resultado observado via GitHub Actions: candidato backend 4 → 1 alertas altos, sem build do candidato. Evidências e limitações em SPRINT_01. Sem evidência visual aplicável à alteração. Cobrança atual não consultada.

## 2026-12-09 — Migração e teste de inicialização backend
Auditorias npm das duas bases e do candidato backend consultaram o registro npm. Backend 7 → 0 alertas altos, total 22 → 0. Frontend 12 altos em 18 alertas. A compilação inicial revelou 7 diagnósticos, corrigidos antes do build limpo. A prova adicionou cobertura de inicialização com quatro chamadas HTTP internas, sem rede ou dados pessoais. Resultado local 5/5 testes. Evidência visual não aplicável. Cobrança atual não consultada.

## 2026-12-09 — Evidência remota e simulação frontend
Um commit técnico agrupado de backend (d7c8181ef31a34cdcfabf1de9ca4d20ccd1b20ef), com 23 arquivos, 1.349 adições e 1.950 remoções, incluindo lockfile, teste e documentação. CI 48351263028, job 148472172813, aprovado. A auditoria adicional do candidato frontend mediu 18 → 0 alertas, com 27 diagnósticos de tipos em validação local. A tentativa de push HTTPS direto foi rejeitada por ausência de credencial de escrita no shell. A publicação pela API do GitHub foi verificada pela igualdade da árvore e leitura da branch remota.

## 2026-12-09 — Remediação frontend
Um commit técnico (05620a53420a228f252d718532a6cec6b5e0f412), 23 arquivos, 1.017 adições e 2.630 remoções, concentradas no lockfile. Auditoria npm local: 18 → 0 alertas desde a base anterior. Candidato corrigido: 27 → 0 diagnósticos TypeScript. CI 48383121655 aprovou 11 testes (8 financeiros, 3 de schemas). Lint completo registrou 47 erros e 3 avisos em arquivos fora do diff. A árvore remota foi comparada com a árvore preparada localmente antes de atualizar a branch. Sem evidência visual aplicável a esta etapa. Cobrança não consultada.

## 2026-12-09 — PostgreSQL descartável e autenticação

Um commit técnico (4e731ca808f15015269e6992dff87dae1e499f1e), 5 arquivos, 146 adições e 30 remoções. Primeira tentativa de readiness expôs incompatibilidade do Prisma em runtime. A preparação aplicou 20 migrações em banco local novo. Após a correção, 16 requisições HTTP internas exercitaram o fluxo com dois usuários sintéticos. Auditoria npm local sem alertas. O teste da suíte com PostgreSQL passou e encerrou o serviço local. Sem evidência visual aplicável a esta etapa.

GitHub Actions [48384282489](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48384282489), job 148590379445, confirmou auditoria, instalação limpa, build, testes de autenticação, migrações e teste de integração no serviço PostgreSQL 17 descartável.

## 2026-12-09 — Navegador e identidade local
Um commit frontend (2ef1e105d799b0909ff662950e39e441b837dbca), 11 arquivos, 49 adições e 73 remoções. O CI 48387558879 aprovou 11 testes e os gates de build, TypeScript e dependências. A prova local usou duas identidades sintéticas no mesmo navegador. Entraves observados: Chromium de sistema incompleto, socket Unix proibido, e CSP bloqueando a API em outra origem. Prova com Chromium temporário, PostgreSQL em loopback e proxy de mesma origem.

## 2026-12-09 — Primeira configuração local
Um commit frontend (de6d4d0d1c7bddd348e029d6484e983060ed0558), 5 arquivos, 48 adições e 45 remoções. Prova local com Chromium e PostgreSQL descartável, oito etapas, criação de conta e cinco campos de perfil conferidos após logout/login. Sem alteração de dependências.

[CI frontend 48388761635](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48388761635), job 148606396676, aprovou auditoria, instalação, build, 11 testes e TypeScript.

## 2026-12-09 — Ampliação da prova de isolamento
Um commit backend (2f83221853fa0b481e7d5db3bc8593cdccb1d41e), 3 arquivos, 86 adições e 3 remoções. Um commit frontend (b90afb3801315c9dff96e75a808eb88c53d6ec2b), concentrado em Configurações. O primeiro teste encontrou duas respostas de criação vazias. Quatro subtestes de integração foram adicionados e passaram com o cenário principal. A verificação de alteração de país e reinício foi executada localmente no Chromium.

Backend [CI 48389511690](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48389511690), job 148609117747, aprovado com PostgreSQL 17. Frontend [CI 48389727574](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48389727574), job 148609888385, aprovou auditoria, build, 11 testes e TypeScript.

## 2026-12-09 — Revogação local
Um commit backend em 7 arquivos, 81 adições e 15 remoções. Um commit frontend em 3 arquivos, 23 adições e 4 remoções. Uma migração aditiva. Seis testes/subtestes de integração passaram localmente. Prova Chromium verificou nova tentativa após 503 e rejeição do token após 204. Sem dependências adicionadas.

[CI backend 48391742691](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48391742691), job 148617170005, aprovou migrações, build, auditoria e testes com PostgreSQL 17. [CI frontend 48391772805](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48391772805), job 148617276825, aprovou auditoria, build, TypeScript e 11 testes.

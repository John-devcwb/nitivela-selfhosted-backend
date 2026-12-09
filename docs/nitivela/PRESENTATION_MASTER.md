# Nitivela — Apresentação master (material acumulativo)
2026-12-09 | Roteiro, não apresentação final.
| Seção | Mensagem | Evidência / pendência |
|---|---|---|
| 1 Identidade | Nitivela — Clareza para evoluir | BRAND_BOOK; visual definitivo pendente |
| 2 Problema | Dependência, custos e duplicidade relatados | Jornada; não generalizar experiência |
| 3 Mercado | Reutilizar versus construir | MARKET_RESEARCH; comparação atual pendente |
| 4 Estratégia | 17 decisões /grill-me | DECISION_LOG e PROJECT_SPEC |
| 5 Arquitetura | React/Vite, Fastify, PostgreSQL/Prisma, PWA | Repos; integração pendente |
| 6 Jornada | Evolução incremental e evidências | PROJECT_JOURNEY, SPRINT_01 |
| 7 Colaboração IA | Engenharia, titular homologador, handover | HANDOVER, commits |
| 8 Demonstração | Fluxos reais de finanças pessoais | Capturar após homologação, dados fictícios |
| 9 Qualidade | Red–Green, precisão e CI estrito | Runs 48141751899, 48144288367, 48316998415 |
| 10 Resultados | 84→17 diagnósticos; 8 testes e 20.020 combinações | Último marco comprovado nesta conversa, não estado atual garantido |
| 11 Futuro | Autenticação, importação, inteligência, lançamento progressivo | Roadmap REC-001–031 |
## Registro obrigatório por entrega
Data; problema; alternativas; decisão; tecnologia; implementação; commit/PR; run/job; resultado; custo autorizado e gasto comprovado separadamente; limitações; aprendizado; imagem sem dados pessoais.
## Fontes
PROJECT_SPEC.md, SPRINT_01.md, HANDOVER.md, DECISION_LOG.md, MARKET_RESEARCH.md, BRAND_BOOK.md, LESSONS_LEARNED.md, PROJECT_JOURNEY.md. Links de CI e commits nos documentos correspondentes.
Não inventar métricas de mercado, usuários, economia, segurança ou lançamento. Atualizar números com evidências do mesmo commit. Apresentação final será produzida após validação do produto.

## Marco de engenharia — remediação do backend
A atualização coordenada das dependências reduziu os alertas do backend de 22 para zero na auditoria local, com cinco testes aprovados. O processo corrigiu incompatibilidades de compilação e incluiu teste de inicialização. Estado do produto: frontend ainda bloqueado, integração com banco e homologação pendentes.

O commit de remediação backend passou também no CI Node 22, run 48351263028. A simulação do frontend zerou os alertas na auditoria local, com integração bloqueada pela compatibilidade de tipos dos formulários.

## Marco de engenharia — remediação frontend
A auditoria local caiu de 18 alertas para zero. O CI Node 22 confirmou o gate de dependências, build, oito testes financeiros, três testes de schemas e typecheck. Autenticação ponta a ponta, isolamento e homologação permanecem pendentes.

## Marco de engenharia — autenticação local com PostgreSQL

A primeira execução real detectou divergência do Prisma entre geração e runtime. Após corrigir o lockfile, a prova validou 20 migrações, cadastro, login, identidade, expiração e isolamento de contas com dois usuários sintéticos. A homologação no navegador permanece pendente.

GitHub Actions [48384282489](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48384282489), job 148590379445, confirmou auditoria, instalação limpa, build, testes de autenticação, migrações e teste de integração no serviço PostgreSQL 17 descartável.

## Marco de engenharia — autenticação local no navegador
Cadastro, login, carregamento de conta persistida, recarga, logout e isolamento de conta passaram com dois usuários sintéticos no mesmo navegador. O frontend manteve o CI verde. A prova usou PostgreSQL descartável e API na mesma origem.

## Marco de engenharia — configuração inicial
Usuário sintético concluiu as oito etapas no Chromium, criou a primeira conta e recuperou idioma, tema, moeda, nome e status de conclusão após fazer login novamente.

[CI frontend 48388761635](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48388761635), job 148606396676, aprovou auditoria, instalação, build, 11 testes e TypeScript.

## Marco de engenharia — ampliação do isolamento
A suíte conferiu listas, leitura, alterações, exclusões e resumo de orçamento para dois usuários locais. No navegador, a mudança de país e o reinício da configuração inicial funcionaram com preservação dos dados existentes.

Backend [CI 48389511690](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48389511690), job 148609117747, aprovado com PostgreSQL 17. Frontend [CI 48389727574](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48389727574), job 148609888385, aprovou auditoria, build, 11 testes e TypeScript.

## Marco de engenharia — revogação seletiva
Logout local confirmou a revogação no banco. A prova no PostgreSQL verificou que outra sessão permanecia válida e a prova no Chromium verificou nova tentativa após erro 503.

[CI backend 48391742691](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48391742691), job 148617170005, aprovou migrações, build, auditoria e testes com PostgreSQL 17. [CI frontend 48391772805](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48391772805), job 148617276825, aprovou auditoria, build, TypeScript e 11 testes.

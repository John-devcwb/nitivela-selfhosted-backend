# Nitivela — Handover de engenharia e gestão
Versão 1.0 | 2026-12-09 | Estado: desenvolvimento, não liberado.

## 1. Protocolo obrigatório de retomada
Leia este documento, [PROJECT_SPEC.md](PROJECT_SPEC.md) e [SPRINT_01.md](SPRINT_01.md) integralmente. A especificação é a autoridade para decisões aprovadas; a sprint é o histórico de evidências; este handover orienta a continuidade. Em conflito, preserve decisões aprovadas e verifique o estado real dos repositórios. Não reinicie o /grill-me nem refaça trabalho existente. Consulte HEAD, diffs, workflows e logs atuais antes de alterar código. Relatos de outros chats são pistas, não evidências de execução.

## 2. Repositórios e governança
- Backend: https://github.com/John-devcwb/nitivela-selfhosted-backend
- Frontend: https://github.com/John-devcwb/nitivela-selfhosted-frontend
- Branch de ambos: engineering/selfhost-baseline. Main protegida por regra operacional: não editar ou mesclar sem autorização.
- John é titular e homologador; agente assume engenharia, arquitetura, pesquisa, implementação, revisão, testes e documentação dentro das ferramentas disponíveis. Não exigir autorização repetitiva para trabalho reversível na branch. Solicitar intervenção somente para bloqueio real, decisão estratégica, despesa, ação irreversível ou homologação.
- Orçamento autorizado R$0. Não cadastrar pagamento, contratar serviços ou exceder franquia. Controle GitHub Actions confirmado por capturas anteriores: orçamento US$0, stop usage ativo, sem método de pagamento; armazenamento próximo do limite. Conferir condições atuais antes de novas execuções se houver sinal de limite. Sem cache/artefatos persistentes; pushes apenas docs não disparam CI.
- Não publicar, apagar dados, migrar histórico ou renomear repos nesta fase. Banco novo planejado, não provisionado por este handover.

## 3. Produto e decisões bloqueadas
Marca Nitivela, slogan Clareza para evoluir, propósito Transformar clareza financeira em liberdade de escolha. Missão, visão, valores e proposta de valor completos na especificação. Nome original apenas em referências técnicas e atribuições. INPI sem registro encontrado segundo consulta de John; não equivale a registro ou exclusividade. Identidade visual definitiva, domínios e similaridade pendentes.
D01–D17: produto pessoal com potencial comercial; evolução incremental; custo zero; cadastro público futuro; individual sem compartilhamento inicial; importação híbrida OFX/CSV/XLSX/PDF; automação adaptativa supervisionada determinística; dívidas/reembolsos separados; dashboard central; PWA; backup manual pessoal; banco novo; MLP; qualidade rigorosa; lançamento progressivo; gratuito inicialmente; backup automatizado e restauração antes de terceiros. Preservar as formulações completas da especificação. Roadmap REC-001–031: auditoria/CI, independência/isolamento, integridade/importação/exportação, diferenciação, experiência, homologação, segurança e lançamento, validação comercial. Não antecipar monetização, Open Finance ou compartilhamento.

## 4. Arquitetura e estado técnico
React/TypeScript/Vite, Node/Fastify/TypeScript, PostgreSQL/Prisma, Node22 no CI. Reutilizar software e preservar MIT/atribuições; licença frontend e dependências ainda requerem auditoria. Hospedagem não escolhida; comparar comprar/integrar/construir e TCO antes de decidir.
Backend: modo local com scrypt e JWT HMAC (8h), /auth/mode, /auth/register, /auth/login, middleware local e migração de senha; Firebase legado condicionado ao modo. AUTH_MODE padrão firebase; local exige AUTH_JWT_SECRET >=32. Não expor segredo. Registro cria usuário e household; atomicidade, verificação email, recuperação, revogação, rate limit, trustProxy, CORS, readiness/migração e isolamento requerem revisão. Não considerar pronto para público.
Frontend: localAuth.ts guarda token em memória; api.ts prioriza token local (dce5f88). AuthContext, tipos, Login, inicialização Firebase, analytics e demais consumidores ainda precisam integração/auditoria. Não simular Firebase User com cast. Identidade de banco vem da API, não do UID Firebase. Definir sessão, expiração, logout, limpeza de cache e comportamento de reload com testes.
Households internos podem permanecer como estrutura técnica; funcionalidades de compartilhamento herdadas não integram lançamento individual.

## 5. Evidências e ponto de retomada
Backend CI 48134362863: npm ci, build e test:auth aprovados; não prova integração DB. Frontend último resultado comprovado nesta conversa: run 48316998415, commit 5df5f29, npm ci e build aprovados, 5 testes de saldo + 3 de divisão aprovados, 20.020 combinações de divisão verificadas, typecheck reprovado com 17 diagnósticos (84 iniciais, redução 79,8%).
https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48316998415
Commits posteriores conferidos por leitura após escrita, mas sem CI confirmado nesta conversa:
- f55a783, 2bd5d5c, 87dbf3c, 559dbbb, 8565f11: contratos Translations em AccountSelector, AccountSidebar, TransactionList, TransactionFilters, BudgetList; metadados nullable em AccountSelector.
- 1882cd9: valida preferências de widgets recebidas, fallback por campo inválido, sem cast inseguro; testes específicos pendentes.
- fd62465: HouseholdMembersModal usa ID da API e booleano explícito; testes de identidade/isolamento pendentes.
Último commit frontend conhecido nesta conversa: fd624651d425c5a1f03dd5f00706560766a845f9, não afirmar que é HEAD atual.
Novo chat relatou 17/17 diagnósticos tratados por inspeção, inclusive Reports e CreditCards; não apresentou commit/run/log que confirme esses últimos tratamentos. Não repetir correções automaticamente nem declarar zero erros. Conferir HEAD e pipeline real.
Diagnósticos da última execução: membros 4, preferências 2, contas 4, orçamentos 1, cartões 1, relatórios 3, transações 2. Atenção: AccountSelector email nullable pode ainda precisar ajuste; verificar código e compilador.

## 6. Próxima atividade executável
1. Consultar HEAD de ambos repos e runs do commit frontend atual. Ler jobs/logs; se não houver execução correspondente, disparar workflow existente somente se disponível e dentro da franquia. Não criar commit vazio apenas para disparar CI.
2. Corrigir diagnósticos reais, especialmente Reports (contrato API versus domínio, classificação financeira) e CreditCards (prop selectedMonth, preservar semântica do período). Inspecionar consumidores e helpers; não presumir que ainda estão quebrados.
3. Confirmar no mesmo commit npm ci, build, 8 testes financeiros ou mais e tsc --noEmit com zero erros. Registrar run, job, SHA, contagens e limitações.
4. Depois retomar REC-004/005: autenticação local ponta a ponta, modo descoberto via API, login/cadastro/logout/expiração, integração DB e isolamento. Não homologar antes de gates aplicáveis.
5. Atualizar sprint e este handover quando houver novo marco; manter referências históricas e evitar divergência documental.

## 7. Riscos e regras preventivas
- FIN-001: saldo negativo ocultado por clamp, corrigido com Red–Green comprovado; reconciliação silenciosa de total ainda a investigar.
- Divisão em centavos: soma exata e não negatividade testadas; UX commit on blur e integração ainda pendentes.
- Cache de transações: dedup por ID e escopo de filtros não equivale a idempotência de importação/banco. Validar paginação real e itens, testes dedicados.
- FixedVsVariableWidget: possível dupla contagem de recorrências reais/projetadas, hipótese a investigar. Datas inválidas descartadas e fallback EXPENSE para tipo desconhecido precisam auditoria. Não inventar valores ou classificações.
- Regras financeiras completas na especificação: transferências e pagamento de fatura não duplicam despesas; empréstimos/reembolsos não são renda; limite e recebíveis não são caixa; parcelas conservam total; realizado separado de projetado; importação com prévia, confirmação, rastreabilidade, dedup e reversão.
- Não desativar typecheck, usar any/casts para esconder erros, substituir valores financeiros ausentes por zero ou alterar saldos silenciosamente.
- Corrupção anterior em auth.routes.ts por substituição textual: usar operações seguras, verificar diff e releitura exata, depois build/teste. Releitura não equivale a execução.
- Agrupar alterações coerentes quando ferramenta permitir, evitar CI redundante e consumo desnecessário. Não alegar gasto zero atual sem evidência de billing; orçamento autorizado é zero.

## 8. Gates e comunicação
DoD da especificação: requisitos, revisão, build, testes unitários/integração/E2E/regressão proporcionais, segurança, integridade, desktop/mobile/PWA, documentação e reversão. S0/S1 bloqueiam publicação. Antes de terceiros: email verificado, recuperação, revogação, antiabuso, isolamento, backup criptografado independente/restauração, LGPD e monitoramento.
Ao receber "avance", executar ferramentas e trabalho real; não responder apenas com plano quando execução é possível. Se falhar, relatar ferramenta/erro observado e tentativa de recuperação, sem inventar bloqueio ou progresso. Distinguir código escrito, conferido, compilado, testado e homologado. Não prometer trabalho em segundo plano.
Para apresentação final: registrar problema, alternativas, decisão, tecnologias, dificuldades, solução, commits, evidências, testes, custos, limitações e aprendizados. Estrutura sugerida: identidade, problema, mercado, estratégia /grill-me, arquitetura, jornada, colaboração IA, demonstração, qualidade/segurança, resultados e futuro. Telas sem dados pessoais.

## 9. Comando de retomada
Leia HANDOVER.md, PROJECT_SPEC.md e SPRINT_01.md na branch engineering/selfhost-baseline do backend. Reconcilie HEAD e CI dos dois repositórios e execute a próxima atividade da seção 6. Preserve D01–D17, main e orçamento zero. Assuma engenharia autonomamente dentro das ferramentas disponíveis. Registre evidências e solicite John somente nos casos da seção 2.

## 10. Memória institucional complementar
Criados e conferidos em 2026-12-09: [DECISION_LOG.md](DECISION_LOG.md), [MARKET_RESEARCH.md](MARKET_RESEARCH.md), [BRAND_BOOK.md](BRAND_BOOK.md), [LESSONS_LEARNED.md](LESSONS_LEARNED.md), [PROJECT_JOURNEY.md](PROJECT_JOURNEY.md), [PRESENTATION_MASTER.md](PRESENTATION_MASTER.md). Consultar conforme atividade e atualizar após marcos. São sínteses retrospectivas, não transcrição integral da conversa. PROJECT_SPEC permanece autoridade normativa; pesquisas incompletas e conceitos visuais não definitivos estão explicitados. Não substituir evidências por narrativa.

## 11. Retrospectiva contínua obrigatória
John determinou preservar datas, imagens antes/depois, qualidade e quantidade de commits, pesquisas, chamadas de APIs e ferramentas. Ler [VISUAL_ARCHIVE.md](VISUAL_ARCHIVE.md) e [ENGINEERING_METRICS.md](ENGINEERING_METRICS.md); atualizar a cada entrega, não apenas no final. Recuperar evidências originais quando acessíveis, revisar privacidade antes de arquivar, distinguir metadados de binários efetivamente gravados. Registrar lacunas sem inventar. Manter apresentação master e jornada sincronizadas.


## 2026-12-09 — Gate CI frontend aprovado
Frontend SHA 71ff817600e4b4df0f8590b3b139085363d45e5f; run 48325698300 (nº 51), job 148380053314, completed/success. npm ci, build, 5/5 testes de saldo, 3/3 testes de divisão e tsc --noEmit aprovados no mesmo job. Diagnósticos 84 → 0. Evidência: https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48325698300 . Correção de regressão sintática e preservação de TRANSFER/ALLOCATION em Reports: 197feec; contratos de tradução: 70abf1a, 10d3f59, 991f906, e4cd1f0, 6daaa45, 8d837c5, 71ff817. Testes específicos de classificação de relatórios, integração DB, isolamento, UI e homologação permanecem pendentes. Orçamento autorizado zero; billing atual não consultado. Próxima atividade REC-004/005: autenticação local ponta a ponta. Sem merge ou deploy.

## 2026-12-09 — Remediação backend validada localmente

O backend passou em instalação limpa, build, auditoria sem alertas e 5/5 testes no Node 24.22.3. A atualização inclui Fastify 5, Zod 4 e Firebase Admin modular. A rota de modo local e o documento OpenAPI responderam no teste em memória. Aguardar confirmação do CI Node 22 e validar integração PostgreSQL, modo Firebase e isolamento. O frontend 05b3a8a ainda tem 12 alertas altos e 6 moderados. Priorizar a remediação frontend antes da homologação. Detalhes em SPRINT_01.

## 2026-12-09 — CI backend verde, próxima etapa no frontend

O backend d7c8181ef31a34cdcfabf1de9ca4d20ccd1b20ef passou em auditoria, instalação, build e testes no [CI Node 22](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48351263028), job 148472172813. A simulação local no frontend zerou os alertas, mas teve 27 diagnósticos de compilação. O manifesto e lockfile do frontend remoto ainda estão na base anterior. Retomar pela migração dos contratos dos formulários descrita em SPRINT_01. Homologação e integração real com PostgreSQL seguem pendentes.

## 2026-12-09 — Dependências aprovadas nos dois repositórios

Frontend 05620a53420a228f252d718532a6cec6b5e0f412, [CI 48383121655](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48383121655), job 148586250391, aprovou auditoria, npm ci, build, 11 testes e typecheck. Backend d7c8181 teve o gate confirmado no run 48351263028. Retomar REC-004/005/007 com PostgreSQL descartável, cadastro/login, consulta de identidade, expiração/logout e isolamento. Permanece pendente a homologação no navegador e no banco. Lint completo do frontend tem 47 erros e 3 avisos fora do diff de remediação.

## 2026-12-09 — Integração do backend com banco descartável

Backend 4e731ca808f15015269e6992dff87dae1e499f1e passou em prontidão, cadastro, login, identidade, expiração e isolamento de contas com PostgreSQL descartável. A incompatibilidade entre gerador e runtime do Prisma foi corrigida. Próximo passo: homologar sessão/logout no navegador com banco de teste e ampliar o isolamento para os demais recursos prioritários. Revogação antecipada continua no backlog.

GitHub Actions [48384282489](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48384282489), job 148590379445, confirmou auditoria, instalação limpa, build, testes de autenticação, migrações e teste de integração no serviço PostgreSQL 17 descartável.

## 2026-12-09 — Sessão local e logout verificados
Frontend 2ef1e105d799b0909ff662950e39e441b837dbca, [CI aprovado](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48387558879). Cadastro, login, recarga, logout, retorno à tela de login e isolamento de conta entre duas sessões no mesmo navegador foram verificados com PostgreSQL descartável. O frontend recuperou o acesso às consultas e ações financeiras do modo local. A prova usou API na mesma origem em /api. Retomar integração do onboarding e das preferências do modo local, ampliar isolamento de demais recursos e validar fluxo de dados antes da homologação.

## 2026-12-09 — Onboarding local verificado no Chromium
Frontend de6d4d0d1c7bddd348e029d6484e983060ed0558. O fluxo de oito etapas foi concluído com PostgreSQL descartável, incluindo criação da primeira conta. Idioma, tema, moeda, nome e conclusão persistiram após novo login. Próxima entrega: ampliar isolamento com duas identidades para transações, orçamentos e demais recursos prioritários e preparar a homologação. Reinício do onboarding ainda sem teste específico no navegador.

[CI frontend 48388761635](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48388761635), job 148606396676, aprovou auditoria, instalação, build, 11 testes e TypeScript.

## 2026-12-09 — Isolamento financeiro e reinício verificados
Backend 2f83221853fa0b481e7d5db3bc8593cdccb1d41e: transações, orçamentos, resumo de orçamento e metas tiveram isolamento exercitado com duas contas locais no PostgreSQL descartável. Frontend b90afb3801315c9dff96e75a808eb88c53d6ec2b: mudança de país e reinício do onboarding em Configurações passaram no Chromium. A conta existente e a moeda foram preservadas. Restam cobertura de isolamento dos recursos fora desse conjunto e homologação controlada. Revogação antecipada de sessão permanece pendente.

Backend [CI 48389511690](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48389511690), job 148609117747, aprovado com PostgreSQL 17. Frontend [CI 48389727574](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48389727574), job 148609888385, aprovou auditoria, build, 11 testes e TypeScript.

## 2026-12-09 — Revogação local implementada
Backend 35cf69f9b2d8a3b3a2dafb56a990bab84fe00d21 e frontend 5abdc49882272aaf9cd83e76f792296a1f2d40fb. O logout local revoga somente a sessão que o iniciou. Aplicar a migração do backend antes de ativar a versão do frontend que faz logout via API. Sessões locais anteriores à migração deverão autenticar novamente. Próxima etapa: ampliar cobertura de isolamento aos recursos fora das provas atuais e preparar homologação controlada.

[CI backend 48391742691](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48391742691), job 148617170005, aprovou migrações, build, auditoria e testes com PostgreSQL 17. [CI frontend 48391772805](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48391772805), job 148617276825, aprovou auditoria, build, TypeScript e 11 testes.

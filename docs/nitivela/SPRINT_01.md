# Sprint 01 — auditoria inicial
2026-12-08

- Consultados manifests, lockfiles (cabeçalhos), README e especificação dos dois repos.
- Backend LICENSE MIT confirmado (O Primo Dev 2026); frontend README declara MIT, LICENSE no caminho consultado retornou 404. Auditar demais caminhos e dependências.
- Backend package.json 0.5.0-beta versus lockfile 0.4.0-beta; divergência de metadados, impacto no npm ci ainda não testado.
- Frontend sem script explícito de typecheck; Firebase ainda presente. CI.yml não localizado no caminho consultado, outros workflows não inventariados.
- Defeito crítico em auth.routes.ts: fragmentos duplicados inseridos no dummy hash, sintaxe comprometida. Corrigido com join literal seguro, preservando rotas. Commit c94a69e316a68f62b1ede8641de9ebf72127c078; leitura posterior idêntica ao conteúdo enviado. Build e testes não executados.
- Causa imediata: corrupção textual da alteração anterior; causa raiz do mecanismo ainda não comprovada. Prevenção: evitar substituição textual com expansão de marcadores, verificar diff, sintaxe e build antes de aprovar.
- app.ts ainda inicializa Firebase incondicionalmente, permite origens do projeto original em produção e usa trustProxy=true; revisar antes de exposição pública.
- Próximos passos: CI reproduzível, testes de autenticação, integração frontend, revisão de isolamento e configuração. Nenhum deploy ou gasto autorizado/realizado nesta etapa.

## Continuação — independência local
- cee3a5dda4202a7fdda76484040167e93a58d216: inicialização Firebase e autorização implícita dos domínios legados condicionadas ao modo firebase.
- a3f4caaac839fc5d94f2d06cecbf4673ebe8ddc0: logs Firebase emitidos somente no modo correspondente.
- Ambos os arquivos foram relidos e comparados integralmente após escrita. Build e testes ainda não executados. CORS em desenvolvimento continua permissivo; trustProxy e demais dependências ainda requerem revisão. Sem deploy, gastos ou alteração em main.

## Testes unitários e CI
- 12bfe95994bfb24b97a3958bdac807ccfc629f1d: testes de senha e JWT (hash, salt, limites, adulteração, expiração, audiência, emissão futura).
- 6cd85e853db103016ef1e9702899aa4dadb29e7b: comando npm run test:auth.
- 03492fb7a0a6e15bed863f188e7674d2f9cdd3e7: workflow backend Node 22, npm ci, build, test:auth, permissões somente leitura, timeout 10 min. Credenciais fictícias, sem banco real ou Firebase. Consulta de runs por commit/evento push retornou lista vazia; execução não comprovada. Verificar franquia gratuita e habilitação do Actions antes de novas execuções; nenhum gasto autorizado. Testes de integração e frontend pendentes.

## Marco de validação CI-001
Run 48133284651, job 147714922824, commit 03492fb7a0a6e15bed863f188e7674d2f9cdd3e7. GitHub confirmou job completed/success e passos npm ci, npm run build e npm run test:auth com success. Evidência: https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48133284651 . Não comprova integração com PostgreSQL, isolamento, frontend ou homologação. Cobrança/franquia ainda não verificada.

## Controle financeiro e CI frontend
2026-12-08: capturas fornecidas pelo titular confirmam GitHub Free, Actions faturável US$0, orçamento Actions US$0 no escopo da conta, bloqueio ao atingir limite marcado, alertas ativos e ausência de método de pagamento. Compute US$0,10/12,00 e armazenamento 0,5/0,5 GB (arredondado). Não cadastrar pagamento; preservar outros projetos. Frontend CI commit 35dcc6404e30d58ce29a12451b94d92c39e7f542: Node 22, npm ci, build, typecheck, sem cache/artefatos persistentes. Backend CI commit 5cb727f97b68d9e741535dc612f918f1e49515b6: remove cache e ignora pushes exclusivamente documentais, assim como frontend. Ambos os workflows relidos e comparados. Execuções novas ainda pendentes de confirmação.

## Frontend: estabilização e regressão financeira
Backend CI 48134362863 aprovado (npm ci, build, test:auth), sem cache. Frontend CI 48134350133 e 48134553334: build aprovado, typecheck reprovado antes e depois do suporte ao token local (dce5f882c9d56d0df123885e28ec17b79d138773). Correções 8080ce54a847da6b307239ddc69642a75bc45a9a e bb89f4fd533bbc37024bdd4e12798c6907f5aba8 removem comparações redundantes sem alterar filtros. CI 48135393274: 84 diagnósticos TS restantes. fdfdd9d4c6b66a47d5ab96f4f73a4d34cd2006b6 remove estado de hover sem uso. Auditoria de accountBalance.ts identificou Math.max(0, totalBalance - allocatedBalance) capaz de ocultar saldo negativo quando disponível não é informado; também há reconciliação silenciosa do total, a investigar. Testes 482a81a12d24e83d99970d10d7e972d9a3a5f9f8 cobrem cinco cenários; CI c0fde5635de79af09b5527e0d460e0bc4b8e58b2 executa testes via esbuild e node:test. Run 48141751899 em andamento na consulta. Nenhuma correção de cálculo aplicada antes da evidência Red. Não desativar typecheck nem mascarar divergências financeiras. Sem homologação, merge ou gasto autorizado.

### FIN-001 — Saldo negativo ocultado: Red–Green comprovado
Red: frontend run 48141751899, 3/5 aprovados; falharam saldo negativo legado e saldo total negativo. Causa: clamp Math.max(0, totalBalance - allocatedBalance). Correção mínima 3c1924e6b7d548f6493e9e98c85c3a53d6f83a81 remove clamp. Green: run 48144288367, job 147753937117, npm ci e build aprovados, 5/5 testes financeiros aprovados, zero falhas financeiras. Typecheck permanece reprovado com 83 diagnósticos. Escopo da evidência limitado aos cinco testes unitários; integração, reconciliação de totais e homologação pendentes. Main preservada.


## 2026-12-09 — Frontend stabilization and financial regression evidence

- TypeScript diagnostics: 83 → 79 → 77 → 64 → 60 → 23 → 17 (latest run 48316998415). Baseline 84; reduction 67 diagnostics (79.8%). Build passes; strict typecheck still blocks release.
- Account ID guards and central balance consumer: 9b1227a, f4f1baa, bc84968. Redundant credit enum checks: 5e0f401.
- Dashboard required props and preview regression correction: 8df729d, 19a3348, 07743ff, 4466c46.
- Translation shadowing and category metadata: 13b35cc, 0f090fc, 0bdaabb, e9c624f, 038f5c7, 52ca073. Nullable transaction filtering: 00e3c0a, cc57cd4.
- Pagination cache isolation and ID deduplication: ab7ee9f; strict response envelope validation: a442ecc. Dedicated tests and backend integration still pending.
- Split editing: f5f7941 (commit on blur); integer cents: f7ba9ab; shared utility and integration: 165fbde, 819c9c0; tests and CI: c9f7e68, 5df5f29.
- Evidence: https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48316998415 — npm ci, build, five balance tests and three split tests passed; split property loop covers 20,020 combinations. Typecheck failed with 17 diagnostics.
- Limitations: unit tests do not establish UI, database, authorization, or end-to-end correctness. Split feature is inherited; individual-only launch scope remains unchanged. Invalid dates silently omitted and inferred transaction types require further audit. No main merge or deployment. No paid expenditure authorized.


## 2026-12-09 — Gate CI frontend aprovado
Frontend SHA 71ff817600e4b4df0f8590b3b139085363d45e5f; run 48325698300 (nº 51), job 148380053314, completed/success. npm ci, build, 5/5 testes de saldo, 3/3 testes de divisão e tsc --noEmit aprovados no mesmo job. Diagnósticos 84 → 0. Evidência: https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48325698300 . Correção de regressão sintática e preservação de TRANSFER/ALLOCATION em Reports: 197feec; contratos de tradução: 70abf1a, 10d3f59, 991f906, e4cd1f0, 6daaa45, 8d837c5, 71ff817. Testes específicos de classificação de relatórios, integração DB, isolamento, UI e homologação permanecem pendentes. Orçamento autorizado zero; billing atual não consultado. Próxima atividade REC-004/005: autenticação local ponta a ponta. Sem merge ou deploy.

## 2026-12-09 — Security Gate bloqueado
Backend CI 10, run 48331440195, SHA 40b80cbf6c2d1314624038e94395da25d108cb7b: npm audit --audit-level=high falhou; 52 vulnerabilidades (5 críticas, 27 altas, 19 moderadas, 1 baixa). Instalação/build/testes não executados neste run. Não é evidência de comprometimento. P0: remediar dependências diretas/transitivas com lockfile regenerado e revisão de compatibilidade; não usar audit fix --force indiscriminadamente. Manter gate bloqueante. Evidência https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48331440195 . Sem deploy.

## 2026-12-09 — Continuação da remediação
- Backend: a simulação Fastify 5, Firebase Admin e ESLint no run 48337285652 apontou quatro alertas altos, nas cadeias Effect / Prisma e Zod. O candidato permaneceu fora do manifesto e lockfile da aplicação. Commit dd60b746faafe6bcf50a141e4cbd92b3a4847ea4 testa um override limitado ao Effect usado por @prisma/config, com resolução sem scripts. Compatibilidade e resultado do novo run ainda pendentes nesta revisão.
- Frontend: run 48333303002 bloqueado com 12 alertas altos e 6 moderados. npm ci e testes foram pulados. O typecheck executou sem dependências e acusou falta do compilador. Commit 05b3a8a212b541a523435e6f948d1299169bf488 condiciona o passo à instalação bem-sucedida e mantém o gate bloqueante.
- Prioridade pendente: validar o override e a migração de Zod com os consumidores de schemas e Swagger, depois repetir build e testes. Sem homologação ou deploy.

- Resultado posterior: no [run 48345301566](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48345301566), a resolução do candidato concluiu e a auditoria caiu de quatro alertas altos para um, Zod. O override de Effect continua em simulação. O gate, a compilação e a homologação do produto seguem pendentes.

## 2026-12-09 — Remediação backend validada localmente

- Na base 3380437, a auditoria local apontou 22 alertas no backend, sendo 7 altos, e 18 no frontend 05b3a8a, sendo 12 altos. O conjunto atualizado de Fastify 5, plugins, Firebase Admin, ESLint, Zod 4 e override de Effect zerou a auditoria do backend.
- A compilação inicial encontrou incompatibilidades de tipos no Firebase Admin e na resposta 401 de feedback. A migração adotou as entradas modulares do SDK, declarou a resposta e preservou a aceitação de GUIDs dos schemas anteriores. O conversor Zod/Swagger sem consumidores foi removido. O mínimo documentado passou a Node 22.13 na série 22 ou Node 24+.
- Validação local com Node 24.22.3: instalação limpa, build, auditoria sem alertas e 5/5 testes aprovados. A inicialização em memória validou saúde, modo local, rejeição de credenciais inválidas e documento OpenAPI. PostgreSQL real, Firebase legado e navegador seguem pendentes.
- Frontend: pendências concentram-se em Firebase/Firestore/gRPC, ESLint/TypeScript ESLint/minimatch, React Router e Zod. Gate de liberação continua bloqueado.

## 2026-12-09 — CI backend aprovado e candidato frontend auditado

- Backend commit d7c8181ef31a34cdcfabf1de9ca4d20ccd1b20ef, run [48351263028](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48351263028), job 148472172813. No mesmo job Node 22, auditoria bloqueante, npm ci, build e test:auth aprovados.
- Candidato frontend local sobre 05b3a8a: Zod 4.6.7, @hookform/resolvers 5.9.2, react-hook-form 7.93.0, react-router-dom 7.18.7, eslint 9.39.5, @typescript-eslint/parser e eslint-plugin 8.75.0, e override de @grpc/grpc-js ^1.13.6 restrito a @firebase/firestore. A auditoria local caiu de 18 alertas para zero, mas o typecheck encontrou 27 diagnósticos. O candidato não foi integrado.
- Principais incompatibilidades do frontend: tipos de entrada e saída do resolver nos formulários de contas, orçamento, onboarding, transação, recorrências e metas, além da migração de required_error no Zod. Resolver os contratos dos formulários preservando transformações e validar configuração e plugins do ESLint com uma versão suportada antes de promover. Depois, repetir instalação limpa, auditoria, build, testes financeiros e typecheck.

## 2026-12-09 — Remediação do frontend aprovada

- Frontend 05620a53420a228f252d718532a6cec6b5e0f412, [run 48383121655](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48383121655), job 148586250391: auditoria bloqueante, instalação limpa, build, oito testes financeiros, três testes de schemas e typecheck aprovados em Node 22. Localmente, npm audit retornou zero alertas e o typecheck caiu de 27 diagnósticos do candidato para zero.
- A migração separou tipos de entrada e saída no React Hook Form e preservou normalização de datas, GUIDs legados, saldo negativo, regras de transferência e mensagens traduzidas. ESLint atualizado para 10 e configuração plana. Lint completo segue com 47 erros e 3 avisos em arquivos fora do diff. A compatibilidade dos formulários no navegador e a integração PostgreSQL não foram homologadas.
- As duas branches de engenharia passaram pelo gate de dependências. Próxima etapa REC-004/005/007: validar autenticação local ponta a ponta com PostgreSQL descartável e verificar isolamento entre usuários antes da homologação.

## 2026-12-09 — Auth local com PostgreSQL descartável

- Backend 4e731ca808f15015269e6992dff87dae1e499f1e. Banco local descartável em loopback, dados sintéticos, 20 migrações aplicadas em banco novo. A primeira prova retornou 503 em /ready. A geração Prisma 7.10.1 com runtime 7.2.0 referenciava um módulo ausente. CLI, cliente e adaptador foram fixados na mesma versão, e o adaptador passou a gerenciar seu próprio pool.
- A prova após a correção validou prontidão, cadastro concorrente com e-mail normalizado, login e senha incorreta, perfis e domicílios distintos, rejeição de token expirado e sem sessão, leitura da conta pelo titular, e rejeição de leitura, alteração e consulta de domicílio por outro usuário. O saldo persistido permaneceu 125 após a alteração rejeitada. O servidor local de teste foi encerrado.
- Auditoria npm local sem alertas, TypeScript aprovado, cinco testes da suíte de autenticação e um teste de integração aprovado. Logout, sessão no navegador e cobertura de isolamento nos demais recursos ficam para a etapa seguinte. A prova não exercita revogação antecipada no servidor.

GitHub Actions [48384282489](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48384282489), job 148590379445, confirmou auditoria, instalação limpa, build, testes de autenticação, migrações e teste de integração no serviço PostgreSQL 17 descartável.

## 2026-12-09 — Sessão local validada no navegador
- Frontend 2ef1e105d799b0909ff662950e39e441b837dbca. O login local liberava a navegação, mas consultas e ações financeiras ainda verificavam apenas a sessão Firebase. A autenticação passou a expor um indicador que reconhece a identidade local, e os consumidores financeiros e o seletor de domicílio passaram a usá-lo.
- Prova local com Chromium, frontend compilado, API e PostgreSQL descartável, sem Firebase ou dados reais. A API foi encaminhada pela mesma origem em /api para respeitar a política de conteúdo vigente. O Chromium do ambiente estava incompleto, então o executor usou um binário temporário separado das dependências do projeto.
- O navegador confirmou redirecionamento sem sessão, cadastro, senha inválida, login, exibição de conta persistida, ausência do token no localStorage/sessionStorage, perda da sessão ao recarregar, logout e bloqueio da rota protegida. No mesmo navegador, o segundo usuário não recebeu nem viu a conta do primeiro. A confirmação de expiração do token permanece na suíte backend.
- [CI frontend](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48387558879), job 148602072975, aprovou auditoria, npm ci, build, 11 testes e TypeScript. O teste do navegador foi local. Revogação antecipada no servidor e cobertura de isolamento dos demais recursos seguem pendentes.

## 2026-12-09 — Onboarding e preferências locais

- Frontend de6d4d0d1c7bddd348e029d6484e983060ed0558. Identidades locais passam a abrir, percorrer, concluir e poder reiniciar o onboarding. Tema, idioma e moeda reconhecem a identidade local ao buscar e salvar preferências.
- A moeda escolhida passou a ser enviada no campo baseCurrency, reconhecido pela API. Ao reabrir o fluxo, uma moeda explicitamente salva tem precedência sobre a sugestão do país. A resposta de preferências atualiza o contexto de moeda após a gravação.
- Prova no Chromium com PostgreSQL descartável. Um usuário sintético avançou pelas oito etapas, escolheu inglês, tema escuro e USD, informou nome de exibição e criou a primeira conta dentro do onboarding. Após logout e novo login, GET /users/me confirmou locale en-US, tema dark, moeda USD, nome e conclusão. A página reaplicou o tema e a moeda e não reabriu o onboarding. O serviço local foi encerrado. Reinício do onboarding não exercitado no navegador.
- Etapa seguinte permanece sendo cobertura de isolamento dos demais recursos e homologação controlada. A prova de navegador não integra o workflow.

[CI frontend 48388761635](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48388761635), job 148606396676, aprovou auditoria, instalação, build, 11 testes e TypeScript.

## 2026-12-09 — Isolamento financeiro e reinício da configuração inicial
- Backend 2f83221853fa0b481e7d5db3bc8593cdccb1d41e. Integração com dois usuários locais comprovou isolamento em transações, orçamentos e metas de economia. As listas pessoais ficaram vazias para o segundo usuário. Consulta ao domicílio alheio, leitura, alteração e exclusão de registros alheios retornaram 403. Valores originais foram conferidos pelo titular após as tentativas. O resumo exibiu limite 400 e gasto 25 ao titular, e totais zero ao segundo usuário na própria sessão.
- O primeiro teste revelou que as respostas 201 de orçamento e meta devolviam objeto vazio, embora a gravação ocorresse. Os schemas agora preservam os dados da criação e do resumo de orçamento. Após a alteração passaram os quatro subtestes e o teste principal.
- Frontend b90afb3801315c9dff96e75a808eb88c53d6ec2b. A tela Configurações passou a reconhecer usuários locais ao mudar o país ou reiniciar o onboarding. No Chromium, com PostgreSQL descartável, o país mudou para Equador e o reinício retornou à primeira etapa. A API confirmou o estado reiniciado e a presença da conta existente. Ao avançar para país e moeda, USD permaneceu selecionado. O serviço local foi encerrado.

Backend [CI 48389511690](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48389511690), job 148609117747, aprovado com PostgreSQL 17. Frontend [CI 48389727574](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48389727574), job 148609888385, aprovou auditoria, build, 11 testes e TypeScript.

## 2026-12-09 — Revogação da sessão local no servidor
- Backend 35cf69f9b2d8a3b3a2dafb56a990bab84fe00d21. Migração 20261209200000 adiciona sessões locais no PostgreSQL. Cada login ou cadastro bem-sucedido registra um identificador derivado do token por SHA-256 e sua validade. A autorização exige assinatura válida e sessão ativa. Logout elimina o registro da sessão atual. Sessões expiradas do usuário são removidas na próxima emissão.
- A integração confirmou 204 no logout, 401 nas rotas de identidade e conta com o token anterior, 200 com outra sessão do mesmo usuário e 200 para o segundo usuário. Os outros cenários de isolamento e expiração também passaram. Tokens emitidos antes desta mudança exigirão novo login quando a versão for implantada.
- Frontend 5abdc49882272aaf9cd83e76f792296a1f2d40fb. O logout aguarda a API local. No Chromium, com PostgreSQL descartável, uma resposta 503 simulada preservou a sessão para nova tentativa. Após 204, o navegador voltou à tela de login e a API rejeitou o token anterior com 401. Cadastro, onboarding, login novamente e Configurações também passaram nessa execução. O serviço local foi encerrado.

[CI backend 48391742691](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48391742691), job 148617170005, aprovou migrações, build, auditoria e testes com PostgreSQL 17. [CI frontend 48391772805](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48391772805), job 148617276825, aprovou auditoria, build, TypeScript e 11 testes.

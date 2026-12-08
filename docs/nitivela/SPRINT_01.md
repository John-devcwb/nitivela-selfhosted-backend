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
Run 48133284651, job 147714922824, commit 03492fb7a0a6e15bed863f188e7674d2f9cdd3e7. GitHub confirmou job completed/success e passos npm ci, npm run build e npm run test:auth com success. Evidência: https://github.com/John-devcwb/recta-selfhosted-backend/actions/runs/48133284651 . Não comprova integração com PostgreSQL, isolamento, frontend ou homologação. Cobrança/franquia ainda não verificada.

## Controle financeiro e CI frontend
2026-12-08: capturas fornecidas pelo titular confirmam GitHub Free, Actions faturável US$0, orçamento Actions US$0 no escopo da conta, bloqueio ao atingir limite marcado, alertas ativos e ausência de método de pagamento. Compute US$0,10/12,00 e armazenamento 0,5/0,5 GB (arredondado). Não cadastrar pagamento; preservar outros projetos. Frontend CI commit 35dcc6404e30d58ce29a12451b94d92c39e7f542: Node 22, npm ci, build, typecheck, sem cache/artefatos persistentes. Backend CI commit 5cb727f97b68d9e741535dc612f918f1e49515b6: remove cache e ignora pushes exclusivamente documentais, assim como frontend. Ambos os workflows relidos e comparados. Execuções novas ainda pendentes de confirmação.

## Frontend: estabilização e regressão financeira
Backend CI 48134362863 aprovado (npm ci, build, test:auth), sem cache. Frontend CI 48134350133 e 48134553334: build aprovado, typecheck reprovado antes e depois do suporte ao token local (dce5f882c9d56d0df123885e28ec17b79d138773). Correções 8080ce54a847da6b307239ddc69642a75bc45a9a e bb89f4fd533bbc37024bdd4e12798c6907f5aba8 removem comparações redundantes sem alterar filtros. CI 48135393274: 84 diagnósticos TS restantes. fdfdd9d4c6b66a47d5ab96f4f73a4d34cd2006b6 remove estado de hover sem uso. Auditoria de accountBalance.ts identificou Math.max(0, totalBalance - allocatedBalance) capaz de ocultar saldo negativo quando disponível não é informado; também há reconciliação silenciosa do total, a investigar. Testes 482a81a12d24e83d99970d10d7e972d9a3a5f9f8 cobrem cinco cenários; CI c0fde5635de79af09b5527e0d460e0bc4b8e58b2 executa testes via esbuild e node:test. Run 48141751899 em andamento na consulta. Nenhuma correção de cálculo aplicada antes da evidência Red. Não desativar typecheck nem mascarar divergências financeiras. Sem homologação, merge ou gasto autorizado.

### FIN-001 — Saldo negativo ocultado: Red–Green comprovado
Red: frontend run 48141751899, 3/5 aprovados; falharam saldo negativo legado e saldo total negativo. Causa: clamp Math.max(0, totalBalance - allocatedBalance). Correção mínima 3c1924e6b7d548f6493e9e98c85c3a53d6f83a81 remove clamp. Green: run 48144288367, job 147753937117, npm ci e build aprovados, 5/5 testes financeiros aprovados, zero falhas financeiras. Typecheck permanece reprovado com 83 diagnósticos. Escopo da evidência limitado aos cinco testes unitários; integração, reconciliação de totais e homologação pendentes. Main preservada.

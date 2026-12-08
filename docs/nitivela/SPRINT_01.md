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

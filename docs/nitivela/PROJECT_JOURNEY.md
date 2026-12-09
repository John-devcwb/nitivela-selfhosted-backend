# Nitivela — Jornada do projeto
2026-12-09 | Cronologia retrospectiva parcial.
## Origem
John buscou independência do Lovable após experiência relatada de consumo de créditos e duplicidades. Escolheu evolução de base existente, sem reconstrução integral.
## Estratégia e identidade
17 decisões /grill-me consolidaram produto individual, gratuito inicialmente, importação supervisionada, inteligência financeira e lançamento progressivo. Recta descartado por ser nome original; Clarevo por conflito; Nitivela aprovado após triagem e consulta INPI relatada. Identidade institucional registrada.
## 08/12/2026 — Fundação
Especificação backend 8e4c368 e referência frontend 5b472a2. Autenticação local parcial, correção de corrupção textual, CI Node22, testes de senha/JWT. Backend run 48133284651 aprovado no escopo build/unitário. Controles de orçamento GitHub relatados por capturas: US$0, stop usage, sem pagamento.
## 08–09/12/2026 — Estabilização
Frontend build aprovado, 84 diagnósticos TS na linha de base registrada. FIN-001 Red run 48141751899 e Green 48144288367; saldo negativo preservado. Divisão em centavos com 20.020 combinações. Run 48316998415: 8/8 testes, build aprovado, 17 diagnósticos restantes, redução 79,8%. Correções posteriores de traduções, preferências e identidade conferidas no Git, sem CI confirmado nesta conversa.
## 09/12/2026 — Continuidade
Interrupções de execução conversacional motivaram novo chat. Relato de 17/17 tratados por inspeção não comprova compilador. Handover backend fb0465e e referência frontend 947d268 formalizaram retomada. Documentos complementares preservam narrativa e aprendizado.
## Próximo capítulo
Reconciliar HEAD e CI, alcançar pipeline verde, integrar autenticação local, validar integridade/isolamento, homologar uso pessoal. Não afirmar lançamento ou conclusão. Datas intermediárias e diálogo integral não recuperados; usar histórico Git para cronologia precisa.

## 09/12/2026 — Atualização de segurança backend
A atualização conjunta do Fastify, Zod e demais dependências passou na auditoria local sem alertas. O teste de inicialização confirmou o modo local e o contrato OpenAPI. O frontend permanece bloqueado pelos alertas altos. Ver SPRINT_01 para escopo e evidências.

O CI Node 22 confirmou a remediação do backend no run 48351263028. A simulação do frontend zerou os alertas, com 27 diagnósticos de compilação pendentes antes de aceitar o conjunto de dependências.

## 09/12/2026 — Gate de dependências aprovado nos dois repos
O frontend passou em auditoria, build, 11 testes e typecheck após a migração dos contratos de formulário. O backend já havia passado em CI. Próximo marco: testar autenticação local e isolamento com banco descartável.

## 09/12/2026 — Primeira prova com banco descartável

O teste com PostgreSQL expôs uma incompatibilidade de versões do Prisma que passava na compilação. Após alinhar as dependências, cadastro e login locais, expiração e isolamento de contas passaram com dois usuários fictícios.

GitHub Actions [48384282489](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48384282489), job 148590379445, confirmou auditoria, instalação limpa, build, testes de autenticação, migrações e teste de integração no serviço PostgreSQL 17 descartável.

## 09/12/2026 — Sessão local no navegador
A prova no Chromium revelou guardas financeiros que dependiam do Firebase. A correção habilitou o modo local e o teste confirmou conta persistida, logout e isolamento entre duas sessões consecutivas.

## 09/12/2026 — Onboarding local
O primeiro acesso com identidade local passou a abrir a configuração inicial. Uma prova no Chromium concluiu as oito etapas e restaurou as escolhas após novo login.

[CI frontend 48388761635](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48388761635), job 148606396676, aprovou auditoria, instalação, build, 11 testes e TypeScript.

## 09/12/2026 — Isolamento financeiro e reinício
Testes com dois usuários confirmaram isolamento de transações, orçamentos e metas e detectaram respostas vazias na criação. Após a correção, o CI passou. No navegador, a conta existente foi preservada ao reiniciar a configuração inicial.

Backend [CI 48389511690](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48389511690), job 148609117747, aprovado com PostgreSQL 17. Frontend [CI 48389727574](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48389727574), job 148609888385, aprovou auditoria, build, 11 testes e TypeScript.

## 09/12/2026 — Logout revoga a sessão local no servidor
O token do navegador que fez logout deixou de autorizar a API. Outra sessão do mesmo usuário permaneceu válida. A interface permitiu repetir o logout diante de indisponibilidade simulada.

[CI backend 48391742691](https://github.com/John-devcwb/nitivela-selfhosted-backend/actions/runs/48391742691), job 148617170005, aprovou migrações, build, auditoria e testes com PostgreSQL 17. [CI frontend 48391772805](https://github.com/John-devcwb/nitivela-selfhosted-frontend/actions/runs/48391772805), job 148617276825, aprovou auditoria, build, TypeScript e 11 testes.

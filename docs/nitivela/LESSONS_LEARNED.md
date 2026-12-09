# Nitivela — Aprendizados e prevenção
2026-12-09 | Evidências detalhadas em SPRINT_01.md e HANDOVER.md.
| Ocorrência | Aprendizado | Regra preventiva |
|---|---|---|
| Corrupção textual auth.routes.ts, corrigida c94a69e | Substituições com marcadores podem expandir conteúdo indevidamente | Operações seguras, diff, releitura, build e teste |
| FIN-001 saldo negativo ocultado | Clamp em zero mascara dívida | Testes Red–Green; preservar sinais e rastreabilidade |
| Divisão monetária com arredondamento | Última parcela pode ficar negativa | Distribuir centavos inteiros, testar conservação e limites |
| Tipagem frouxa e traduções sombreadas | Build Vite não comprova TypeScript | CI estrito; contratos canônicos; sem casts para ocultar erro |
| Cache de transações | Dedup visual não prova idempotência persistente | Escopo de filtros, ID, testes de integração e importação |
| Identidade Firebase versus banco | UID externo não equivale a ID interno | Identidade da API; validar isolamento |
| Preferências persistidas | JSON externo pode ser inválido | Validar campos e fallback apenas para configuração não financeira |
| Limites gratuitos | Cache e CI redundante consomem recursos | Sem artefatos persistentes; ignorar docs; agrupar mudanças |
| Respostas de avanço sem execução | Planejamento não é implementação | Executar ferramentas, relatar erros reais, não inventar progresso |
| Transferência incompleta entre chats | Contexto conversacional não é fonte durável | Handover versionado, reconciliar HEAD e CI |
## Riscos ainda abertos
Reconciliação silenciosa de saldos; possível dupla contagem de recorrências; classificação de tipos desconhecidos; datas inválidas omitidas; integração de paginação; segurança e autenticação; testes UI/DB/E2E. Hipóteses não são defeitos comprovados sem investigação.

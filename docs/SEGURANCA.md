# Segurança de dados do Nitivela

Base verificável, sem promessa de segurança absoluta. Cada item abaixo tem
teste automatizado ou foi conferido no código na rodada de 11/12/2026.

## O que a base cobre

- Isolamento entre households: toda rota de dados exige membership e
  escopa a consulta pelo household. Acesso cruzado retorna o mesmo erro
  de não encontrado de um household inexistente, sem vazar existência.
  Teste de integração em `tests/data-security.test.ts`.
- Autenticação: senha local com scrypt salgado e custo alto, mínimo de
  12 caracteres, token local HS256 com expiração de 8 horas e claims
  validadas, comparação em tempo constante. Login e cadastro com rate
  limit de 5 por minuto e mensagem genérica que não revela se o e-mail
  existe. E-mail já cadastrado nunca é religado a outro uid.
- Entrada hostil: validação zod nas rotas, corpo limitado a 8 MiB,
  importação e colagem com limites de tamanho, linhas e comprimento,
  PDF tratado como hostil com limite de bytes, páginas e itens, SQL
  sempre parametrizado, comando sem shell com allowlist, URL de anexo
  só http ou https, exportação CSV com neutralização de fórmula.
- Resposta mínima: schema de resposta explícito nas rotas, só campos da
  tela. Hash de senha, hash de código de convite e token nunca saem da
  API nem vão para o log, que tem redação de credenciais.
- Transporte e cabeçalhos: helmet, CORS restrito em produção,
  documentação da API fechada em produção sem credenciais, erro para o
  cliente sem stack em produção.
- LGPD na prática: exportar os próprios dados em Ajustes, num arquivo
  JSON com contas, transações, orçamentos, metas, dívidas e categorias.
  Excluir a conta pede o e-mail digitado, conferido no servidor, apaga
  os households pessoais em cascata, remove a participação nos
  compartilhados e derruba a sessão, porque o usuário deixa de existir.
- Backup: `scripts/backup-db.sh` e `scripts/restore-db.sh`, sem
  credencial no código. Restauração pede confirmação explícita e deve
  ser conferida num banco descartável antes de valer para produção.

## Risco residual e decisões antes de abrir para terceiros

- Criptografia em repouso depende do provedor do banco e do disco.
  Recomendação: confirmar no provedor escolhido e guardar backup fora
  do servidor, com acesso restrito e cópia cifrada.
- Sem 2FA hoje. Recomendação: TOTP opcional antes do cadastro público,
  depois da recuperação de senha segura.
- Sem monitoramento e alerta de abuso. Recomendação: log estruturado
  com alerta de erro e de rate limit antes da beta fechada.
- Auditoria de dependências: o `npm audit` está bloqueado no ambiente
  de desenvolvimento atual, sem contagem confiável. Recomendação: gate
  de `npm audit --audit-level=high` no CI e atualização mensal dentro
  do semver. Majors defasadas inventariadas: zod 3 para 4, react 18
  para 19, firebase 12 para 13, pdfjs-dist pinado por compatibilidade.
- Backup automático agendado, retenção, RPO e RTO são decisão de
  infraestrutura. Recomendação: backup diário automático com retenção
  de 30 dias e restauração testada uma vez por mês, antes da beta.
- Token local é stateless: revogar uma sessão individual antes das 8
  horas exige lista de revogação ou troca do segredo. Excluir a conta
  derruba a sessão na hora.

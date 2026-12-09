# Nitivela — especificação e memória do projeto v1.0
Data: 2026-12-08. Nome aprovado por John após consulta ao INPI relatada sem registros encontrados; não equivale a registro concedido. Domínios e busca de similaridade ainda não confirmados. Recta é o projeto original, não nossa marca; preservar licenças e atribuições.

## Identidade
Slogan: Clareza para evoluir.
Missão: Simplificar a gestão financeira pessoal, transformando dados em informações confiáveis, acessíveis e inteligentes, para que cada pessoa tenha autonomia, clareza e segurança em suas decisões financeiras.
Visão: Tornar-se uma referência em inteligência financeira pessoal, reconhecida pela confiabilidade, inovação, simplicidade e capacidade de transformar a relação das pessoas com o dinheiro.
Valores: integridade e transparência; autonomia financeira; segurança e privacidade; simplicidade inteligente; inovação com propósito; excelência e melhoria contínua; acessibilidade e sustentabilidade; respeito ao usuário.
Propósito: Transformar clareza financeira em liberdade de escolha.
Proposta de valor: Uma plataforma que organiza, automatiza e transforma suas informações financeiras em conhecimento, permitindo controlar o presente e planejar o futuro com confiança.
Posicionamento: inteligência financeira pessoal. Identidade visual definitiva pendente.

## Decisões aprovadas no /grill-me
- D01 B: produto pessoal com potencial comercial.
- D02 B: evolução incremental, preservar funcionalidades.
- D03 B: custo zero prioritário; despesas somente com autorização.
- D04 C: cadastro público futuro.
- D05 A: finanças individuais, sem compartilhamento inicial.
- D06 C: importação híbrida progressiva, manual e arquivos OFX/CSV/XLSX/PDF; imagens depois; Open Finance futuro.
- D07 C: automação supervisionada adaptativa, regras determinísticas e aprendizado de correções, sem IA paga obrigatória.
- D08 B: módulo separado de dívidas e reembolsos, conciliação manual.
- D09 C: dashboard central de inteligência, planejamento, projeções e alertas progressivos.
- D10 B: PWA responsiva instalável.
- D11 A: exportação e backup manual no uso pessoal.
- D12 A: banco novo, sem migração ou exclusão de dados antigos.
- D13 B: primeira versão funcional diferenciada (MLP).
- D14 C: qualidade rigorosa proporcional ao risco.
- D15 B: lançamento progressivo, pessoal, beta fechada, pública.
- D16 B: gratuito inicialmente, monetização após validação.
- D17 B: backup administrativo automatizado antes de acesso de terceiros, inclusive beta; restauração testada, criptografia e armazenamento independente. RPO/RTO e retenção a definir.

## Arquitetura de referência (sujeita à auditoria)
Reutilizar frontend React/TypeScript/Vite e backend Node/Fastify/TypeScript, PostgreSQL/Prisma. API HTTPS, autenticação independente, isolamento individual, regras financeiras determinísticas, branches isoladas, hospedagem gratuita prioritária ainda não selecionada. Preservar main e licenças. Repositórios renomeados e acesso confirmado em 2026-12-09: John-devcwb/nitivela-selfhosted-backend e John-devcwb/nitivela-selfhosted-frontend; preservar histórico e atribuições.

## Roadmap e backlog
1. Auditoria e estabilização: REC-001 inventário, 002 ambiente reproduzível, 003 CI/testes.
2. Independência: 004 autenticação, 005 integração, 006 banco limpo, 007 isolamento.
3. Integridade: 008 motor financeiro, 009 contas/cartões, 010 faturas/parcelas, 011 importação, 012 deduplicação, 013 exportação.
4. Diferenciação: 014 categorização adaptativa, 015 dívidas/reembolsos.
5. Experiência: 016 dashboard rastreável, 017 orçamentos, 018 metas, 019 projeções, 020 PWA, 021 mobile, 022 temas.
6. REC-023 homologação pessoal.
7. Lançamento: 024 verificação de email, 025 recuperação de senha, 026 revogação de sessões, 027 backup/restauração, 028 monitoramento, 029 privacidade/LGPD, 030 beta fechada, 031 cadastro público. Segurança aplicável ao uso pessoal não pode ser adiada.
8. Validação comercial: pesquisa concorrencial, retenção D7/D30, ativação, tempo economizado, precisão, custo por usuário, disposição a pagar e satisfação. Sem monetização prematura.
Fora do escopo inicial: Open Finance, lojas nativas, compartilhamento, assinaturas, IA paga obrigatória e migração histórica.

## Regras financeiras e aceitação
Transferência própria não é receita/despesa; pagamento de fatura não duplica despesa; parcelas somam valor contratado; empréstimos recebidos não são renda e concedidos não são consumo; reembolso não é renda; limite de cartão e recebíveis não são saldo disponível. Precisão monetária adequada. Importação com prévia, proveniência, conciliação, confirmação e reversão; reimportação idempotente; bloquear duplicidades comprovadas, revisar ambíguas; não inventar valores nem alterar saldos silenciosamente. Indicadores rastreáveis; separar realizado/projetado.
Testes: transferência R$500 sem tarifas preserva patrimônio; fatura R$1000 não gera nova despesa; compra R$1200 em 12 parcelas sem juros soma R$1200; reembolso R$300 não é renda; reimportação sem duplicação; divergências bloqueiam confirmação; acesso cruzado e sessão revogada negados.

## Qualidade e riscos
DoD: requisitos atendidos, revisão, builds, testes unitários/integração/E2E/regressão, integridade financeira, segurança, desktop/mobile/PWA, documentação, reversão validada, evidências, zero custos não autorizados. S0 perda/vazamento e S1 erro financeiro/falha grave bloqueiam publicação; S2 avaliar impacto; S3/S4 registrar. Sem vulnerabilidades altas/críticas exploráveis.
Riscos: perda de dados (backup); vazamento (isolamento); duplicidade (idempotência); cálculo incorreto (testes); regressão (CI); dependência (portabilidade); custos (aprovação); limites gratuitos (capacidade); escopo (backlog); adesão (validação); licenças (auditoria).
Antes de terceiros: backup/restauração comprovados, email verificado, recuperação segura, revogação, antiabuso, isolamento, privacidade/termos e monitoramento.

## Governança
ChatGPT conduz arquitetura, pesquisa, implementação, revisão, testes, documentação dentro das ferramentas disponíveis. John homologa uso pessoal, aprova mudanças estratégicas, despesas e operações irreversíveis. Sem gastos, alterações destrutivas, publicação ou alterações diretas em main nesta sprint. Consultar decisões, analisar impacto, implementar isoladamente, testar, registrar evidências e corrigir causa raiz.

## Linha de base e histórico para apresentação
- Motivação: independência do Lovable, evitar custos e duplicidades financeiras, aproveitar software existente.
- /grill-me: 17 decisões aprovadas; backup progressivo resolveu conflito entre cadastro público e recuperação.
- Naming: Recta descartado por pertencer ao projeto original; Clarevo descartado por conflito comercial relatado; Nitivela escolhido após triagem e consulta INPI relatada por John. Não afirmar exclusividade jurídica.
- 2026-12-08: identidade institucional e especificação consolidadas; auditoria integral, integração, infraestrutura, builds e homologação pendentes. Autenticação local parcial, sem testes comprovados. Backend commit a12e70ec09b863f557028b22dc12ed577e1d76b1; frontend bcd6801c5ab7503cd45353725d6a113acdcfaedd (referências históricas, não revalidadas nesta documentação).
- Próxima sprint: inventário dos dois repos, licenças/dependências, Firebase/Lovable remanescentes, avaliação de hospedagem/autenticação, CI reproduzível, correções e integração.
- Para apresentação final: registrar por entrega data, problema, decisão, alternativas, justificativa, commit/PR, testes e evidências, custo, limitações e resultado. Capturar telas somente de ambientes sem dados financeiros pessoais. Não confundir propostas com resultados.

## Security Gate — aprovado em 2026-12-09
Segurança P0: nenhuma liberação com falhas exploráveis altas/críticas, vazamento, acesso cruzado ou execução de conteúdo não confiável. Evidências obrigatórias por versão: auditoria de dependências e segredos, revisão estática, testes de autorização/isolamento, injeção, sessões, antiabuso e restauração conforme estágio. Não confundir auditoria automatizada com garantia de segurança. Importação REC-011: allowlist de formatos, validação de assinatura e estrutura, limites de tamanho/descompressão/tempo, quarentena, análise antimalware, parser isolado sem execução de macros/scripts nem rede desnecessária, rejeição segura e validação antes de persistir; proteger exportação CSV contra fórmulas. Não enviar arquivos financeiros a serviços externos sem autorização. Testes com amostras inertes/controladas, nunca malware ativo em produção. Ferramentas candidatas sujeitas a licença, compatibilidade e orçamento zero. Backups conforme D11/D17. Nenhum controle é considerado aprovado sem evidência.

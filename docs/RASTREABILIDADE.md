# Rastreabilidade financeira

Regra: cada dado gerado aparece em linha própria, identificável, com
origem e destino, nos relatórios de tela e nos exportados. Rastreável
não significa somar no total errado. Receita e despesa são competência.
Decisão de John em 13/12/2026: reembolso recebido conta como renda e
dívida paga conta como despesa, substituindo a leitura anterior da
D08 da especificação, que não tinha sido decisão dele na conversa.
Pagamento de fatura, transferência, alocação e ajuste movem saldo e
nunca viram receita nem despesa.

## Mapa por tipo de dado

| Dado | Transações | Dashboard | Relatório do período | Orçamento | Fluxo de caixa | CSV | Exportar meus dados |
|---|---|---|---|---|---|---|---|
| Receita em conta | sim | receita | receita e caixa | não | entrada | Receita | INCOME |
| Despesa em conta | sim | despesa | despesa e caixa | sim, por categoria | saída | Despesa | EXPENSE |
| Compra no cartão | sim | despesa no mês da compra | despesa, fora do caixa | sim, no mês da compra | não, caixa é no pagamento | Compra no cartão | EXPENSE com conta do cartão |
| Estorno no cartão | sim | abate o líquido | receita bruta, fora do caixa | abate o realizado | não | Estorno no cartão | INCOME com conta do cartão |
| Transferência entre contas | sim | fora dos totais | movimentações de caixa, efeito zero no total | não | não muda o total | Transferência entre contas, com origem e destino | TRANSFER, com nomes das contas |
| Pagamento de fatura | sim | fora dos totais, saldo cai | movimentações de caixa, saída | não | saída no pagamento | Pagamento de fatura | INVOICE_PAYMENT |
| Ajuste de saldo | sim | fora dos totais, saldo muda | movimentações de caixa | não | entrada ou saída | Ajuste de saldo | BALANCE_ADJUSTMENT |
| Recorrente executado | sim, como receita ou despesa | conforme o tipo | conforme o tipo | conforme o tipo | conforme a conta | conforme o tipo | conforme o tipo, com recurringTransactionId |
| Importação | sim, como compra ou crédito | conforme o tipo | conforme o tipo | conforme o tipo | conforme a conta | conforme o tipo | conforme o tipo, sem fingerprint |
| Baixa de reembolso a receber | sim, Baixa de reembolso | renda do período e bloco de dívidas | renda e linha própria nas movimentações, entrada uma vez só | não | entrada | Baixa de reembolso, com conta de destino | REIMBURSEMENT_SETTLEMENT |
| Baixa de dívida a pagar | sim, Baixa de dívida | despesa do período e bloco de dívidas | despesa e linha própria nas movimentações, saída uma vez só | não | saída | Baixa de dívida, com conta de origem | DEBT_SETTLEMENT |
| Alocação | sim | fora dos totais | movimentações de caixa, efeito zero no total | não | sai do disponível, total igual | Alocação | ALLOCATION |
| Meta de poupança | não gera transação | bloco de metas | não | não | não | não | savingsGoals com valor atual |

Meta não movimenta conta: o valor atual é registro de progresso, não
lançamento. Se um dia aporte em meta mover saldo, ele entra como
movimentação de caixa com linha própria, como a alocação.

## Fechamento do relatório

Por conta e no total: saldo inicial, mais entradas, menos saídas,
igual a saldo final. Quando o período termina hoje, o saldo final
bate com o saldo atual da conta. Diferença diferente de zero aparece
na tela com a causa provável, em vez de ficar escondida. O mesmo
fechamento vai no arquivo exportado. Transferência entre contas
aparece nas duas contas e não altera o total. Compra no cartão entra na despesa de competência e
só sai do caixa no pagamento da fatura, sem dupla contagem. Reembolso entra como renda e dívida paga como despesa, uma vez só
no caixa. O saldo inicial é derivado do saldo atual menos todo efeito de
caixa desde o início do período, sobre o histórico carregado de cinco
anos. Período anterior a esse histórico pode não fechar, e nesse caso
o saldo inicial é estimativa do que foi carregado.

## Marcadores internos

Pagamento de fatura, baixa de dívida e ajuste de saldo carregam
marcador técnico no campo de anexo, gerado só pelo servidor. Tela e
exportação mostram o rótulo legível e nunca o marcador cru. A
exportação dos próprios dados troca o marcador por movementKind e
inclui o nome das contas de origem e destino.

## Onde isso é provado

Frontend: tests/traceability.test.ts fecha o período com cada tipo e
confere que receita e despesa não somam movimentação de caixa.
Backend: tests/traceability.test.ts baixa reembolso com conta, ajusta
saldo, confere o saldo final, o dashboard sem receita inventada e a
exportação legível, no PostgreSQL do CI.

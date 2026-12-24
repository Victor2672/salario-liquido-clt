# 💰 Salário líquido CLT 2026

Calcula quanto do salário bruto cai na conta, com INSS, IRRF, horas extras, dependentes e outros descontos.

**[Testar online](https://victorsa.com.br/projetos/salario-clt/)**

![Resultado para um salário de R$ 6.000](tela.png)

## Regras aplicadas

- **INSS** progressivo, até o teto.
- **IRRF** com a dedução mais vantajosa: a legal (INSS, dependentes e pensão) ou o desconto simplificado.
- **Redução da Lei 15.270/2025**, que zera o imposto para rendimentos de até R$ 5.000 e diminui até R$ 7.350.
- **Vale-transporte** limitado a 6% do salário, se a opção for marcada.

## Decisões

- **As tabelas ficam em um só arquivo**, com a fonte e a data da conferência. Na virada do ano, só ele muda.
- **O cálculo é separado da tela**, então dá para testar sem abrir o navegador.
- **O INSS é conferido por dois métodos:** a parcela a deduzir e a soma faixa por faixa precisam dar o mesmo resultado.

## Como rodar

Baixe o repositório e abra o `index.html` no navegador. Não há dependências nem etapa de build.

## Testes

Precisa do Node.js 20 ou mais novo.

```bash
npm test
```

São 13 casos. Um deles percorre salários de R$ 0 a R$ 20.000, com até 3 dependentes.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `tabelas-clt.js` | Tabelas de INSS e IRRF |
| `salario-calculo.js` | Cálculo |
| `numeros-br.js` | Lê e formata números como `1.234,56` |
| `salario.js` | Tela |

## Limitações

- É uma estimativa e não substitui o holerite.
- As horas extras não incluem o reflexo no descanso semanal (DSR).

Feito com apoio de IA na programação.

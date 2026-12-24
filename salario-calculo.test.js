// Teste do cálculo do salário líquido. Rodar: npm test
const fs = require("fs");
const path = require("path");
const assert = require("assert");

// Carrega as tabelas oficiais (const global no navegador) e expõe para o cálculo.
const fonteTabelas = fs.readFileSync(path.join(__dirname, "tabelas-clt.js"), "utf8");
const T = new Function(fonteTabelas + "\nreturn { TABELAS_CLT, calcularINSS, tabelaIRRF, reducaoIRRF };")();
const { calcularSalario } = require("./salario-calculo.js").criar(T);

let falhas = 0;
function caso(nome, fn) {
  try { fn(); console.log("ok:", nome); } catch (e) { falhas++; console.log("FALHOU:", nome, "-", e.message); }
}
const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ""} esperado ${b}, veio ${a}`);

// Conta ANTIGA da página (salario.js antes da rodada), sem arredondar: referência de regressão.
function antigo(bruto, dep) {
  const inss = T.calcularINSS(bruto);
  const deducao = Math.max(inss + dep * T.TABELAS_CLT.dependente, T.TABELAS_CLT.descontoSimplificado);
  const irrf = Math.max(0, T.tabelaIRRF(Math.max(0, bruto - deducao)) - T.reducaoIRRF(bruto));
  return { inss, irrf };
}
// INSS por soma faixa a faixa (método independente do "atalho com parcela a deduzir").
function inssPorFaixas(v) {
  const lim = [1621.00, 2902.84, 4354.27, 8475.55], al = [0.075, 0.09, 0.12, 0.14];
  let total = 0, ini = 0;
  for (let i = 0; i < lim.length && v > ini; i++) { total += (Math.min(v, lim[i]) - ini) * al[i]; ini = lim[i]; }
  return total;
}

caso("regressão: INSS e IRRF iguais à conta antiga (±1 centavo) de 0 a 20.000, 0 a 3 dependentes", () => {
  for (let b = 0; b <= 20000; b += 37.5) for (let d = 0; d <= 3; d++) {
    const n = calcularSalario({ bruto: b, dependentes: d }), o = antigo(b, d);
    perto(n.inss, o.inss, 0.01, `INSS b=${b}`);
    perto(n.irrf, o.irrf, 0.01, `IRRF b=${b} d=${d}`);
  }
});
caso("INSS por faixas = atalho da tabela", () => {
  for (let b = 100; b <= 15000; b += 53.3) perto(calcularSalario({ bruto: b }).inss, inssPorFaixas(b) > 988.09 ? 988.09 : inssPorFaixas(b), 0.02, `b=${b}`);
});
caso("R$ 4.000: INSS 368,60, IRRF 0, líquido 3.631,40 (desconto simplificado)", () => {
  const r = calcularSalario({ bruto: 4000 });
  assert.strictEqual(r.inss, 368.60); assert.strictEqual(r.irrf, 0); assert.strictEqual(r.liquido, 3631.40);
  assert.strictEqual(r.usouSimplificado, true); assert.strictEqual(r.baseIR, 3392.80);
  perto(r.pctLiquido, 3631.40 / 4000, 1e-9);
});
caso("R$ 6.000: usa deduções legais, IRRF com redução parcial", () => {
  const r = calcularSalario({ bruto: 6000 });
  assert.strictEqual(r.inss, 641.51); assert.strictEqual(r.usouSimplificado, false);
  assert.strictEqual(r.baseIR, 5358.49); assert.strictEqual(r.impostoTabela, 564.85);
  assert.strictEqual(r.reducao, 179.75); assert.strictEqual(r.irrf, 385.10);
  assert.strictEqual(r.liquido, 4973.39);
});
caso("acima de R$ 7.350 não há redução; teto do INSS", () => {
  const r = calcularSalario({ bruto: 10000 });
  assert.strictEqual(r.reducao, 0); assert.strictEqual(r.inss, 988.09);
});
caso("dependentes reduzem a base e o IRRF", () => {
  const a = calcularSalario({ bruto: 6000 }), b = calcularSalario({ bruto: 6000, dependentes: 2 });
  assert.ok(b.irrf < a.irrf); perto(b.baseIR, a.baseIR - 2 * 189.59, 0.01);
});
caso("pensão alimentícia: dedutível do IR e desconta do líquido", () => {
  const a = calcularSalario({ bruto: 8000 }), b = calcularSalario({ bruto: 8000, pensao: 1000 });
  assert.ok(b.baseIR < a.baseIR && b.irrf < a.irrf);
  perto(b.liquido, 8000 - b.inss - b.irrf - 1000, 0.01);
});
caso("horas extras entram em INSS/IRRF: 10h a 50% sobre R$ 2.200 (jornada 220) = R$ 150", () => {
  const r = calcularSalario({ bruto: 2200, horasExtras: 10, adicionalHE: 50 });
  assert.strictEqual(r.valorHE, 150); assert.strictEqual(r.proventos, 2350);
  assert.strictEqual(calcularSalario({ bruto: 2200, horasExtras: 10, adicionalHE: 100 }).valorHE, 200);
  perto(r.inss, T.calcularINSS(2350), 0.01);
});
caso("VT: até 6% (menor entre informado e 6%)", () => {
  assert.strictEqual(calcularSalario({ bruto: 3000, vtAuto: true }).vt, 180);
  assert.strictEqual(calcularSalario({ bruto: 3000, vtAuto: true, vt: 100 }).vt, 100);
  assert.strictEqual(calcularSalario({ bruto: 3000, vtAuto: true, vt: 400 }).vt, 180);
  assert.strictEqual(calcularSalario({ bruto: 3000, vt: 400 }).vt, 400);
});
caso("outros descontos somados e descontados", () => {
  const r = calcularSalario({ bruto: 3000, vt: 100, va: 50, planoSaude: 200, planoOdonto: 20, sindicato: 30 });
  assert.strictEqual(r.outros, 400); assert.strictEqual(r.liquido, centavos(3000 - r.inss - r.irrf - 400));
  function centavos(v) { return Math.round(v * 100) / 100; }
});
caso("entradas inválidas/negativas/NaN viram zero", () => {
  const r = calcularSalario({ bruto: NaN, dependentes: -3, pensao: -5, vt: "x", horasExtras: -1 });
  assert.strictEqual(r.liquido, 0); assert.strictEqual(r.pctLiquido, 0);
  assert.strictEqual(calcularSalario({}).liquido, 0);
});
caso("dependentes têm teto de 20 e são inteiros", () => {
  assert.strictEqual(calcularSalario({ bruto: 5000, dependentes: 2.9 }).dependentes, 2);
  assert.strictEqual(calcularSalario({ bruto: 5000, dependentes: 999 }).dependentes, 20);
});
caso("líquido nunca passa do bruto; soma bate", () => {
  for (const b of [1621, 3000, 5000, 7350, 12000]) {
    const r = calcularSalario({ bruto: b, dependentes: 1, vt: 50 });
    assert.ok(r.liquido <= r.proventos);
    perto(r.proventos - r.totalDescontos, r.liquido, 0.011);
  }
});

console.log(falhas ? `\n${falhas} FALHA(S)` : "\nTUDO OK");
process.exit(falhas ? 1 : 0);

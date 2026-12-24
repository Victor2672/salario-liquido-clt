// Calculadora de salário líquido CLT: interface.
// Lê os campos, chama salario-calculo.js e escreve o resultado, sempre por textContent.
(function () {
  "use strict";

  const { lerNumero, brl, pct } = window.NumerosBR;
  const motor = window.SalarioCalculo.criar({ TABELAS_CLT, calcularINSS, tabelaIRRF, reducaoIRRF });
  const $ = (id) => document.getElementById(id);

  const num = (id) => {
    const v = lerNumero($(id).value);
    return Number.isFinite(v) && v > 0 ? v : 0;
  };
  const pct1 = (frac) => pct(frac * 100);
  const definir = (id, texto) => { $(id).textContent = texto; };
  const mostrarLinha = (id, visivel) => { $(id).hidden = !visivel; };

  function ler() {
    return {
      bruto: num("salarioBruto"),
      dependentes: num("dependentes"),
      horasExtras: num("horasExtras"),
      adicionalHE: Number($("adicionalHE").value) || 50,
      jornada: num("jornada") || 220,
      pensao: num("pensao"),
      vtAuto: $("vtAuto").checked,
      vt: num("vt"), va: num("va"),
      planoSaude: num("planoSaude"), planoOdonto: num("planoOdonto"), sindicato: num("sindicato"),
    };
  }

  function desenhar(r) {
    definir("liquido", brl(r.liquido));
    definir("pctLiquido", `${pct1(Math.max(0, r.pctLiquido))} do salário bruto fica com você`);
    $("avisoNegativo").hidden = r.liquido >= 0;

    definir("rBruto", brl(r.bruto));
    definir("rHE", brl(r.valorHE));
    mostrarLinha("linhaHE", r.valorHE > 0);
    definir("rProventos", brl(r.proventos));
    definir("inss", brl(r.inss));
    definir("inssAliq", `(alíquota efetiva ${pct1(r.aliquotaEfetivaINSS)})`);
    definir("irrf", brl(r.irrf));
    definir("irrfAliq", r.irrf > 0 ? `(alíquota efetiva ${pct1(r.aliquotaEfetivaIRRF)})` : "(isento)");
    definir("rPensao", "− " + brl(r.pensao));
    mostrarLinha("linhaPensao", r.pensao > 0);
    definir("outros", brl(r.outros));
    definir("rDescontos", brl(r.totalDescontos));

    definir("bProventos", brl(r.proventos));
    definir("bTipo", r.usouSimplificado ? "(desconto simplificado)" : "(INSS + dependentes + pensão)");
    definir("bDeducao", brl(r.deducao));
    definir("bBase", brl(r.baseIR));
    definir("bFaixa", r.impostoTabela > 0 ? `(faixa de ${pct1(r.aliquotaMarginalIRRF)})` : "(faixa isenta)");
    definir("bImposto", brl(r.impostoTabela));
    definir("bReducao", brl(r.reducao));
    definir("bIrrf", brl(r.irrf));

    // Barra: para onde vai o bruto. Só faz sentido com líquido >= 0.
    const base = r.proventos;
    const partes = { segLiquido: Math.max(0, r.liquido), segInss: r.inss, segIrrf: r.irrf, segOutros: r.outros + r.pensao };
    const barra = $("salBarra");
    barra.hidden = r.liquido < 0 || base <= 0;
    Object.keys(partes).forEach((id) => { $(id).style.width = (base > 0 ? (partes[id] / base) * 100 : 0).toFixed(2) + "%"; });
    barra.setAttribute("aria-label",
      `Do salário bruto: ${pct1(partes.segLiquido / base)} líquido, ${pct1(partes.segInss / base)} INSS, ` +
      `${pct1(partes.segIrrf / base)} IRRF, ${pct1(partes.segOutros / base)} outros descontos`);
  }

  function atualizar() {
    const entrada = ler();
    const vazio = entrada.bruto <= 0;
    $("resultadoSalario").hidden = vazio;
    $("salarioVazio").hidden = !vazio;
    if (vazio) return;
    desenhar(motor.calcularSalario(entrada));
  }

  // Campos: cálculo ao digitar, ao trocar select/checkbox e no Enter. O botão continua funcionando.
  $("formSalario").addEventListener("input", atualizar);
  $("formSalario").addEventListener("change", atualizar);
  $("calcular").addEventListener("click", atualizar);

  // Com "até 6%" marcado, o campo do VT passa a ser só um teto opcional.
  $("vtAuto").addEventListener("change", () => {
    $("vt").placeholder = $("vtAuto").checked ? "Deixe vazio para usar 6%" : "0,00";
  });

  // Tabelas de referência montadas das próprias tabelas da calculadora (nada duplicado no HTML).
  function celula(tr, texto) { const td = document.createElement("td"); td.textContent = texto; tr.appendChild(td); }
  function montarTabelas() {
    const T = TABELAS_CLT;
    definir("tabAno", String(T.ano));

    const corpoInss = document.querySelector("#tabelaInss tbody");
    let anterior = 0;
    T.inss.forEach((f) => {
      const tr = document.createElement("tr");
      celula(tr, anterior === 0 ? `Até ${brl(f.ate)}` : `De ${brl(anterior + 0.01)} até ${brl(f.ate)}`);
      celula(tr, pct1(f.aliquota));
      celula(tr, brl(f.deduzir));
      corpoInss.appendChild(tr);
      anterior = f.ate;
    });
    definir("notaInss", `Acima de ${brl(anterior)} o desconto fica no teto de ${brl(T.inssTeto)}.`);

    const corpoIrrf = document.querySelector("#tabelaIrrf tbody");
    anterior = 0;
    T.irrf.forEach((f) => {
      const tr = document.createElement("tr");
      celula(tr, anterior === 0 ? `Até ${brl(f.ate)}` : (f.ate === Infinity ? `Acima de ${brl(anterior)}` : `De ${brl(anterior + 0.01)} até ${brl(f.ate)}`));
      celula(tr, f.aliquota === 0 ? "Isento" : pct1(f.aliquota));
      celula(tr, brl(f.deduzir));
      corpoIrrf.appendChild(tr);
      anterior = f.ate;
    });
    const r = T.reducao;
    definir("notaIrrf",
      `Dedução por dependente: ${brl(T.dependente)}. Desconto simplificado mensal: ${brl(T.descontoSimplificado)}. ` +
      `Lei 15.270: o imposto zera para rendimentos até ${brl(r.isentoAte)} e a redução diminui até ${brl(r.ate)}.`);
  }

  montarTabelas();
  atualizar();
})();

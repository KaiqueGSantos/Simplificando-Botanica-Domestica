
import {
  buscarSensores,
  buscarAnalise,
  buscarHistorico,
  buscarPlantas
} from "./api.js";

export async function buscarDados() {

  const sensoresResponse = await buscarSensores();

  const sensores = sensoresResponse?.sensores ?? [];

  if (sensores.length === 0) {
    throw new Error("Nenhum sensor encontrado.");
  }

  const controlador = sensores[0];

  const idControlador = controlador.id_controlador;

  const [
    analiseResponse,
    historicoResponse,
    plantasResponse
  ] = await Promise.all([

    buscarAnalise(idControlador),

    buscarHistorico(idControlador, 240),

    buscarPlantas()

  ]);

  return {
    sensores,
    controlador,
    idControlador,
    analise: analiseResponse,
    leituras: historicoResponse?.leituras ?? [],
    plantas: plantasResponse ?? []
  };
}


// LEITURAS

export function coletarDadosAtuais(
  ultimasLeituras,
  leiturasSemana,
  leiturasMes,
  dadosIdeais
) {

  const atributos = {
    temperatura: "temperatura",
    umidadeAr: "umidade_ar",
    luz: "ldr",
    umidadeSolo: "umidade_solo"
  };

  const leituras = Array.isArray(ultimasLeituras)
    ? [...ultimasLeituras].reverse()
    : [];

  const dados = {};
  const mediaAtributos = {};
  const notasAtributos = {};
  const notasAtributosPadronizadas = {};
  const notasPadronizadasUltimasSeteLeituras = {};

  // 1. Coleta os valores e calcula a média de cada atributo

  for (const [atributo, campo] of Object.entries(atributos)) {

    const valores = leituras.map((leitura) => {

      const valor = leitura?.[campo];

      if (valor === null || valor === undefined || valor === "") {
        return null;
      }

      const numero = Number(valor);

      return Number.isFinite(numero) ? numero : null;
    });

    dados[atributo] = valores;

    const valoresValidos = valores.filter(
      valor => valor !== null
    );

    if (valoresValidos.length === 0) {
      mediaAtributos[atributo] = null;
      continue;
    }

    const soma = valoresValidos.reduce(
      (total, valor) => total + valor,
      0
    );

    mediaAtributos[atributo] = soma / valoresValidos.length;
  }


  // 2. Calcula a nota de cada atributo

  for (const atributo of Object.keys(atributos)) {

    const valor = mediaAtributos[atributo];
    const ideal = dadosIdeais?.[atributo];

    if (
      valor === null ||
      !ideal ||
      !Number.isFinite(ideal.min) ||
      !Number.isFinite(ideal.max) ||
      !Number.isFinite(ideal.ideal) ||
      !Number.isFinite(ideal.peso) ||
      ideal.peso <= 0 ||
      ideal.min >= ideal.max ||
      ideal.ideal < ideal.min ||
      ideal.ideal > ideal.max
    ) {
      notasAtributos[atributo] = null;
      continue;
    }

    // Valor fora da faixa aceitável

    if (valor <= ideal.min || valor >= ideal.max) {
      notasAtributos[atributo] = 0;
      continue;
    }

    // Distância proporcional entre o valor medido e o ideal

    const distancia = Math.abs(valor - ideal.ideal);

    const limite = valor < ideal.ideal
      ? ideal.ideal - ideal.min
      : ideal.max - ideal.ideal;

    const nota = 100 * (1 - distancia / limite);

    notasAtributos[atributo] = Math.max(
      0,
      Math.min(100, nota)
    );
  }


  // 3. Padroniza as notas médias para a escala de 0 a 10

  for (const atributo of Object.keys(atributos)) {

    const nota = notasAtributos[atributo];

    notasAtributosPadronizadas[atributo] = nota !== null
      ? Number((nota / 10).toFixed(2))
      : null;
  }


  // 4. Calcula a nota individual de cada uma das últimas sete leituras

  for (const atributo of Object.keys(atributos)) {

    const ideal = dadosIdeais?.[atributo];

    notasPadronizadasUltimasSeteLeituras[atributo] = dados[atributo].map(
      (valor) => {

        if (
          valor === null ||
          !ideal ||
          !Number.isFinite(ideal.min) ||
          !Number.isFinite(ideal.max) ||
          !Number.isFinite(ideal.ideal) ||
          ideal.min >= ideal.max ||
          ideal.ideal < ideal.min ||
          ideal.ideal > ideal.max
        ) {
          return null;
        }

        // Valor fora da faixa aceitável

        if (valor <= ideal.min || valor >= ideal.max) {
          return 0;
        }

        // Distância proporcional entre o valor medido e o ideal

        const distancia = Math.abs(valor - ideal.ideal);

        const limite = valor < ideal.ideal
          ? ideal.ideal - ideal.min
          : ideal.max - ideal.ideal;

        const nota = 100 * (1 - distancia / limite);

        return Number(
          (Math.max(0, Math.min(100, nota)) / 10).toFixed(2)
        );
      }
    );
  }


  // 5. Calcula a média ponderada

  let somaNotas = 0;
  let somaPesos = 0;

  for (const atributo of Object.keys(atributos)) {

    const nota = notasAtributos[atributo];
    const peso = dadosIdeais?.[atributo]?.peso;

    if (
      nota !== null &&
      Number.isFinite(peso) &&
      peso > 0
    ) {
      somaNotas += nota * peso;
      somaPesos += peso;
    }
  }

  const mediaPonderada = somaPesos > 0
    ? somaNotas / somaPesos
    : null;


  // 6. Coleta os horários na mesma ordem das leituras

  const horariosUltimasSeteLeituras = leituras.map(
    leitura => leitura?.horario_recebido ?? null
  );


  // 7. Divide as leituras em 7 grupos de 8 e calcula as médias

  const historicoSemana = Array.isArray(leiturasSemana)
    ? leiturasSemana
    : [];

  const media7Dias = {};

  for (const [atributo, campo] of Object.entries(atributos)) {

    media7Dias[atributo] = [];

    for (let i = 0; i < 7; i++) {

      const inicio = i * 8;
      const fim = inicio + 8;

      const grupoLeituras = historicoSemana.slice(inicio, fim);

      const valoresValidos = grupoLeituras
        .map(leitura => leitura?.[campo])
        .filter(valor =>
          valor !== null &&
          valor !== undefined &&
          valor !== "" &&
          Number.isFinite(Number(valor))
        )
        .map(Number);

      if (valoresValidos.length === 0) {
        media7Dias[atributo].push(null);
        continue;
      }

      const soma = valoresValidos.reduce(
        (total, valor) => total + valor,
        0
      );

      media7Dias[atributo].push(
        Number((soma / valoresValidos.length).toFixed(2))
      );

    }
  }


  // 8. Calcula a média geral dos sete grupos

  const media7DiasTotal = {};

  for (const atributo of Object.keys(atributos)) {

    const valoresValidos = media7Dias[atributo].filter(
      valor => valor !== null
    );

    if (valoresValidos.length === 0) {
      media7DiasTotal[atributo] = null;
      continue;
    }

    const soma = valoresValidos.reduce(
      (total, valor) => total + valor,
      0
    );

    media7DiasTotal[atributo] = Number(
      (soma / valoresValidos.length).toFixed(2)
    );

  }


  // 9. Calcula a nota geral de cada dia do mês

  const historicoMes = Array.isArray(leiturasMes)
    ? leiturasMes.slice(0, 240)
    : [];

  const notas30Dias = [];

  for (let i = 0; i < 30; i++) {

    const inicio = i * 8;
    const fim = inicio + 8;

    const grupoLeituras = historicoMes.slice(inicio, fim);

    // Encerra quando não houver mais leituras

    if (grupoLeituras.length === 0) {
      break;
    }

    const mediasDia = {};

    // Calcula a média de cada sensor no dia

    for (const [atributo, campo] of Object.entries(atributos)) {

      const valoresValidos = grupoLeituras
        .map(leitura => leitura?.[campo])
        .filter(valor =>
          valor !== null &&
          valor !== undefined &&
          valor !== "" &&
          Number.isFinite(Number(valor))
        )
        .map(Number);

      if (valoresValidos.length === 0) {
        mediasDia[atributo] = null;
        continue;
      }

      const soma = valoresValidos.reduce(
        (total, valor) => total + valor,
        0
      );

      mediasDia[atributo] = soma / valoresValidos.length;
    }

    // Calcula a nota ponderada do dia

    let somaNotasDia = 0;
    let somaPesosDia = 0;

    for (const atributo of Object.keys(atributos)) {

      const valor = mediasDia[atributo];
      const ideal = dadosIdeais?.[atributo];

      if (
        valor === null ||
        !ideal ||
        !Number.isFinite(ideal.min) ||
        !Number.isFinite(ideal.max) ||
        !Number.isFinite(ideal.ideal) ||
        !Number.isFinite(ideal.peso) ||
        ideal.peso <= 0 ||
        ideal.min >= ideal.max ||
        ideal.ideal < ideal.min ||
        ideal.ideal > ideal.max
      ) {
        continue;
      }

      let nota;

      if (valor <= ideal.min || valor >= ideal.max) {
        nota = 0;
      } else {

        const distancia = Math.abs(valor - ideal.ideal);

        const limite = valor < ideal.ideal
          ? ideal.ideal - ideal.min
          : ideal.max - ideal.ideal;

        nota = 100 * (1 - distancia / limite);
      }

      somaNotasDia += nota * ideal.peso;
      somaPesosDia += ideal.peso;
    }

    // Converte a nota para a escala de 0 a 10

    const notaGeralDia = somaPesosDia > 0
      ? Number((somaNotasDia / somaPesosDia / 10).toFixed(2))
      : null;

    notas30Dias.push(notaGeralDia);
  }


  // 10. Retorna os resultados

  return {

    mediaPonderada: mediaPonderada !== null
      ? Number(mediaPonderada.toFixed(2))
      : null,

    mediaAtributos,

    notasAtributos,

    notasAtributosPadronizadas,

    notasPadronizadasUltimasSeteLeituras,

    horariosUltimasSeteLeituras,

    media7Dias,

    media7DiasTotal,

    notas30Dias,

    dados

  };
}


export function separarLeituras(dados) {

  const leituras = dados?.leituras ?? [];

  const ultimasLeituras = leituras.slice(0, 7);
  const leiturasSemana = leituras.slice(0, 56);
  const leiturasMes = [...leituras];

  return {
    ultimasLeituras,
    leiturasSemana,
    leiturasMes
  };
}


export function coletarDadosIdeaisPlanta(plantaAtual) {

  if (!plantaAtual) return null;

  const dadosIdeais = {

    temperatura: {
      min: plantaAtual.faixas_referencia.temperatura.min,
      ideal: plantaAtual.valores_ideais.temperatura,
      max: plantaAtual.faixas_referencia.temperatura.max,
      peso: plantaAtual.pesos_sensores.temperatura
    },

    umidadeAr: {
      min: plantaAtual.faixas_referencia.umidade_ar.min,
      ideal: plantaAtual.valores_ideais.umidade_ar,
      max: plantaAtual.faixas_referencia.umidade_ar.max,
      peso: plantaAtual.pesos_sensores.umidade_ar
    },

    luz: {
      min: plantaAtual.faixas_referencia.ldr.min,
      ideal: plantaAtual.valores_ideais.ldr,
      max: plantaAtual.faixas_referencia.ldr.max,
      peso: plantaAtual.pesos_sensores.ldr
    },

    umidadeSolo: {
      min: plantaAtual.faixas_referencia.umidade_solo.min,
      ideal: plantaAtual.valores_ideais.umidade_solo,
      max: plantaAtual.faixas_referencia.umidade_solo.max,
      peso: plantaAtual.pesos_sensores.umidade_solo
    }

  };

  return dadosIdeais;
}


// PLANTAS

export function pegarPlantas(dados) {
  return dados?.plantas ?? [];
}


export function pegarDadosPlantaEscolhida(plantas, nome) {

  const planta_atual = plantas.find(
    (item) => item.nome.toLowerCase() === nome.toLowerCase()
  );

  return planta_atual || null;
}

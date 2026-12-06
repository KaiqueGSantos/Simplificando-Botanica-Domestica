
import { useEffect, useState } from "react";

import {
  Leaf,
  Thermometer,
  Droplets,
  Sun,
  Sprout,
  CalendarDays,
  MapPin,
  Activity,
  BarChart3
} from "lucide-react";

import plantaFeliz from "./assets/planta feliz.png";
import plantaTriste from "./assets/planta triste.png";

import "./App.css";

// PARTE DE COLETA DE DADOS
import {
  buscarDados,
  pegarPlantas,
  pegarDadosPlantaEscolhida,
  coletarDadosIdeaisPlanta,
  separarLeituras,
  coletarDadosAtuais
} from "./dados.js";


// VARIÁVEIS BRUTAS

const dadosBrutos = await buscarDados();

console.log("DADOS BRUTOS:", dadosBrutos);

const listaPlantas = pegarPlantas(dadosBrutos);

const dadosSeparados = separarLeituras(dadosBrutos);

console.log("ÚLTIMAS 7:", dadosSeparados.ultimasLeituras);
console.log("SEMANA:", dadosSeparados.leiturasSemana);
console.log("MÊS:", dadosSeparados.leiturasMes);


// FUNÇÃO PARA NORMALIZAR AS BARRAS

function criarBarras(valores, minimo, maximo) {

  if (!Array.isArray(valores)) return [];

  return valores.map((valor) => {

    // Leitura inválida
    if (valor === null || valor === undefined || !Number.isFinite(valor)) {
      return 0;
    }

    // Normaliza o valor para uma escala de 0 a 100
    const percentual = ((valor - minimo) / (maximo - minimo)) * 100;

    // Impede que a barra ultrapasse os limites
    return Math.max(0, Math.min(100, percentual));

  });

}


// SENSOR CARD

function SensorCard({ sensor }) {

  const Icon = sensor.icon;

  const nota = sensor.notaValor;

  const corNota = Number.isFinite(nota) && nota > 50
    ? "nota-verde"
    : "nota-vermelha";

  return (
    <div className={`sensor-card ${sensor.color}`}>

      <div className="sensor-header">

        <Icon size={45} strokeWidth={2} />

        <span className={corNota}>
          {sensor.title}
        </span>

      </div>

      <div className="sensor-value">
        {sensor.value}
      </div>

      <div className="sensor-bottom">

        <div className="bars">

          {sensor.bars.map((height, index) => (

            <div
              key={index}
              className="bar"
              style={{ height: `${height}%` }}
              title={`Leitura ${index + 1}`}
            />

          ))}

        </div>

        <Activity size={24} />

      </div>

    </div>
  );
}


// DADOS ATUAIS

function CurrentData({ resultadoDia }) {

  const [periodoSelecionado, setPeriodoSelecionado] = useState("Dia");

  // Verifica se o período selecionado é Semana
  const modoSemana = periodoSelecionado === "Semana";

  // Escolhe as médias de acordo com o período

  const mediaAtributos = modoSemana
    ? resultadoDia?.media7DiasTotal ?? {}
    : resultadoDia?.mediaAtributos ?? {};

  // Escolhe os dados das barras de acordo com o período

  const dadosLeituras = modoSemana
    ? resultadoDia?.media7Dias ?? {}
    : resultadoDia?.dados ?? {};

  // Notas individuais
  const notasIndividuais = resultadoDia?.notasAtributos ?? {};


  // Configuração dos sensores e suas escalas

  const sensors = [

    {
      title: "TEMPERATURA",
      nota: "temperatura",
      notaValor: notasIndividuais.temperatura,
      value: mediaAtributos.temperatura != null
        ? `${mediaAtributos.temperatura.toFixed(1)} °C`
        : "--",
      icon: Thermometer,
      color: "teal",
      bars: criarBarras(
        dadosLeituras.temperatura,
        5,
        40
      )
    },

    {
      title: "UMIDADE DO AR",
      nota: "umidadeAr",
      notaValor: notasIndividuais.umidadeAr,
      value: mediaAtributos.umidadeAr != null
        ? `${mediaAtributos.umidadeAr.toFixed(1)}%`
        : "--",
      icon: Droplets,
      color: "teal",
      bars: criarBarras(
        dadosLeituras.umidadeAr,
        0,
        100
      )
    },

    {
      title: "LUZ (LDR)",
      nota: "luz",
      notaValor: notasIndividuais.luz,
      value: mediaAtributos.luz != null
        ? mediaAtributos.luz.toFixed(0)
        : "--",
      icon: Sun,
      color: "lime",
      bars: criarBarras(
        dadosLeituras.luz,
        0,
        6000
      )
    },

    {
      title: "UMIDADE DO SOLO",
      nota: "umidadeSolo",
      notaValor: notasIndividuais.umidadeSolo,
      value: mediaAtributos.umidadeSolo != null
        ? `${mediaAtributos.umidadeSolo.toFixed(1)}%`
        : "--",
      icon: Droplets,
      color: "teal",
      bars: criarBarras(
        dadosLeituras.umidadeSolo,
        0,
        100
      )
    }

  ];


  return (

    <section className="current-data">

      <div className="section-title">

        <div className="title-icon">
          <Sprout />
        </div>

        <h2>DADOS DA PLANTA</h2>

        <div className="title-line" />

        <span className="slashes">////</span>

      </div>


      <div className="period-buttons" aria-label="Período dos dados atuais">

        {["Dia", "Semana"].map((periodo) => (

          <button
            key={periodo}
            type="button"
            className={`period-button ${
              periodoSelecionado === periodo ? "active" : ""
            }`}
            aria-pressed={periodoSelecionado === periodo}
            onClick={() => setPeriodoSelecionado(periodo)}
          >
            {periodo}
          </button>

        ))}

      </div>


      <div className="sensor-grid">

        {sensors.map((sensor) => (

          <SensorCard
            key={sensor.title}
            sensor={sensor}
          />

        ))}

      </div>

    </section>

  );
}


// CARTÃO DA PLANTA

function PlantCard({ resultadoDia }) {

  const mediaPonderada = resultadoDia?.mediaPonderada;

  const notaGeral = mediaPonderada != null
    ? mediaPonderada / 10
    : null;

  const statusPlanta = notaGeral === null
    ? "SEM DADOS"
    : notaGeral >= 7
      ? "SAUDÁVEL"
      : notaGeral >= 5
        ? "ATENÇÃO"
        : "PRECISA DE CUIDADOS";

  const imagemPlanta = notaGeral !== null && notaGeral < 5
    ? plantaTriste
    : plantaFeliz;

  return (

    <section className="plant-card">

      <div className="plant-title">
        <span>SUA PLANTA</span>
      </div>

      <div className="plant-image">

        <img
          src={imagemPlanta}
          alt="Estado atual da planta"
          className="plant-illustration"
        />

      </div>

      <div className="healthy">

        <Leaf size={25} />

        {statusPlanta} | NOTA: {
          notaGeral !== null
            ? notaGeral.toFixed(2)
            : "--"
        }

      </div>

    </section>

  );

}


// INFORMAÇÕES DA PLANTA

function PlantInfo({
  listaPlantas,
  especieSelecionada,
  setEspecieSelecionada
}) {

  return (

    <section className="plant-info">

      <div className="info-header">
        <Leaf />
        <span>INFORMAÇÕES DA PLANTA</span>
      </div>

      <div className="info-content">

        {/* ESPÉCIE */}

        <div className="info-row">

          <Leaf />

          <strong>ESPÉCIE</strong>

          <select
            value={especieSelecionada}
            onChange={(e) => setEspecieSelecionada(e.target.value)}
          >

            {listaPlantas.map((planta) => (

              <option key={planta.id} value={planta.nome}>
                {planta.nome}
              </option>

            ))}

          </select>

        </div>


        {/* LOCAL */}

        <div className="info-row">

          <MapPin />

          <strong>LOCAL</strong>

          <select defaultValue="1" aria-label="Sensor associado à planta">

            <option value="1">Sensor 1</option>
            <option value="2">Sensor 2</option>

          </select>

        </div>


        {/* IDADE */}

        <div className="info-row">

          <Sprout />

          <strong>IDADE</strong>

          <select defaultValue="3">

            <option value="1">1 mês</option>
            <option value="2">2 meses</option>
            <option value="3">3 meses</option>
            <option value="4">4 meses</option>
            <option value="5">5 meses</option>
            <option value="6">6 meses</option>
            <option value="12">1 ano</option>
            <option value="24">2 anos</option>
            <option value="36">3 anos ou mais</option>

          </select>

        </div>

      </div>

      <div className="plant-message">

        <p>
          Plantas conectam pessoas
          <br />
          a um futuro mais verde.
        </p>

      </div>

    </section>

  );

}


// CALENDÁRIO

function Calendar({ resultadoDia }) {

  const today = new Date();

  // Notas calculadas dos últimos 30 dias
  const notas30Dias = resultadoDia?.notas30Dias ?? [];

  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();

  const monthName = new Intl.DateTimeFormat("pt-BR", {
    month: "long"
  }).format(today);

  const formattedMonth =
    monthName.charAt(0).toUpperCase() + monthName.slice(1);

  const daysInMonth = new Date(
    currentYear,
    currentMonth + 1,
    0
  ).getDate();

  const firstDay = new Date(
    currentYear,
    currentMonth,
    1
  ).getDay();

  const emptyDays = Array.from({
    length: firstDay
  });

  const days = Array.from(
    { length: daysInMonth },
    (_, index) => index + 1
  );


  return (

    <section className="calendar">

      <div className="section-title">

        <div className="title-icon">
          <CalendarDays />
        </div>

        <h2>CALENDÁRIO</h2>

        <div className="title-line" />

      </div>


      <div className="month">

        <strong>
          {formattedMonth} {currentYear}
        </strong>

      </div>


      <div className="weekdays">

        <span>DOM</span>
        <span>SEG</span>
        <span>TER</span>
        <span>QUA</span>
        <span>QUI</span>
        <span>SEX</span>
        <span>SÁB</span>

      </div>


      <div className="days">

        {emptyDays.map((_, index) => (

          <div
            key={`empty-${index}`}
            className="day empty"
          />

        ))}


        {days.map((day) => {

          // Calcula quantos dias atrás essa data representa
          const diasDesdeHoje = today.getDate() - day;

          // Busca a nota correspondente no array
          const score = diasDesdeHoje >= 0
            ? notas30Dias[diasDesdeHoje]
            : null;

          const isToday = day === today.getDate();

          return (

            <div
              key={day}
              className={`day ${isToday ? "selected" : ""}`}
            >

              <span>
                {day}
              </span>

              {score !== null && score !== undefined && (

                <div className="day-tooltip">

                  <strong>
                    {day} de {formattedMonth}
                  </strong>

                  <div
                    className={`score ${
                      score < 5 ? "low-score" : ""
                    }`}
                  >
                    🌱 {score.toFixed(2)}/10
                  </div>

                  <small>
                    Desempenho da planta
                  </small>

                </div>

              )}

            </div>

          );

        })}

      </div>

    </section>

  );

}


// GRÁFICO DE LEITURAS RECENTES

function ReadingsChart({ resultadoDia }) {

  // Notas individuais das últimas sete leituras
  const notas = resultadoDia?.notasPadronizadasUltimasSeteLeituras ?? {};

  // Horários correspondentes às sete leituras
  const horarios = resultadoDia?.horariosUltimasSeteLeituras ?? [];

  // Organiza as notas em grupos, cada um representando uma leitura
  const values = Array.from(
    { length: Math.max(
      notas.temperatura?.length ?? 0,
      notas.umidadeAr?.length ?? 0,
      notas.luz?.length ?? 0,
      notas.umidadeSolo?.length ?? 0
    ) },
    (_, index) => [

      notas.temperatura?.[index] ?? null,

      notas.umidadeAr?.[index] ?? null,

      notas.luz?.[index] ?? null,

      notas.umidadeSolo?.[index] ?? null

    ]
  );


  // Formata os horários para DD/MM HHh

  const collectionTimes = horarios.map((horario) => {

    if (!horario) return "--";

    const timestamp = new Date(horario);

    if (Number.isNaN(timestamp.getTime())) return "--";

    const dia = String(timestamp.getDate()).padStart(2, "0");
    const mes = String(timestamp.getMonth() + 1).padStart(2, "0");
    const hora = String(timestamp.getHours()).padStart(2, "0");

    return `${dia}/${mes} ${hora}h`;

  });


  return (

    <section className="readings">

      <div className="readings-header">

        <div className="section-title">

          <div className="title-icon">
            <BarChart3 />
          </div>

          <h2>LEITURAS RECENTES</h2>

          <div className="title-line" />

          <span className="slashes">////</span>

        </div>

      </div>


      <div className="chart">

        <div className="y-axis">

          <span>10</span>
          <span>8</span>
          <span>6</span>
          <span>4</span>
          <span>2</span>
          <span>0</span>

        </div>

        <div className="chart-area">

          <div className="grid-lines">

            {[0, 1, 2, 3, 4].map((line) => (
              <div key={line} />
            ))}

          </div>

          <div className="chart-bars">

            {values.map((group, index) => (

              <div className="bar-group" key={index}>

                {group.map((value, i) => (

                  <div
                    key={i}
                    className={`chart-bar bar-${i}`}
                    style={{
                      height: `${
                        value !== null
                          ? Math.max(0, Math.min(10, value)) * 10
                          : 0
                      }%`
                    }}
                    title={`${
                      [
                        "Temperatura",
                        "Umidade do ar",
                        "Luz",
                        "Umidade do solo"
                      ][i]
                    }: ${value !== null ? `${value}/10` : "--"}`}
                  />

                ))}

              </div>

            ))}

          </div>

          <div className="x-axis">

            {collectionTimes.map((hour, index) => (

              <span key={`${hour}-${index}`}>
                {hour}
              </span>

            ))}

          </div>

        </div>

      </div>


      <div className="legend">

        <span>
          <i className="legend-temperature" />
          Temperatura (°C)
        </span>

        <span>
          <i className="legend-air" />
          Umidade do ar (%)
        </span>

        <span>
          <i className="legend-light" />
          Luz (LDR)
        </span>

        <span>
          <i className="legend-soil" />
          Umidade do solo
        </span>

      </div>

    </section>

  );

}


// APP PRINCIPAL

export default function App() {

  const [especieSelecionada, setEspecieSelecionada] = useState(
    listaPlantas[0]?.nome ?? ""
  );

  // Planta selecionada
  const plantaAtual = pegarDadosPlantaEscolhida(
    listaPlantas,
    especieSelecionada
  );

  // Dados ideais da planta
  const dadosIdeais = coletarDadosIdeaisPlanta(plantaAtual);

  // Resultado dos cálculos
  const resultadoDia = dadosIdeais
    ? coletarDadosAtuais(
        dadosSeparados.ultimasLeituras,
        dadosSeparados.leiturasSemana,
        dadosSeparados.leiturasMes,
        dadosIdeais
      )
    : null;


  useEffect(() => {

    console.log("PLANTA ATUAL:", plantaAtual);
    console.log("DADOS IDEAIS:", dadosIdeais);
    console.log("RESULTADO DO DIA:", resultadoDia);
    console.log("MÉDIAS DOS 7 GRUPOS:", resultadoDia?.media7Dias);
    console.log("MÉDIAS TOTAIS:", resultadoDia?.media7DiasTotal);
    console.log("NOTAS DOS 30 DIAS:", resultadoDia?.notas30Dias);

  }, [plantaAtual, dadosIdeais, resultadoDia]);


  return (

    <div className="dashboard">

      <main className="main-content">

        <div className="top-grid">

          <PlantCard
            resultadoDia={resultadoDia}
          />

          <CurrentData
            resultadoDia={resultadoDia}
          />

          <PlantInfo
            listaPlantas={listaPlantas}
            especieSelecionada={especieSelecionada}
            setEspecieSelecionada={setEspecieSelecionada}
          />

        </div>


        <div className="bottom-grid">

          <Calendar
            resultadoDia={resultadoDia}
          />

          <ReadingsChart
            resultadoDia={resultadoDia}
          />

        </div>

      </main>

    </div>

  );

}

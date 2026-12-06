const API_URL = "http://localhost:3001";

async function getJson(path) {
  const response = await fetch(`${API_URL}${path}`);

  if (!response.ok) {
    let mensagem = `Erro ${response.status}`;

    try {
      const erro = await response.json();
      mensagem = erro.erro || erro.mensagem || mensagem;
    } catch {}

    throw new Error(mensagem);
  }

  return response.json();
}

export async function buscarSensores() {
  return getJson("/sensores");
}

export async function buscarAnalise(idControlador) {
  return getJson(`/analises/${idControlador}`);
}

export async function buscarHistorico(idControlador, limite = 240) {
  return getJson(
    `/leituras/historico/${idControlador}?limite=${limite}&ordem=desc`
  );
}

export async function buscarPlantas(){
    return getJson(
        `/plantas`
    );
}
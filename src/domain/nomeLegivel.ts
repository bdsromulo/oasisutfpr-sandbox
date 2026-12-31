/**
 * Ajustes de texto feitos só na exibição. O dado da matriz, da oferta e do
 * histórico continua como a fonte publica.
 */

/**
 * Conectivos que o português escreve em minúscula no meio de um nome próprio.
 * A matriz e o histórico da UTFPR vêm com cada palavra capitalizada
 * ("Análise E Projeto De Sistemas"), o que lê como texto de máquina.
 */
const CONECTIVOS = new Set([
  "a", "à", "ao", "aos", "as", "às", "com", "da", "das", "de", "do", "dos",
  "e", "em", "na", "nas", "no", "nos", "o", "os", "ou", "para", "pela",
  "pelas", "pelo", "pelos", "por", "sem", "sob",
]);

/** O Portal grava "Estágio Curricular Supervisionado Ii". */
const NUMERAL_ROMANO = /^(?:I{2,3}|Iv|Vi{0,3}|Ix)[:,]?$/i;

/**
 * Siglas que o Portal grava como palavra comum. Só entram as que não se confundem com uma
 * palavra ou com um nome de pessoa.
 */
const SIGLAS = new Map(
  [
    "API", "APIs", "BIM", "CAE", "CFD", "CMMS", "CNC", "CSS", "DFX", "EJA", "GE", "GP", "HTML", "IoT", "MPB", "NoSQL", "ODS",
    "PDS", "PWM", "RF", "RM", "RMN", "RSSF", "SBCs", "SGBD", "STEAM", "TC", "TCC", "UX", "VHDL", "XX", "XXI",
  ].map((sigla) => [sigla.toLowerCase(), sigla]),
);

/** Erros de digitação do cadastro do Portal. O dado continua como veio, e só a tela corrige. */
const DIGITACAO: Record<string, string> = {
  Análide: "Análise",
  Aterramenteo: "Aterramento",
  "Àrea": "Área",
  Basedo: "Baseado",
  Eng_Computação: "Engenharia de Computação",
  Estagio: "Estágio",
  Inteligênciai: "Inteligência",
  Opçoes: "Opções",
  Profissinalizante: "Profissionalizante",
  Suoervisionado: "Supervisionado",
};

/** Corrige sigla e digitação sem mexer na pontuação grudada na palavra, como em "(Cmms)". */
function corrigirPalavra(palavra: string): string {
  return palavra.replace(/[\p{L}_]+/gu, (p) => DIGITACAO[p] ?? (/^\p{Lu}\p{Ll}/u.test(p) ? SIGLAS.get(p.toLowerCase()) : null) ?? p);
}

/**
 * Devolve o nome com os conectivos em minúscula, como em
 * "Análise e Projeto de Sistemas" ou "Fulano de Tal".
 *
 * A primeira e a última palavra ficam como vieram, porque ali a letra costuma
 * ser parte do nome ("A Engenharia...", "Física A", "Grupo E"). Palavras que
 * já chegam todas em maiúscula, como siglas, também não mudam. Palavra repetida
 * em seguida sai uma vez só, porque o Portal registra uma matéria como
 * "Atividades Complementares Complementares".
 */
export function nomeLegivel(nome: string | null | undefined): string {
  if (!nome) return "";
  const palavras = nome.split(" ").filter((p, i, todas) => p.length < 4 || p !== todas[i - 1]);
  const ultima = palavras.length - 1;
  return palavras
    .map((original, i) => {
      const p = corrigirPalavra(original);
      if (i > 0 && NUMERAL_ROMANO.test(p)) return p.toUpperCase();
      if (i === 0 || i === ultima) return p;
      const minuscula = p.toLocaleLowerCase("pt-BR");
      if (!CONECTIVOS.has(minuscula)) return p;
      // "DE" isolado num nome todo em caixa alta é sigla ou cabeçalho, não conectivo.
      if (p.length > 1 && p === p.toLocaleUpperCase("pt-BR")) return p;
      return minuscula;
    })
    .join(" ");
}

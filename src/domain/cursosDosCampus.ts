/**
 * Registro dos cursos com matriz que não precisam de código próprio (TASK-116).
 *
 * Cada linha descreve um curso. Dela saem os dados do curso (`dadosCurso.ts`), as
 * categorias (`cursos.ts`), a entrada no catálogo (`catalogo.ts`) e a escolha de matriz do
 * check-in. A matriz fica em `data/matrizes/<campus>/matriz-<numero>.json` e as turmas em
 * `data/ofertas/<campus>/<semestre>/<portal>.json`.
 *
 * Para incluir um curso, siga o `docs/PROTOCOLO-CURSO-NOVO.md`, gere o JSON com
 * `tools/parse_matriz_tabela.py` e acrescente a linha. `tests/cursos-dos-campus.test.ts`
 * confere a linha contra a matriz e contra as turmas.
 */
export interface CursoDoCampus {
  /** id do câmpus no catálogo */
  campus: string;
  /** código do curso no Portal */
  portal: string;
  matriz: number;
  nome: string;
  curto: string;
  /** horas do rodapé da matriz: obrigatórias, optativas, extensão e eletivas */
  horas: [number, number, number, number];
  /** conjunto do Ciclo de Humanidades, quando o curso tem um */
  humanidades?: number;
  /**
   * Conjuntos com carga própria a cumprir, fora o de humanidades. Quando as subáreas têm
   * carga e somam a do pai, o aluno cumpre uma a uma, então entram elas no lugar do pai.
   */
  grupos: number[];
  /** conjunto pai e os conjuntos dentro dele, como na legenda da matriz */
  subareas?: Record<number, number[]>;
  /** áreas entre as quais o aluno segue uma só, com os conjuntos de cada uma */
  umaSoArea?: number[][];
  /** estágio sem aula semanal, com a carga. O que tem turma segue como disciplina comum */
  estagios: [codigo: string, horas: number][];
  /**
   * As obrigatórias já fecham a extensão do curso. A CHEXT das optativas não muda o que
   * falta, então o app não a trata como extensão a cumprir.
   */
  extensaoSoObrigatorias?: true;
  /**
   * Matriz anterior à que as turmas de hoje usam, e a atual não está no Oásis. O curso só
   * abre pelo histórico. No catálogo ele continua com a visão por turmas, porque quem
   * escolhesse à mão cairia na matriz errada sem saber.
   */
  antiga?: true;
}

/**
 * Curso com duas matrizes aqui aparece com a vigente primeiro. É ela que o check-in sugere.
 */
export const CURSOS_DOS_CAMPUS: CursoDoCampus[] = [
  { campus: "apucarana", portal: "7", matriz: 34, nome: "Engenharia Têxtil", curto: "Eng. Têxtil", horas: [3465, 390, 435, 0], humanidades: 843, grupos: [845, 851], subareas: { 853: [845, 851] }, estagios: [["ECET7A", 360]] },
  { campus: "apucarana", portal: "16", matriz: 36, nome: "Engenharia Química", curto: "Eng. Química", horas: [3675, 105, 420, 0], humanidades: 844, grupos: [849], estagios: [["ECEQ7A", 360]] },
  { campus: "apucarana", portal: "18", matriz: 35, nome: "Engenharia Civil", curto: "Eng. Civil", horas: [3615, 270, 435, 0], humanidades: 840, grupos: [846, 850], subareas: { 854: [846, 850] }, estagios: [["ECEC8A", 360]] },
  { campus: "apucarana", portal: "19", matriz: 37, nome: "Engenharia Elétrica", curto: "Eng. Elétrica", horas: [3585, 225, 420, 0], humanidades: 842, grupos: [836], estagios: [["ECEL8A", 360]] },
  { campus: "apucarana", portal: "22", matriz: 32, nome: "Engenharia de Computação", curto: "Eng. de Computação", horas: [3595, 330, 420, 0], humanidades: 834, grupos: [835], estagios: [["EACO7A", 360]] },
  { campus: "campo-mourao", portal: "30", matriz: 86, nome: "Engenharia Civil", curto: "Eng. Civil", horas: [3630, 270, 435, 0], humanidades: 663, grupos: [664], estagios: [["ECV7008", 360]] },
  { campus: "campo-mourao", portal: "31", matriz: 88, nome: "Engenharia Eletrônica", curto: "Eng. Eletrônica", horas: [3180, 330, 360, 0], humanidades: 669, grupos: [665, 670], subareas: { 665: [666, 667, 668, 674, 675, 676] }, umaSoArea: [[666, 674], [667, 675], [668, 676]], estagios: [["EEL7003", 360]] },
  { campus: "campo-mourao", portal: "35", matriz: 84, nome: "Ciência da Computação", curto: "Ciência da Computação", horas: [2265, 630, 330, 0], humanidades: 657, grupos: [658], estagios: [["BCC4006", 360]] },
  { campus: "cornelio-procopio", portal: "29", matriz: 171, nome: "Tecnologia em Análise e Desenvolvimento de Sistemas", curto: "Análise e Desenv. de Sistemas", horas: [2190, 180, 240, 0], grupos: [1012], estagios: [["AS63G", 360]], extensaoSoObrigatorias: true },
  { campus: "cornelio-procopio", portal: "41", matriz: 173, nome: "Engenharia de Computação", curto: "Eng. de Computação", horas: [3360, 240, 360, 0], humanidades: 1019, grupos: [1020], estagios: [["EC46I", 360]], extensaoSoObrigatorias: true },
  { campus: "cornelio-procopio", portal: "42", matriz: 178, nome: "Engenharia Elétrica", curto: "Eng. Elétrica", horas: [3240, 300, 390, 0], grupos: [1032, 1033, 1034], subareas: { 1031: [1032, 1033], 1034: [1035, 1036, 1037] }, estagios: [["E10ECS", 360]] },
  { campus: "cornelio-procopio", portal: "43", matriz: 130, nome: "Engenharia Mecânica", curto: "Eng. Mecânica", horas: [3671, 311, 0, 0], humanidades: 986, grupos: [987], estagios: [["EM38H", 400]], antiga: true },
  { campus: "cornelio-procopio", portal: "46", matriz: 189, nome: "Licenciatura em Matemática", curto: "Lic. Matemática", horas: [3090, 150, 360, 0], grupos: [1066], estagios: [["LM15G", 100], ["LM16G", 100], ["LM17E", 100], ["LM18D", 100]] },
  { campus: "cornelio-procopio", portal: "49", matriz: 179, nome: "Engenharia de Controle e Automação", curto: "Eng. de Controle e Automação", horas: [2970, 360, 375, 0], grupos: [1039, 1040, 1041], subareas: { 1038: [1039, 1040], 1041: [1042, 1043, 1044, 1045] }, estagios: [["A8ESC", 360]] },
  { campus: "cornelio-procopio", portal: "49", matriz: 88, nome: "Engenharia de Controle e Automação", curto: "Eng. de Controle e Automação", horas: [3835, 540, 0, 0], humanidades: 132, grupos: [122, 989], estagios: [["ET61X", 400]] },
  { campus: "cornelio-procopio", portal: "62", matriz: 172, nome: "Engenharia Eletrônica", curto: "Eng. Eletrônica", horas: [3390, 300, 390, 0], humanidades: 1013, grupos: [1014], subareas: { 1014: [1015, 1016, 1017, 1018] }, estagios: [["EL101", 360]] },
  { campus: "cornelio-procopio", portal: "65", matriz: 175, nome: "Bacharelado em Engenharia de Software", curto: "Eng. de Software", horas: [3030, 180, 330, 0], grupos: [1021], estagios: [["ES46G", 360]], extensaoSoObrigatorias: true },
  { campus: "cornelio-procopio", portal: "96", matriz: 191, nome: "Engenharia de Computação", curto: "Eng. de Computação", horas: [3360, 240, 360, 0], humanidades: 1067, grupos: [1068], estagios: [["EC46I", 360]], extensaoSoObrigatorias: true },
  { campus: "curitiba", portal: "39", matriz: 920, nome: "Tecnologia em Radiologia", curto: "Radiologia", horas: [2565, 60, 300, 0], grupos: [1099], estagios: [["FIS80A", 600]] },
  { campus: "curitiba", portal: "185", matriz: 977, nome: "Tecnologia em Automação Industrial", curto: "Automação Industrial", horas: [2640, 150, 285, 0], grupos: [1130, 1132, 1133], subareas: { 1131: [1132, 1133] }, estagios: [["ELT80A", 360]], extensaoSoObrigatorias: true },
  { campus: "curitiba", portal: "214", matriz: 945, nome: "Bacharelado em Educação Física", curto: "Educação Física", horas: [2920, 210, 345, 90], grupos: [1061, 1062], estagios: [["EFI75E", 160], ["EFI76E", 160], ["EFI77E", 160], ["EFI78E", 160]], extensaoSoObrigatorias: true },
  { campus: "curitiba", portal: "227", matriz: 972, nome: "Bacharelado em Química", curto: "Química", horas: [2880, 240, 360, 0], humanidades: 1118, grupos: [1119], estagios: [["QBI7BQ", 360]] },
  { campus: "curitiba", portal: "239", matriz: 961, nome: "Bacharelado em Arquitetura e Urbanismo", curto: "Arquitetura e Urbanismo", horas: [3885, 270, 420, 0], humanidades: 1105, grupos: [1100, 1104], subareas: { 1100: [1101, 1102, 1103, 1106] }, estagios: [["ARQ70B", 360]] },
  { campus: "curitiba", portal: "239", matriz: 867, nome: "Bacharelado em Arquitetura e Urbanismo", curto: "Arquitetura e Urbanismo", horas: [3975, 300, 0, 0], humanidades: 980, grupos: [979, 1001], estagios: [["AU60V", 360]] },
  { campus: "curitiba", portal: "251", matriz: 979, nome: "Engenharia Elétrica", curto: "Eng. Elétrica", horas: [3525, 675, 420, 0], grupos: [1141, 1142, 1143, 1144, 1145], subareas: { 1145: [1150, 1151, 1152, 1153] }, umaSoArea: [[1150], [1151], [1152], [1153]], estagios: [["ELT78D", 360]], extensaoSoObrigatorias: true },
  { campus: "curitiba", portal: "254", matriz: 960, nome: "Engenharia Civil", curto: "Eng. Civil", horas: [3840, 210, 450, 0], humanidades: 1097, grupos: [1098], estagios: [["COC70A", 360]] },
  { campus: "curitiba", portal: "265", matriz: 959, nome: "Licenciatura em Matemática", curto: "Lic. Matemática", horas: [2685, 285, 330, 0], grupos: [1075, 1076, 1077], estagios: [] },
  { campus: "curitiba", portal: "274", matriz: 967, nome: "Bacharelado em Administração", curto: "Administração", horas: [2865, 120, 315, 90], grupos: [1113, 1114, 1115, 1116], subareas: { 1112: [1113, 1114, 1115, 1116] }, estagios: [["GEE70A", 360]], extensaoSoObrigatorias: true },
  { campus: "curitiba", portal: "298", matriz: 982, nome: "Bacharelado em Comunicação Organizacional", curto: "Comunicação Organizacional", horas: [2235, 180, 285, 0], grupos: [1157], estagios: [["LICOM70A", 360]] },
  { campus: "curitiba", portal: "340", matriz: 963, nome: "Licenciatura em Letras Inglês", curto: "Lic. Letras Inglês", horas: [2880, 270, 330, 90], grupos: [1108, 1109, 1110], subareas: { 1107: [1108, 1109] }, estagios: [] },
  { campus: "curitiba", portal: "362", matriz: 980, nome: "Engenharia Ambiental e Sanitária", curto: "Eng. Ambiental", horas: [3375, 30, 390, 60], grupos: [1154], estagios: [["COCS70B", 360]] },
  { campus: "curitiba", portal: "398", matriz: 948, nome: "Bacharelado em Química Ambiental", curto: "Química Ambiental", horas: [3105, 180, 375, 0], grupos: [1064, 1067, 1066], subareas: { 1063: [1064, 1067] }, estagios: [["QBI7QA", 360]] },
  { campus: "curitiba", portal: "409", matriz: 995, nome: "Licenciatura em Física", curto: "Lic. Física", horas: [3345, 120, 390, 0], grupos: [1223], estagios: [] },
  { campus: "dois-vizinhos", portal: "6", matriz: 52, nome: "Engenharia Florestal", curto: "Eng. Florestal", horas: [4075, 360, 450, 0], humanidades: 821, grupos: [822], estagios: [["ES10FL", 400]] },
  { campus: "dois-vizinhos", portal: "11", matriz: 66, nome: "Bacharelado em Agronomia", curto: "Agronomia", horas: [4435, 165, 465, 0], humanidades: 839, grupos: [840], estagios: [["ES10AG", 400]], extensaoSoObrigatorias: true },
  { campus: "dois-vizinhos", portal: "18", matriz: 56, nome: "Bacharelado em Engenharia de Software", curto: "Eng. de Software", horas: [2975, 225, 330, 0], humanidades: 824, grupos: [825], estagios: [["ES18SW", 400]], extensaoSoObrigatorias: true },
  { campus: "dois-vizinhos", portal: "40", matriz: 61, nome: "Bacharelado em Ciências Biológicas", curto: "Ciências Biológicas", horas: [3110, 180, 336, 0], grupos: [838], estagios: [["ECS18CB", 360]] },
  { campus: "francisco-beltrao", portal: "11", matriz: 37, nome: "Engenharia Química", curto: "Eng. Química", horas: [3750, 300, 450, 0], humanidades: 932, grupos: [931], estagios: [["QUI111", 360]] },
  { campus: "guarapuava", portal: "1", matriz: 27, nome: "Engenharia Mecânica", curto: "Eng. Mecânica", horas: [3030, 210, 360, 0], humanidades: 346, grupos: [347], estagios: [["MEC58H", 360]] },
  { campus: "guarapuava", portal: "5", matriz: 22, nome: "Engenharia Civil", curto: "Eng. Civil", horas: [3120, 360, 390, 0], humanidades: 343, grupos: [342], estagios: [["CIV27H", 360]] },
  { campus: "guarapuava", portal: "13", matriz: 19, nome: "Engenharia Mecatrônica", curto: "Eng. Mecatrônica", horas: [3285, 300, 390, 0], humanidades: 334, grupos: [335], estagios: [["MCT16H", 360]] },
  { campus: "londrina", portal: "1", matriz: 59, nome: "Tecnologia em Alimentos", curto: "Alimentos", horas: [2730, 0, 285, 30], grupos: [], estagios: [["ESTAL1", 360]], extensaoSoObrigatorias: true },
  { campus: "londrina", portal: "3", matriz: 60, nome: "Engenharia Ambiental e Sanitária", curto: "Eng. Ambiental", horas: [3750, 90, 420, 120], grupos: [897, 898], estagios: [["ESTAS1", 360]] },
  { campus: "londrina", portal: "17", matriz: 70, nome: "Licenciatura em Química", curto: "Lic. Química", horas: [3150, 150, 330, 0], grupos: [909, 910], estagios: [], extensaoSoObrigatorias: true },
  { campus: "londrina", portal: "23", matriz: 63, nome: "Engenharia Mecânica", curto: "Eng. Mecânica", horas: [3150, 330, 390, 0], humanidades: 901, grupos: [902, 903, 904], estagios: [["ESTME1", 360]] },
  { campus: "londrina", portal: "28", matriz: 73, nome: "Engenharia Química", curto: "Eng. Química", horas: [3885, 75, 420, 120], grupos: [915], estagios: [["ESTEQ11", 360]] },
  { campus: "londrina", portal: "28", matriz: 62, nome: "Engenharia Química", curto: "Eng. Química", horas: [3885, 75, 420, 120], grupos: [908], estagios: [["ESTEQ1", 360]] },
  { campus: "londrina", portal: "45", matriz: 74, nome: "Bacharelado em Ciência de Dados e Inteligência Artificial", curto: "Ciência de Dados e IA", horas: [3060, 150, 0, 0], humanidades: 916, grupos: [917], estagios: [["ESTCD1", 405]] },
  { campus: "medianeira", portal: "201", matriz: 655, nome: "Engenharia de Alimentos", curto: "Eng. de Alimentos", horas: [3450, 255, 420, 0], humanidades: 955, grupos: [956], estagios: [["EALI1", 360]], extensaoSoObrigatorias: true },
  { campus: "medianeira", portal: "219", matriz: 654, nome: "Ciência da Computação", curto: "Ciência da Computação", horas: [2865, 315, 330, 0], humanidades: 963, grupos: [964], estagios: [["ECC1", 360]] },
  { campus: "medianeira", portal: "220", matriz: 656, nome: "Engenharia Elétrica", curto: "Eng. Elétrica", horas: [3300, 225, 375, 0], humanidades: 959, grupos: [960], estagios: [["EELE1", 360]] },
  { campus: "pato-branco", portal: "186", matriz: 638, nome: "Tecnologia em Análise e Desenvolvimento de Sistemas", curto: "Análise e Desenv. de Sistemas", horas: [2190, 90, 240, 0], humanidades: 777, grupos: [776, 778], estagios: [["ES43S", 360]] },
  { campus: "pato-branco", portal: "195", matriz: 640, nome: "Engenharia de Computação", curto: "Eng. de Computação", horas: [3630, 420, 440, 0], humanidades: 797, grupos: [791], subareas: { 791: [792, 793, 794, 795, 796] }, estagios: [["ES40CP", 360]] },
  { campus: "pato-branco", portal: "203", matriz: 636, nome: "Engenharia Civil", curto: "Eng. Civil", horas: [3660, 240, 430, 0], humanidades: 786, grupos: [785], estagios: [["ES40CV", 360]] },
  { campus: "pato-branco", portal: "204", matriz: 642, nome: "Engenharia Mecânica", curto: "Eng. Mecânica", horas: [3495, 270, 420, 0], humanidades: 800, grupos: [799], estagios: [["ES49MC", 360]] },
  { campus: "pato-branco", portal: "228", matriz: 639, nome: "Bacharelado em Agronomia", curto: "Agronomia", horas: [4215, 90, 450, 0], grupos: [784], estagios: [["ES40G", 360]] },
  { campus: "ponta-grossa", portal: "37", matriz: 821, nome: "Engenharia Química", curto: "Eng. Química", horas: [3405, 240, 405, 0], humanidades: 789, grupos: [788], estagios: [["QM610C", 360]] },
  { campus: "ponta-grossa", portal: "38", matriz: 822, nome: "Engenharia Mecânica", curto: "Eng. Mecânica", horas: [3405, 240, 420, 0], humanidades: 801, grupos: [776], estagios: [["MEC66G", 360]] },
  { campus: "ponta-grossa", portal: "39", matriz: 826, nome: "Ciência da Computação", curto: "Ciência da Computação", horas: [2505, 750, 330, 0], humanidades: 781, grupos: [782], estagios: [["CC66E", 360]] },
  { campus: "ponta-grossa", portal: "41", matriz: 819, nome: "Engenharia de Produção", curto: "Eng. de Produção", horas: [3300, 555, 435, 0], humanidades: 778, grupos: [777, 805, 806, 807], estagios: [["EP58F", 360]] },
  { campus: "ponta-grossa", portal: "82", matriz: 827, nome: "Engenharia de Bioprocessos e Biotecnologia", curto: "Eng. de Bioprocessos", horas: [3225, 270, 375, 0], humanidades: 783, grupos: [784], estagios: [["BP67C", 360]] },
  { campus: "ponta-grossa", portal: "82", matriz: 802, nome: "Engenharia de Bioprocessos e Biotecnologia", curto: "Eng. de Bioprocessos", horas: [3488, 270, 0, 0], humanidades: 758, grupos: [759], estagios: [["BP39B", 400]] },
  { campus: "ponta-grossa", portal: "85", matriz: 820, nome: "Engenharia Elétrica", curto: "Eng. Elétrica", horas: [2985, 270, 360, 0], humanidades: 785, grupos: [790], subareas: { 790: [791, 792, 793, 794, 795, 796, 797, 798] }, estagios: [["EE10C", 360]] },
  { campus: "santa-helena", portal: "1", matriz: 14, nome: "Licenciatura em Ciências Biológicas", curto: "Lic. Ciências Biológicas", horas: [3220, 165, 405, 0], grupos: [414, 415], estagios: [["EST14", 165]], extensaoSoObrigatorias: true },
  { campus: "santa-helena", portal: "2", matriz: 11, nome: "Bacharelado em Ciência da Computação", curto: "Ciência da Computação", horas: [3330, 360, 540, 0], humanidades: 412, grupos: [413], estagios: [["EO11", 360]], extensaoSoObrigatorias: true },
  { campus: "toledo", portal: "2", matriz: 58, nome: "Tecnologia em Processos Químicos", curto: "Processos Químicos", horas: [2430, 135, 285, 0], humanidades: 66, grupos: [], estagios: [["TPQ53G", 360]] },
  { campus: "toledo", portal: "7", matriz: 52, nome: "Engenharia Eletrônica", curto: "Eng. Eletrônica", horas: [3345, 435, 390, 0], grupos: [50, 60, 54, 55], subareas: { 49: [50, 60] }, estagios: [["EET47F", 360]] },
  { campus: "toledo", portal: "17", matriz: 61, nome: "Tecnologia em Sistemas para Internet", curto: "Sistemas para Internet", horas: [2145, 0, 255, 0], grupos: [], estagios: [["TSIN31G", 360]] },
  { campus: "toledo", portal: "20", matriz: 55, nome: "Engenharia de Computação", curto: "Eng. de Computação", horas: [3255, 255, 360, 0], humanidades: 62, grupos: [61], estagios: [["ECP45G", 360]], extensaoSoObrigatorias: true },
];

/** Id do curso em `DadosCurso`. O final difere do id do catálogo, que é o da visão por turmas. */
export function idDoRegistro(c: Pick<CursoDoCampus, "campus" | "portal" | "matriz">): string {
  return `${c.campus}-${c.portal}-m${c.matriz}`;
}

/** Id do curso no catálogo, também usado como chave da escolha de matriz. */
export function chaveNoCatalogo(c: Pick<CursoDoCampus, "campus" | "portal">): string {
  return `${c.campus}-${c.portal}`;
}

/** Filho para pai, no formato que `DescricaoCurso.hierarquia` usa. */
export function hierarquiaDoRegistro(c: CursoDoCampus): Record<number, number> | undefined {
  if (!c.subareas) return undefined;
  return Object.fromEntries(
    Object.entries(c.subareas).flatMap(([pai, filhos]) => filhos.map((f) => [f, Number(pai)] as const)),
  );
}

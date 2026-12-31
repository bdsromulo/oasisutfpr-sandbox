// Publica o service worker e ajusta o manifesto do beta (TASK-122).
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

type Pedaco = { type: "chunk"; fileName: string; isEntry: boolean; imports: string[]; moduleIds: string[] };
type Saida = Record<string, Pedaco | { type: "asset"; fileName: string }>;

/**
 * Arquivos guardados na instalação: a entrada, as telas, o estilo e as fontes. Dado de curso fica
 * de fora, porque são centenas de arquivos e cada aluno usa os do próprio curso.
 */
export function nucleoDoApp(saida: Saida): string[] {
  const nucleo = new Set<string>();
  const incluir = (nome: string) => {
    if (nucleo.has(nome)) return;
    nucleo.add(nome);
    const p = saida[nome];
    if (p?.type === "chunk") p.imports.forEach(incluir);
  };
  for (const p of Object.values(saida)) {
    if (p.type === "chunk") {
      const eDado = p.moduleIds.some((id) => /[\\/]data[\\/]/.test(id));
      const eTela = p.moduleIds.some((id) => /[\\/]src[\\/]ui[\\/]/.test(id));
      if (p.isEntry || (eTela && !eDado)) incluir(p.fileName);
    } else if (/\.css$/.test(p.fileName) || /-latin-\d+-normal-[^/]*\.woff2$/.test(p.fileName)) {
      nucleo.add(p.fileName);
    }
  }
  return ["./", ...[...nucleo].sort(), "favicon.svg", "site.webmanifest"];
}

/** O beta instala ao lado do oficial, e o nome precisa separar os dois na tela do celular. */
export function manifestoDoBeta(texto: string): string {
  const m = JSON.parse(texto);
  return JSON.stringify({ ...m, name: "Oásis UTFPR (teste)", short_name: "Oásis teste" }, null, 2);
}

export function pwa(opcoes: { beta: boolean }): Plugin {
  let dist = "dist";
  let saida: Saida = {};
  return {
    name: "oasis-pwa",
    apply: "build",
    configResolved(config) {
      dist = config.build.outDir;
    },
    writeBundle(_, bundle) {
      saida = bundle as unknown as Saida;
    },
    // Depois de tudo escrito, para a versão levar em conta o HTML final.
    closeBundle: {
      order: "post",
      handler() {
        if (Object.keys(saida).length === 0) return;
        const modelo = readFileSync(fileURLToPath(new URL("sw.js", import.meta.url)), "utf8");
        const nucleo = JSON.stringify(nucleoDoApp(saida));
        const versao = createHash("sha256")
          .update(modelo + readFileSync(join(dist, "index.html"), "utf8") + Object.keys(saida).sort().join())
          .digest("hex")
          .slice(0, 12);
        writeFileSync(join(dist, "sw.js"), modelo.replace("__VERSAO__", versao).replace("__NUCLEO__", nucleo));
        if (opcoes.beta) {
          const caminho = join(dist, "site.webmanifest");
          writeFileSync(caminho, manifestoDoBeta(readFileSync(caminho, "utf8")));
        }
      },
    },
  };
}

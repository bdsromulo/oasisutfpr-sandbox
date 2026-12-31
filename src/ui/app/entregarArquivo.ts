// Entrega um arquivo à pessoa. No aplicativo abre o compartilhar do sistema, e no site baixa.
import { emModoApp } from "./modoApp";

function baixar(arquivo: File): void {
  const url = URL.createObjectURL(arquivo);
  const link = document.createElement("a");
  link.href = url;
  link.download = arquivo.name;
  link.click();
  // O iPhone lê o endereço depois do clique. Soltar na hora cancelava o arquivo.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function entregarArquivo(arquivo: File): Promise<void> {
  if (emModoApp() && navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo] });
      return;
    } catch (e) {
      // Fechou o painel sem escolher. Nos outros erros (tipo recusado, toque vencido) baixa.
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  baixar(arquivo);
}

# Sobre com a ilha em ASCII (TASK-125)

> **Descartada pelo dono em 01/01/2027.** A ilha foi retirada do sandbox. Este documento fica só como registro.

Documento do projeto. Aprovado em conceito pelo dono em 01/01/2027.

## Intenção

Experimentar uma página Sobre diferente, com animação em 3D. O restante do site continua como está. O dono quer testar esse tipo de coisa e ver no sandbox antes de decidir sobre a produção.

## Como funciona

1. A pessoa abre "Sobre o projeto" pelo mesmo botão de hoje.
2. Vê a ilha inteira, desenhada com caracteres, e o menu de seções no topo.
3. Clica num objeto da ilha ou num item do menu.
4. A câmera aproxima do objeto, o restante quase some, o desenho fica em cima e o texto da seção aparece embaixo, na rolagem normal da página.
5. Pelo menu ela passa direto de uma seção a outra. "Ilha", "Voltar à ilha", Esc e o voltar do navegador levam ao panorama.

| Seção | Objeto | Cor no escuro | Cor no claro |
|---|---|---|---|
| 01 A proposta | Lago | `#52b6ee` | `#0369a1` |
| 02 Dados locais | Baú | `#fecd0f` | `#8a6d00` |
| 03 Código aberto | Placa `</>` | `#5fd08a` | `#15803d` |
| 04 Gestão da Informação | Poço | `#f2994a` | `#c2410c` |
| 05 Créditos | Coroa no chão | `#f2545b` | `#b91c1c` |
| 06 Roadmap | Caminho de pedras | `#c4a3f7` | `#7e22ce` |

A terra, as palmeiras e o fundo da ilha ficam em branco e cinza. No tema claro, em cinza escuro sobre fundo claro. **Só o que é clicável tem cor.** Os objetos são pequenos em relação à ilha.

Cada objeto tem uma etiqueta com número e nome. A etiqueta é um botão. O objeto acende quando o cursor passa sobre ele.

A citação de Provérbios fica acima da ilha, junto do título. A linha de projeto independente e a citação de Isaías ficam no pé da página. O botão de contato fica na ponta do menu, e o cartão "Achou um erro?" continua no fim.

## Quem vê a ilha

A ilha aparece quando as três condições valem ao mesmo tempo.

- O build é o do sandbox (`__OASIS_BETA__`).
- A janela tem pelo menos 1024 px de largura e o ponteiro é fino (mouse ou trackpad).
- O sistema não pede para reduzir movimento.

Nos outros casos abre o Sobre de hoje, sem nenhuma mudança, e o código da ilha não é baixado.

A trava de beta existe porque a produção recebe o sandbox por `git merge`. Sem ela, o próximo merge levaria a ilha para o site final. Levar para a produção é tirar essa condição, e só o dono decide isso.

## Objetivos

- Uma forma ilustrada e interativa de ler o Sobre.
- Todo o conteúdo de hoje continua acessível, com os mesmos links e botões.
- Uma única fonte de texto para a versão da ilha e a versão atual.
- Uso por teclado.

## Fora do escopo

- Celular. Continua como hoje.
- Mudança em qualquer outra tela.
- Mudança no texto do Sobre.
- Three.js ou outra biblioteca de 3D.
- Contagem nova de analytics.

## O que faria o projeto falhar

- O texto ficar escondido atrás da animação ou exigir clique para quem só quer ler.
- A versão atual mudar para quem está no celular ou na produção.
- A página travar num PC de laboratório.
- Parecer enfeite genérico. Cada objeto precisa ter relação com a seção.

## Restrições do repositório

- `tests/apoiadores-sobre.test.ts` e `tests/textos-do-lancamento.test.ts` chamam `TelaSobre(...)` como função comum. Ela não pode usar hooks.
- `tests/telemetria.test.ts`, `tests/pagina-privacidade.test.ts` e `tests/envio-de-curso.test.ts` leem o arquivo `TelaSobre.tsx`. O texto das seções continua nele.
- `tests/sobriedade-ui.test.ts` varre `src/ui`, inclusive os arquivos novos.
- O JavaScript inicial tem teto de 300 KiB gzip (`scripts/verificar-bundle.mjs`). A ilha entra por `import()`.
- O site é estático e a CSP só aceita script da própria origem. Nada vem de CDN.
- O voltar do navegador usa `useCamadaHistorico`.

## Caminhos considerados

**Formato da página.** Foram vistos um redutor mecânico em vista explodida, cartas de matérias que mudam de forma, uma ilha que se transforma com a rolagem e a ilha como menu. O dono escolheu a ilha como menu, porque a pessoa escolhe o que quer ler e vai direto.

**Desenho.** Canvas 2D com projeção própria ou Three.js. O canvas próprio dá a estética de texto, e o protótipo inteiro com fontes ficou em 200 KiB num único HTML. Three.js somaria cerca de 150 KiB gzip para um resultado que não usa malha nem material. Ficou o canvas.

**Ritmo.** Anime.js ou um `requestAnimationFrame` escrito à mão. À mão evitaria uma dependência, que o guia de interface prefere. O dono pediu para testar o Anime.js, então ele conduz a câmera, carregado junto com a ilha.

## Decisões de implementação

- A lógica sem DOM (pontos da ilha, câmera, acerto de clique) fica separada do desenho e do React, para ter teste em Node.
- O gerador usa semente fixa. A ilha é a mesma em toda visita.
- O panorama parado é desenhado uma vez. O destaque do cursor usa uma segunda camada, só com o objeto apontado, para não redesenhar a ilha toda.
- Durante o movimento, se um quadro passar de 33 ms, a areia e o fundo são desenhados pela metade até a câmera parar.
- A escala do canvas é limitada a 1,5 vez a resolução da tela.

## Ajustes feitos na implementação

- **Rolagem.** No beta, a faixa de ambiente de testes e a capa empurravam a ilha para fora da tela. Ao abrir, a página rola o necessário para a ilha aparecer inteira. Ao escolher uma seção, o menu vai ao topo, para o texto caber embaixo do desenho.
- **Capa.** Título e parágrafo à esquerda e epígrafe à direita, para ocupar menos altura.
- **Desenho.** Os caracteres são escritos direto numa imagem. Com um `drawImage` por caractere o quadro passava de 40 ms numa máquina boa.
- **Terreno.** O dono achou o chão sorteado ruidoso e escolheu, em 01/01/2027, um chão apagado em grade regular, com um só caractere, beira marcada e o lado de baixo em camadas. Cada figura tem uma folga em volta. A outra opção mostrada foi uma ilha branca e cheia.
- **Falha de carga.** Aparece o Sobre de hoje, com todo o conteúdo, sem botão de tentar de novo.

## Exceções ao guia de interface

Valem só para esta página no beta.

- §3. Várias cores, inclusive vermelho, que o guia reserva para erro. A cor marca o que é clicável.
- §8. A transição de câmera dura 1,1 s e o guia pede de 120 a 180 ms.
- §10. Há uma dependência nova (`animejs`), fora do JavaScript inicial.

## Riscos

- Medido no build de beta. Sem limite de CPU o pior quadro é de 22 ms. Com a CPU limitada a 6 vezes, o pior fica entre 120 e 165 ms no começo do movimento, e o cursor sobre um objeto leva 11 ms. Falta medir num PC de laboratório de verdade.
- Créditos e Roadmap são longos. O desenho ocupa o alto da página e rola junto, então quem desce para ler deixa de vê-lo.

## Depois do teste

Se o dono aprovar para a produção, sai a condição de beta, as exceções ao guia entram no próprio guia ou são revistas, e `docs/GUIA-INTERFACE.md` ganha a nota da página.

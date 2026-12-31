# Oásis como aplicativo instalável (TASK-122)

Pedido do dono em 31/12/2026. Quem abre o Oásis no celular recebe a opção de instalar o aplicativo, no Android e no iPhone. Instalado, ele abre com interface própria de aplicativo e com todas as funções. O dono pediu para tocar do início ao fim sem parar para aprovação, com limite no sandbox. As escolhas abaixo são do desenvolvimento e podem ser revistas.

## Caminhos avaliados

1. **PWA com modo aplicativo no mesmo código (escolhido).** O manifesto e um service worker tornam o site instalável, e o código troca a moldura quando abre instalado. Continua estático, sem loja e com uma base só.
2. **PWA só com o ícone.** Seria rápido, mas abriria o site responsivo em tela cheia, que é o que o dono pediu para não ter.
3. **Aplicativo separado, em outro endereço ou com Capacitor.** Duplicaria as telas e, no iPhone, exigiria a loja da Apple.

## O que muda no aplicativo

- **Barra de título** fixa no topo, com o nome da tela, a busca e a seta de voltar nas telas internas. Substitui o cabeçalho do site.
- **Abas embaixo.** Situação, Planejar, Formatura, Match e Mais. Semestres arquivados passa para Mais.
- **Tela Mais** em lista, com perfil, aparência, configurações, novidades, ajuda e contato. Substitui o menu em gaveta, a pílula flutuante e o rodapé.
- **Voltar do Android** fecha a camada, depois volta para a aba inicial e só então sai.
- **Rolagem por aba.** Cada aba guarda a posição. Tocar na aba ativa leva ao topo.
- **Janelas viram gavetas** presas embaixo, que sobem em 180ms. É exceção ao §8 do guia, só no aplicativo.
- **Entrada em etapas** no lugar da página longa de check-in.
- **Compartilhar do sistema** para o savefile e a imagem da grade.
- **Atalhos** ao segurar o ícone, no Android.

O modo vale com o aplicativo instalado e tela abaixo de 1024px. Em tablet deitado e no computador fica a interface de sempre. A classe `modo-app` no `<html>` liga o variante `app:` do Tailwind.

## Convite

Só em celular e tablet, no navegador. No Android com Chrome, Edge ou Samsung o botão abre a instalação do sistema. No iPhone a Apple não permite instalar por botão, então abre o passo a passo. Dentro do Instagram e parecidos a instalação não existe, e a tela explica como abrir no navegador. Dispensar esconde por 30 dias, e o menu guarda a opção.

No iPhone o aplicativo tem armazenamento separado do Safari. O passo a passo avisa e oferece baixar o savefile antes.

## Sem internet e sem oferta velha

- O service worker só é registrado com o aplicativo instalado. O computador do laboratório nunca recebe.
- A página vem sempre da rede. A cópia guardada só entra sem conexão ou depois de 5 segundos sem resposta. Como o nome dos arquivos de turma muda com o conteúdo, página nova traz oferta nova.
- Arquivo de `assets/` tem hash no nome e vem do que já foi guardado.
- As outras telas do aplicativo são guardadas na instalação. As turmas entram quando o curso é usado.
- Ao voltar para o aplicativo, ele compara a versão com a do site e oferece atualizar.

**Desligar tudo.** Se der problema em produção, troque `scripts/sw.js` por um que apague os caches e chame `self.registration.unregister()`, e publique.

## Limites

- O login do Google e a instalação em aparelho real só dá para conferir em aparelho.
- No iPhone, a abertura mostra fundo liso por um instante, sem imagem própria.
- Notificação não entra. Exigiria servidor.
- Arrastar para fechar gaveta segue como decisão do dono (guia, §15).

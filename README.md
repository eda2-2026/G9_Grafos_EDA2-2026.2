# G9_Grafos_EDA2-2026.2

# Grafolândia

> Um jogo web interativo e educativo focado no aprendizado prático de **Grafos** e dos seus principais algoritmos de busca e de conectividade, desenvolvido para a disciplina de Estruturas de Dados e Algoritmos 2 (EDA2) na Universidade de Brasília (UnB).

---

## Sobre o Projeto

A **Grafolândia** transforma algoritmos de grafos em uma experiência gamificada. A cidade inteira é um grafo: cada **casa é um vértice**, cada **rua é uma aresta** e as ruas de mão única são **arestas dirigidas**. A carteirinha **Mimi** precisa entregar cartinhas para os vizinhos, e o jogador decide, passo a passo, qual casa ela visita em seguida, exatamente na ordem em que o algoritmo faria.

A cada clique, o jogo compara a jogada com a execução real do algoritmo e mostra o estado das estruturas auxiliares (**fila**, **pilha**, tempos de **descoberta/término**). Quando há erro, ele explica o motivo. Com isso, o jogador entende na prática como **BFS**, **DFS com backtrack** e a identificação de **Componentes Fortemente Conexas** percorrem o grafo em $O(V + E)$.

---

## Funcionalidades

* **BFS (Busca em Largura):** visita por camadas usando uma **fila (FIFO)**. Cada casa mostra o seu **nível** (distância em arestas até a origem), e as arestas da **árvore BFS** ficam destacadas.
* **DFS com Backtrack (Busca em Profundidade):** a Mimi vai o mais fundo possível e o jogador precisa indicar o **backtrack** quando não há mais vizinhos novos. O jogo mostra a **pilha de recursão**, os tempos **d/f** (descoberta/término) e, ao final, as **arestas de retorno**.
* **Componentes Fortemente Conexas:** em um grafo dirigido, o jogador pinta os "bairros" onde todo mundo consegue ir e voltar de todo mundo. A resolução mostra o **algoritmo de Kosaraju** animado passo a passo (DFS → grafo transposto $G^T$ → DFS em ordem decrescente de término).
* **Grafos Gerados Aleatoriamente:** quatro níveis de dificuldade, de 7 a 24 vértices: Fácil, Médio, Difícil e Gigante. Cada "Novo mapa" gera uma cidade diferente.
* **Feedback Explicativo:** botão de **Dica** para o próximo passo e mensagens que explicam cada erro (estado da fila, da pilha ou os caminhos que existem entre os vértices).
* **Gamificação:** corações (vidas), estrelas por desempenho, medalhas e confete ao concluir um mapa.
* **Dica pra Prova:** um resumo curto do que mais importa de cada algoritmo.
* **Dois Temas Visuais:** tema rosa e tema lilás escuro, com layout responsivo para computador e celular.
* **Renderização via SVG:** interface construída com HTML, CSS e JavaScript puro, sem bibliotecas ou dependências externas.

### Convenção usada

Para que exista uma única resposta certa, os empates são sempre resolvidos pela **ordem alfabética** dos vértices, e as buscas começam pelo vértice **A**, a casa da Mimi.

---

## Imagens

### Tenala inicial
<img alt="Tela inicial da Grafolândia" src="imagens/tela-inicial.png" />

### Modo BFS com a fila e os níveis
<img alt="Modo BFS com a fila e os níveis" src="imagens/bfs.png" />

### Modo DFS com backtrack no tema lilás
<img alt="Modo DFS com backtrack no tema lilás" src="imagens/dfs-backtrack.png" />

### Componentes fortemente conexas resolvidas pelo Kosaraju
<img alt="Componentes fortemente conexas resolvidas pelo Kosaraju" src="imagens/fortemente-conexos.png" />


## Estrutura do Repositório

```text
GX_Grafos_EDA2-2026.2/
│
├── index.html       # Interface principal do jogo, mapa em SVG e estrutura do DOM
├── style.css        # Estilização visual, temas rosa e lilás, animações e layout responsivo
├── script.js        # Geração dos grafos, algoritmos (BFS, DFS, Tarjan e Kosaraju) e lógica do jogo
├── imagens/         # Capturas de tela usadas neste README
└── README.md        # Documentação oficial do projeto
```

## Como Acessar

https://eda2-2026.github.io/G9_Grafos_EDA2-2026.2/

## Video

<div align="center">
  <a href="https://youtu.be/f337UNIHhAQ">
    <img src="https://img.youtube.com/vi/f337UNIHhAQ/hqdefault.jpg" width="50%" alt="Vídeo no YouTube">
  </a>
</div>

<p align="center">
  <b>Autores:</b>
  <a href="https://github.com/rayenealmeida">Rayene Almeida</a> e 
  <a href="https://github.com/RenataKurzawa">Renata Quadros</a>
</p>

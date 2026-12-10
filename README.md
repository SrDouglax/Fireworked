# Fireworked

Simulador de fogos de artifício em TypeScript e Canvas 2D, sem dependências em runtime. A ideia é reproduzir a dinâmica real de uma queima, em metros e segundos, em vez de só desenhar partículas bonitas.

## Como a física funciona

- **Subida do casco.** Arrasto quadrático e gravidade. A velocidade de saída é calculada para que o ápice caia na altitude pedida, e a espoleta estoura perto desse ponto. Um casco de 6" sobe uns 130 m em cerca de 5 s.
- **Estrelas.** Cada estrela segue `a = g - k·|v|·v`, em 3D. A velocidade inicial é resolvida a partir de `r(t) = ln(1 + k·v0·t) / k`, para que a esfera atinja o raio certo ao fim de 1,25 s. Depois as estrelas ficam penduradas e caem pela velocidade terminal.
- **Calibre.** A altitude do estouro cresce com o calibre (22 m por polegada) e o raio da esfera também (7,5 m por polegada). Tocar mais alto na tela dispara um calibre maior.
- **Câmera.** Pinhole, a 350 m dos tubos, com perspectiva real. Bombas mais distantes ficam menores.
- **Cor e queima.** Cada estrela acende, queima e esfria para laranja, como uma composição real. As caudas são faíscas que perdem velocidade rápido e ficam para trás.
- **Visual.** Cada estrela é uma risca fina na direção do movimento, com um ponto pequeno na frente. Sem halos grandes nem névoa, que é o que denuncia efeito de computador.
- **Som.** Sintetizado em tempo real, sem arquivos. Chega com o atraso físico da distância (a 350 m são cerca de 1 s) e perde agudos com ela. Há baque do tubo, estalo seco, ronco grave, eco do relevo, crepitar do crackle e o estalo da crossette.

## Tipos de bomba

Peony, Mum (crisântemo, com cauda), Ring (anel num plano aleatório), Heart (coração), Willow (salgueiro dourado), Palm (palmeira), Crossette (as estrelas se dividem em cruz), Crackle (estrelas que estalam ao fim) e Strobe (estrelas piscantes).

## Controles

| Ação | Mouse ou toque | Teclado |
| --- | --- | --- |
| Lançar uma bomba onde tocar | clique ou toque | |
| Tipo de bomba | chips da barra | `1` a `9`, `0` aleatório |
| Show automático | botão play | `A` |
| Câmera lenta | botão relógio | `S` |
| Som | botão alto-falante | `M` |
| Finale | botão de brilho | `Espaço` |
| Tela cheia | botão de cantos | `F` |
| Esconder a barra | | `H` |

A barra some sozinha depois de alguns segundos parados. Com `prefers-reduced-motion`, o clarão das explosões e o piscar das estrelas ficam bem mais suaves.

## Rodando

```bash
pnpm install
pnpm dev
```

## Estrutura

```
src/
├── physics.ts            Constantes físicas e fórmulas (arrasto, apogeu, raio)
├── index.ts              Liga o motor, o show automático e a interface
├── style.css
└── modules/
    ├── Engine.ts         Câmera, cascos em voo, clarões, desenho e laço principal
    ├── Particles.ts      Estrelas e faíscas num pool de arrays tipados
    ├── Shells.ts         Os nove tipos de bomba e as paletas de cor
    ├── Audio.ts          Síntese de som, atraso e filtragem por distância
    ├── Show.ts           Show automático e finale
    ├── Controls.ts       Barra, atalhos e estados
    └── Sprites.ts        Pontos e clarões pré-renderizados
```

## Desempenho

As riscas são agrupadas por cor, alfa e espessura, e cada grupo vira um único `stroke`. Céu, estrelas e relevo são pintados uma vez. As partículas ficam em arrays tipados e o motor baixa a densidade das caudas sozinho se o quadro demorar.

## Aproximações assumidas

A subida do casco é acelerada em 2x (`ASCENT_SPEEDUP` em `physics.ts`) para o toque não esperar uns 5 s pelo estouro. Troque por 1 para tempo real. O restante segue os tempos físicos.

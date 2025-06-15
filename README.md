# ✨ Firework Simulator em TypeScript

Uma simulação de fogos de artifício bonita e performática, criada com HTML5 Canvas e TypeScript. O projeto demonstra animações baseadas em física e técnicas avançadas de otimização, como _Object Pooling_, para garantir uma execução fluida.

## 🚀 Funcionalidades

- **Física Realista:** As partículas seguem uma trajetória balística com gravidade e atrito do ar.
- **Interatividade:** Clique em qualquer lugar na tela para lançar um novo foguete.
- **Explosões Coloridas:** Cores vibrantes e aleatórias para cada explosão.
- **Rastro de Foguete:** Os foguetes deixam um rastro de faíscas enquanto sobem.
- **Explosões em Cascata:** Um foguete pode explodir em outros foguetes menores, criando um efeito espetacular.
- **Alta Performance:** Utiliza um padrão de **Object Pooling** para reciclar partículas, evitando pausas do _Garbage Collector_ e garantindo uma animação suave mesmo com milhares de partículas na tela.

---

## 💻 Tecnologias Utilizadas

- **HTML5 Canvas:** Para a renderização 2D.
- **TypeScript:** Para um código mais robusto, escalável e fácil de manter.
- **Vite:** Como ferramenta de build e servidor de desenvolvimento rápido.

---

## 🏛️ Estrutura do Projeto

O código é organizado de forma modular para facilitar a compreensão e a extensão.

```
/
├── public/               # Arquivos estáticos
├── src/
│   ├── modules/
│   │   ├── FireworkedEngine.ts # O motor principal que gerencia o loop de animação
│   │   ├── Firework.ts         # Classe para o foguete e sua explosão
│   │   ├── Sparkle.ts          # Classe para uma única partícula (faísca)
│   │   ├── SparklePool.ts      # Gerenciador do pool de partículas para reciclagem
│   │   ├── Vector3.ts          # Utilitário para matemática de vetores
│   │   └── const.ts            # Constantes globais (ex: gravidade)
│   ├── main.ts             # Ponto de entrada: inicializa o canvas e o motor
│   └── style.css           # Estilização básica
├── index.html            # Arquivo HTML principal
├── package.json
└── README.md             # Este arquivo
```

---

## ⚙️ Como Funciona

### O Loop Principal (`FireworkedEngine`)

O coração da simulação é o método `mainLoop` na classe `FireworkedEngine`. Ele usa `requestAnimationFrame` para criar um loop de renderização eficiente. A cada quadro, ele:

1.  Limpa o canvas.
2.  Calcula o `deltaTime` para garantir que a animação seja consistente independentemente da taxa de quadros.
3.  Atualiza a posição e o estado de cada foguete.
4.  Desenha cada foguete e suas partículas no canvas.
5.  Remove os foguetes "mortos" (que já explodiram e cujas partículas já desapareceram).

### Otimização com Object Pooling (`SparklePool`)

Para evitar criar e destruir centenas de objetos `Sparkle` a cada segundo (o que causaria lentidão e "engasgos"), o projeto utiliza um **Pool de Objetos**.

- Na inicialização, uma grande quantidade de objetos `Sparkle` é criada e mantida em um "pool".
- Quando uma explosão ocorre, em vez de criar novos objetos com `new Sparkle()`, ela solicita objetos inativos do pool.
- Esses objetos são reconfigurados com nova posição, cor e velocidade.
- Quando a vida de uma partícula termina, ela não é destruída, mas sim devolvida ao pool para ser reutilizada mais tarde.

---

## 🤝 Contribuições

Contribuições são bem-vindas\! Se você tiver ideias para novas funcionalidades ou encontrar um bug, sinta-se à vontade para abrir uma _issue_ ou enviar um _pull request_.
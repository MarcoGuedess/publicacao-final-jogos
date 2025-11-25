# 🐉 Dragon Rising - O Santuário Esquecido

<div align="center">

![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=three.js&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)

**Um Action RPG 3D desenvolvido com Three.js**

*Trabalho Final - Desenvolvimento de Jogos 2025*

</div>

---

## 📖 História

> *Há séculos, o Santuário Esquecido guardava segredos antigos...*
> 
> *Até que a escuridão despertou os mortos. Esqueletos corrompidos agora vagam pelos salões sagrados.*
> 
> *Apenas um guerreiro corajoso pode restaurar a paz.*
> 
> *Kaelen, o Cavaleiro da Luz, atendeu ao chamado.*

---

## 🎮 Controles

| Tecla | Ação |
|:---:|:---|
| `W A S D` | Movimento |
| `Mouse` | Mirar / Rotacionar |
| `LMB` (Clique Esquerdo) | Ataque |
| `RMB` (Clique Direito) | Bloquear |
| `SHIFT` | Esquiva |
| `Q` | **Corte de Terra** - Ataque em área |
| `E` | **Cura** - Recupera vida |
| `R` | **Bola de Fogo** - Projétil mágico |
| `ESC` | Pausar |

---

## ⚔️ Habilidades

### 🌍 Corte de Terra (Q)
Kaelen salta e desfere um poderoso golpe no chão, causando dano em área a todos os inimigos próximos.
- **Custo:** 10 Mana
- **Cooldown:** 3 segundos
- **Dano:** 15

### 💚 Cura (E)
Canaliza energia vital para recuperar pontos de vida.
- **Custo:** 20 Mana
- **Cooldown:** 7 segundos
- **Cura:** 20 HP

### 🔥 Bola de Fogo (R)
Lança um projétil flamejante na direção do mouse.
- **Custo:** 15 Mana
- **Cooldown:** 2 segundos
- **Dano:** 12

---

## 👹 Inimigos

### Esqueletos

| Tipo | HP | Dano | Características |
|:---|:---:|:---:|:---|
| 💀 **Minion** | 5 | 4 | Inimigo básico, rápido mas fraco |
| ⚔️ **Warrior** | 12 | 8 | Tanque com espada e escudo |
| 🗡️ **Rogue** | 7 | 5 | Muito rápido, ataca frequentemente |
| 🔮 **Mage** | 6 | 10 | Atira bolas de fogo e cura aliados |

### 💀 SARUMAN - O Esqueleto Gigante (Boss)

O temível guardião do Santuário. Um esqueleto colossal com poderes obscuros.

**Stats:**
- ❤️ **250 HP**
- ⚔️ **18 de Dano** (+5 por fase)
- 🏃 **Velocidade Alta**

**Habilidades:**
- **Ataque Brutal** - Golpe devastador com espada gigante
- **Investida** - Corre em linha reta causando dano massivo
- **Ground Slam** - Salta e causa dano em área
- **Teleporte** - Aparece atrás do jogador
- **Invisibilidade** - Fica transparente enquanto atira magias

**Fases:**
1. **Fase 1** (100-60% HP): Ataques normais + Investida
2. **Fase 2** (60-30% HP): + Teleporte + Ground Slam
3. **Fase 3** (30-0% HP): + Invisibilidade, velocidade aumentada

---

## 🛠️ Tecnologias Utilizadas

- **[Three.js](https://threejs.org/)** - Engine 3D WebGL
- **[Vite](https://vitejs.dev/)** - Build tool e dev server
- **JavaScript ES6+** - Linguagem de programação
- **HTML5 / CSS3** - Interface do usuário

---

## 📦 Assets

- **Modelos 3D:** [KayKit](https://kaylousberg.itch.io/) - Adventurers, Skeletons, Dungeon
- **Modelos 3D:** [Kenney](https://kenney.nl/) - Fantasy Town Kit, Dungeon Kit
- **UI:** RPG UI Pack by Franuka
- **Músicas:** Medieval Tracks & Ambient RPG Tracks
- **Efeitos Sonoros:** Freesound.org

---

## 🚀 Como Executar

### Pré-requisitos
- [Node.js](https://nodejs.org/) (v16 ou superior)
- npm ou yarn

### Instalação

```bash
# Clone o repositório
git clone https://github.com/JuliaSouzaLopes/trabFinal12LopesGuedesMacedo

# Entre na pasta do projeto
cd dragon-rising/codendome

# Instale as dependências
npm install

# Inicie o servidor de desenvolvimento
npm run dev
```

### Build para Produção

```bash
npm run build
```

Os arquivos serão gerados na pasta `dist/`.

---

## 📁 Estrutura do Projeto

```
codendome/
├── public/
│   ├── models/          # Modelos 3D (.glb, .gltf)
│   │   ├── Animation/   # Animações
│   │   ├── Dungeons/    # Cenário
│   │   ├── Enemies/     # Inimigos
│   │   └── Textures/    # Texturas
│   ├── Sounds/          # Músicas e efeitos sonoros
│   └── ui/              # Assets da interface
├── src/
│   ├── Characters/      # Classes dos personagens
│   │   ├── Kaelen.js    # Jogador
│   │   ├── Enemy.js     # Inimigos
│   │   └── Saruman.js   # Boss
│   ├── Core/
│   │   └── InputManager.js
│   ├── Systems/
│   │   ├── AudioManager.js
│   │   └── EffectManager.js
│   ├── Utils/
│   │   └── Resource.js
│   ├── World/
│   │   ├── MapBuilder.js
│   │   └── Projectile.js
│   ├── Game.js          # Loop principal
│   ├── main.js          # Entry point
│   └── style.css        # Estilos
├── index.html
└── package.json
```

---

## 🎵 Sistema de Áudio

- **Menu:** "Mystic Grove" - Música ambiente medieval
- **Gameplay:** "Ambient 9" - Exploração do dungeon
- **Boss Room:** "Ambient 3" - Tensão na batalha final
- **Efeitos:** Ataques, passos, esquivas, magias, mortes



---

## 👥 Equipe

| Nome | Função |
|:---|:---|
| **Lopes** | Desenvolvimento |
| **Guedes** | Desenvolvimento |
| **Macedo** | Desenvolvimento |

---

## 📄 Licença

Este projeto foi desenvolvido para fins educacionais como trabalho final da disciplina de Desenvolvimento de Jogos.

Os assets utilizados possuem suas respectivas licenças dos criadores originais (KayKit, Kenney, etc).

---

<div align="center">

**Desenvolvido com ❤️ e ☕**

*UniAcademia - 2025*

</div>

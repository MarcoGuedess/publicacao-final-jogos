import './style.css';
import Game from './Game.js';
import AudioManager from './Systems/AudioManager.js';

// ========== SISTEMA DE MENU ==========
class MenuSystem {
    constructor() {
        this.mainMenu = document.getElementById('main-menu');
        this.controlsScreen = document.getElementById('controls-screen');
        this.creditsScreen = document.getElementById('credits-screen');
        this.storyScreen = document.getElementById('story-screen');
        this.pauseMenu = document.getElementById('pause-menu');
        this.uiContainer = document.getElementById('ui-container');
        this.loaderSection = document.getElementById('loader-section');
        
        this.game = null;
        this.isLoading = false;
        this.isPaused = false;
        this.gameStarted = false;
        
        // AudioManager para o menu (compartilhado)
        this.audioManager = new AudioManager();
        
        this.storyLines = [
            "Há séculos, o Santuário Esquecido guardava segredos antigos...",
            "Até que a escuridão despertou os mortos...",
            "Esqueletos corrompidos agora vagam pelos salões sagrados.",
            "Apenas um guerreiro corajoso pode restaurar a paz.",
            "Kaelen, o Cavaleiro da Luz, atendeu ao chamado.",
            "Prepare-se para a batalha..."
        ];
        this.currentStoryLine = 0;
        this.storyTyping = false;
        
        this.setupEventListeners();
        this.setupMusicButton();
        this.setupPauseMenu();
        
        // Música começa após primeira interação
        this.musicStarted = false;
        this.setupMusicAutoStart();
    }
    
    setupMusicAutoStart() {
        // Navegadores modernos bloqueiam autoplay
        const startMusic = () => {
            if (!this.musicStarted && !this.gameStarted) {
                this.musicStarted = true;
                this.audioManager.playMusic('menu');
            }
        };
        
        // Eventos para iniciar música
        document.addEventListener('click', startMusic);
        document.addEventListener('keydown', startMusic);
        
        // Tenta tocar após pequeno delay
        setTimeout(() => {
            if (!this.musicStarted && !this.gameStarted) {
                this.audioManager.playMusic('menu');
                this.musicStarted = true;
            }
        }, 500);
    }
    
    setupMusicButton() {
        const btnMusic = document.getElementById('btn-music');
        const musicIcon = document.getElementById('music-icon');
        
        if (btnMusic) {
            btnMusic.addEventListener('click', (e) => {
                e.stopPropagation();
                
                // Inicia música se ainda não começou
                if (!this.musicStarted) {
                    this.musicStarted = true;
                    this.audioManager.playMusic('menu');
                }
                
                const isOn = this.audioManager.toggleMusic();
                musicIcon.textContent = isOn ? '🔊' : '🔇';
                btnMusic.classList.toggle('muted', !isOn);
            });
        }
        
        // Botão de música no jogo
        const btnMusicGame = document.getElementById('btn-music-game');
        const musicIconGame = document.getElementById('music-icon-game');
        
        if (btnMusicGame) {
            btnMusicGame.addEventListener('click', () => {
                const isOn = this.audioManager.toggleMusic();
                musicIconGame.textContent = isOn ? '🔊' : '🔇';
                btnMusicGame.classList.toggle('muted', !isOn);
                
                // Sincroniza com botão da pausa
                const musicIconPause = document.getElementById('music-icon-pause');
                const btnMusicPause = document.getElementById('btn-music-pause');
                if (musicIconPause) musicIconPause.textContent = isOn ? '🔊' : '🔇';
                if (btnMusicPause) btnMusicPause.classList.toggle('muted', !isOn);
            });
        }
    }
    
    setupPauseMenu() {
        // Botão Continuar
        document.getElementById('btn-resume').addEventListener('click', () => {
            this.resumeGame();
        });
        
        // Botão Controles na pausa
        document.getElementById('btn-pause-controls').addEventListener('click', () => {
            this.pauseMenu.style.display = 'none';
            this.controlsScreen.style.display = 'flex';
            this.cameFromPause = true;
        });
        
        // Botão Sair
        document.getElementById('btn-quit').addEventListener('click', () => {
            this.quitToMainMenu();
        });
        
        // Botão de música na pausa
        const btnMusicPause = document.getElementById('btn-music-pause');
        const musicIconPause = document.getElementById('music-icon-pause');
        
        if (btnMusicPause) {
            btnMusicPause.addEventListener('click', () => {
                const isOn = this.audioManager.toggleMusic();
                musicIconPause.textContent = isOn ? '🔊' : '🔇';
                btnMusicPause.classList.toggle('muted', !isOn);
                
                // Sincroniza com botão do jogo
                const musicIconGame = document.getElementById('music-icon-game');
                const btnMusicGame = document.getElementById('btn-music-game');
                if (musicIconGame) musicIconGame.textContent = isOn ? '🔊' : '🔇';
                if (btnMusicGame) btnMusicGame.classList.toggle('muted', !isOn);
            });
        }
        
        // Listener para ESC
        window.addEventListener('keydown', (e) => {
            if (e.code === 'Escape' && this.gameStarted) {
                if (this.isPaused) {
                    this.resumeGame();
                } else {
                    this.pauseGame();
                }
            }
        });
    }
    
    pauseGame() {
        if (!this.game || !this.gameStarted) return;
        
        this.isPaused = true;
        this.game.setPaused(true);
        
        // Mostra menu de pausa
        this.pauseMenu.style.display = 'flex';
        this.uiContainer.style.display = 'none';
        
        // TOCA MÚSICA DO MENU NA PAUSA
        this.audioManager.playMusic('menu');
        
        // Sincroniza ícone de música
        const isMuted = this.audioManager.musicMuted;
        const musicIconPause = document.getElementById('music-icon-pause');
        const btnMusicPause = document.getElementById('btn-music-pause');
        if (musicIconPause) musicIconPause.textContent = isMuted ? '🔇' : '🔊';
        if (btnMusicPause) btnMusicPause.classList.toggle('muted', isMuted);
        
        console.log('Jogo pausado - Música do menu tocando');
    }
    
    resumeGame() {
        if (!this.game) return;
        
        this.isPaused = false;
        this.game.setPaused(false);
        
        // Esconde menu de pausa
        this.pauseMenu.style.display = 'none';
        this.uiContainer.style.display = 'block';
        
        // VOLTA MÚSICA AMBIENTE OU BOSS
        if (this.game.isInBossRoom) {
            this.audioManager.playMusic('boss');
        } else {
            this.audioManager.playMusic('ambient');
        }
        
        console.log('Jogo retomado');
    }
    
    quitToMainMenu() {
        // Para música atual
        this.audioManager.stopMusic();
        
        // Esconde tudo
        this.pauseMenu.style.display = 'none';
        this.uiContainer.style.display = 'none';
        
        // Mostra menu principal
        this.mainMenu.style.display = 'flex';
        document.querySelector('.menu-buttons').style.display = 'flex';
        const musicBtn = document.getElementById('btn-music');
        if (musicBtn) musicBtn.style.display = 'flex';
        this.loaderSection.style.display = 'none';
        
        // Toca música do menu
        setTimeout(() => {
            this.audioManager.playMusic('menu');
        }, 600);
        
        // Reset estados
        this.isPaused = false;
        this.gameStarted = false;
        this.isLoading = false;
        
        // Recarrega para limpar tudo
        location.reload();
    }
    
    setupEventListeners() {
        document.getElementById('btn-play').addEventListener('click', () => this.startLoading());
        document.getElementById('btn-controls').addEventListener('click', () => this.showScreen('controls'));
        document.getElementById('btn-credits').addEventListener('click', () => this.showScreen('credits'));
        
        document.getElementById('btn-back-controls').addEventListener('click', () => {
            if (this.cameFromPause) {
                this.controlsScreen.style.display = 'none';
                this.pauseMenu.style.display = 'flex';
                this.cameFromPause = false;
            } else {
                this.showScreen('main');
            }
        });
        document.getElementById('btn-back-credits').addEventListener('click', () => this.showScreen('main'));
        
        window.addEventListener('keydown', (e) => {
            if (e.code === 'Space' && this.storyScreen.style.display !== 'none') {
                this.skipStory();
            }
        });
    }
    
    showScreen(screen) {
        this.mainMenu.style.display = 'none';
        this.controlsScreen.style.display = 'none';
        this.creditsScreen.style.display = 'none';
        
        switch(screen) {
            case 'main':
                this.mainMenu.style.display = 'flex';
                break;
            case 'controls':
                this.controlsScreen.style.display = 'flex';
                break;
            case 'credits':
                this.creditsScreen.style.display = 'flex';
                break;
        }
    }
    
    startLoading() {
        if (this.isLoading) return;
        this.isLoading = true;
        
        document.querySelector('.menu-buttons').style.display = 'none';
        const musicBtn = document.getElementById('btn-music');
        if (musicBtn) musicBtn.style.display = 'none';
        this.loaderSection.style.display = 'block';
        
        const canvas = document.querySelector('canvas.webgl');
        this.game = new Game(canvas, this);
        
        // O jogo usa o mesmo AudioManager do menu
        this.game.audioManager = this.audioManager;
    }
    
    updateLoadingBar(percent) {
        const bar = document.getElementById('loading-bar');
        const text = document.getElementById('loading-text');
        if (bar) bar.style.width = `${percent * 100}%`;
        if (text) {
            if (percent < 0.3) text.textContent = 'Carregando modelos...';
            else if (percent < 0.6) text.textContent = 'Preparando animações...';
            else if (percent < 0.9) text.textContent = 'Construindo mundo...';
            else text.textContent = 'Quase lá...';
        }
    }
    
    onLoadComplete() {
        document.getElementById('loading-text').textContent = 'Pronto!';
        setTimeout(() => {
            this.startStory();
        }, 500);
    }
    
    startStory() {
        // Para a música do menu
        this.audioManager.stopMusic();
        
        this.mainMenu.style.display = 'none';
        this.storyScreen.style.display = 'flex';
        this.currentStoryLine = 0;
        this.typeStoryLine();
    }
    
    typeStoryLine() {
        if (this.currentStoryLine >= this.storyLines.length) {
            this.endStory();
            return;
        }
        
        const line = this.storyLines[this.currentStoryLine];
        const element = document.getElementById('story-line');
        element.textContent = '';
        this.storyTyping = true;
        
        let charIndex = 0;
        const typeInterval = setInterval(() => {
            if (charIndex < line.length) {
                element.textContent += line[charIndex];
                charIndex++;
            } else {
                clearInterval(typeInterval);
                this.storyTyping = false;
                
                setTimeout(() => {
                    if (this.storyScreen.style.display !== 'none') {
                        this.currentStoryLine++;
                        this.typeStoryLine();
                    }
                }, 2000);
            }
        }, 50);
        
        this.currentTypeInterval = typeInterval;
    }
    
    skipStory() {
        if (this.storyTyping) {
            clearInterval(this.currentTypeInterval);
            const element = document.getElementById('story-line');
            element.textContent = this.storyLines[this.currentStoryLine];
            this.storyTyping = false;
            
            setTimeout(() => {
                this.currentStoryLine++;
                this.typeStoryLine();
            }, 500);
        } else {
            this.endStory();
        }
    }
    
    endStory() {
        this.storyScreen.style.opacity = '0';
        this.storyScreen.style.transition = 'opacity 1s';
        
        setTimeout(() => {
            this.storyScreen.style.display = 'none';
            this.storyScreen.style.opacity = '1';
            this.uiContainer.style.display = 'block';
            this.gameStarted = true;
            
            if (this.game) {
                this.game.createWorld();
                
                // Inicia a música ambiente
                this.audioManager.playMusic('ambient');
                
                // Sincroniza o ícone do botão
                const musicIconGame = document.getElementById('music-icon-game');
                const btnMusicGame = document.getElementById('btn-music-game');
                if (musicIconGame && btnMusicGame) {
                    const isMuted = this.audioManager.musicMuted;
                    musicIconGame.textContent = isMuted ? '🔇' : '🔊';
                    btnMusicGame.classList.toggle('muted', isMuted);
                }
            }
        }, 1000);
    }
}

// Inicia o sistema de menu
window.addEventListener('DOMContentLoaded', () => {
    new MenuSystem();
});
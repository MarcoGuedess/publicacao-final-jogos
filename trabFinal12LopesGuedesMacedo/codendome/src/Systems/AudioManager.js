export default class AudioManager {
    constructor() {
        this.sounds = {};
        this.volume = {
            master: 0.7,
            sfx: 0.8,
            music: 0.5 // Aumentei um pouco o volume da música
        };
        
        // Música atual tocando
        this.currentMusic = null;
        this.currentMusicName = null;
        this.musicMuted = false;
        
        // Lista de sons para carregar
        this.soundList = {
            // Ataques que não acertam (woosh)
            swing1: '/Sounds/742904__sadiquecat__woosh-plastic-perforated-steak-spatula-5.wav',
            swing2: '/Sounds/683101__florianreichelt__quick-woosh.mp3',
            
            // Ataque que acerta (hit + woosh)
            hit: '/Sounds/547040__cogfirestudios__hit-swing-sword-small-2.wav',
            
            // Passos
            footstepPlayer: '/Sounds/384880__ali_6868__right-gravel-footstep-5.wav',
            footstepSkeleton: '/Sounds/420253__redroxpeterpepper__step-skeleton-2.mp3',
            
            // Esquiva
            dodge: '/Sounds/353611__nightiknight__swish.mp3',
            
            // Mortes
            playerDeath: '/Sounds/409343__luminousfridge__player-death.mp3',
            skeletonDeath: '/Sounds/736663__kanyonwyvern__skeleton-gasp-final-breath-death-breath.wav',
            
            // Bola de fogo
            fireballLaunch: '/Sounds/223611__ctcollab__fire-ball-release.wav',
            fireballExplosion: '/Sounds/431174__highpixel__fireball-explosion.wav',
            
            // Cura
            healPlayer: '/Sounds/563662__eminyildirim__healing-spell.wav',
            healEnemy: '/Sounds/514273__jtn191__regen-healing1.wav'
        };
        
        // CORRIGIDO: Caminhos corretos das músicas
        // O arquivo tem espaço antes da extensão: "7. Mystic Grove .mp3"
        // Usamos a versão do Loops que não tem esse problema
        this.musicList = {
            menu: '/Sounds/10 Medieval Tracks Music pack/Loops/mp3/7. Mystic Grove.mp3',
            ambient: '/Sounds/10 Ambient RPG Tracks/mp3/Ambient 9.mp3',
            boss: '/Sounds/10 Ambient RPG Tracks/mp3/Ambient 3.mp3'
        };
        
        // Controle de tempo para não tocar sons muito frequentemente
        this.lastPlayed = {};
        this.minInterval = {
            footstepPlayer: 350,
            footstepSkeleton: 400,
            swing1: 100,
            swing2: 100,
            hit: 100,
            fireballLaunch: 200,
            fireballExplosion: 100,
            healPlayer: 500,
            healEnemy: 300
        };
        
        this.loadSounds();
        this.loadMusic();
    }
    
    loadSounds() {
        for (const [name, path] of Object.entries(this.soundList)) {
            const audio = new Audio(path);
            audio.preload = 'auto';
            audio.volume = this.volume.master * this.volume.sfx;
            this.sounds[name] = audio;
            this.lastPlayed[name] = 0;
        }
        console.log('AudioManager: Sons carregados');
    }
    
    loadMusic() {
        this.music = {};
        for (const [name, path] of Object.entries(this.musicList)) {
            const audio = new Audio(path);
            audio.preload = 'auto';
            audio.loop = true;
            audio.volume = this.volume.master * this.volume.music;
            this.music[name] = audio;
            
            // Log para debug
            audio.addEventListener('canplaythrough', () => {
                console.log(`Música "${name}" carregada: ${path}`);
            });
            audio.addEventListener('error', (e) => {
                console.error(`Erro ao carregar música "${name}": ${path}`, e);
            });
        }
        console.log('AudioManager: Músicas inicializadas');
    }
    
    // ========== CONTROLE DE MÚSICA ==========
    
    playMusic(musicName, fadeIn = true) {
        if (this.currentMusicName === musicName && this.currentMusic && !this.currentMusic.paused) {
            return; // Já está tocando essa música
        }
        
        const newMusic = this.music[musicName];
        if (!newMusic) {
            console.warn(`Música não encontrada: ${musicName}`);
            return;
        }
        
        console.log(`Tocando música: ${musicName}`);
        
        // Para a música atual com fade out
        if (this.currentMusic && !this.currentMusic.paused) {
            this.fadeOutMusic(this.currentMusic, 1000);
        }
        
        this.currentMusicName = musicName;
        this.currentMusic = newMusic;
        
        if (this.musicMuted) {
            newMusic.volume = 0;
        } else if (fadeIn) {
            newMusic.volume = 0;
            this.fadeInMusic(newMusic, 1500);
        } else {
            newMusic.volume = this.volume.master * this.volume.music;
        }
        
        newMusic.currentTime = 0;
        newMusic.play().then(() => {
            console.log(`Música "${musicName}" tocando`);
        }).catch(e => {
            console.log('Música aguardando interação do usuário:', e.message);
        });
    }
    
    fadeInMusic(audio, duration) {
        const targetVolume = this.volume.master * this.volume.music;
        const steps = 20;
        const stepTime = duration / steps;
        const volumeStep = targetVolume / steps;
        let currentStep = 0;
        
        const fadeInterval = setInterval(() => {
            currentStep++;
            if (currentStep >= steps || this.musicMuted) {
                audio.volume = this.musicMuted ? 0 : targetVolume;
                clearInterval(fadeInterval);
            } else {
                audio.volume = Math.min(volumeStep * currentStep, targetVolume);
            }
        }, stepTime);
    }
    
    fadeOutMusic(audio, duration) {
        const startVolume = audio.volume;
        const steps = 20;
        const stepTime = duration / steps;
        const volumeStep = startVolume / steps;
        let currentStep = 0;
        
        const fadeInterval = setInterval(() => {
            currentStep++;
            if (currentStep >= steps) {
                audio.pause();
                audio.volume = 0;
                clearInterval(fadeInterval);
            } else {
                audio.volume = Math.max(startVolume - (volumeStep * currentStep), 0);
            }
        }, stepTime);
    }
    
    stopMusic() {
        if (this.currentMusic) {
            this.fadeOutMusic(this.currentMusic, 500);
            this.currentMusic = null;
            this.currentMusicName = null;
        }
    }
    
    pauseMusic() {
        if (this.currentMusic && !this.currentMusic.paused) {
            this.currentMusic.pause();
        }
    }
    
    resumeMusic() {
        if (this.currentMusic && this.currentMusic.paused) {
            this.currentMusic.play().catch(e => {});
        }
    }
    
    toggleMusic() {
        this.musicMuted = !this.musicMuted;
        
        if (this.currentMusic) {
            if (this.musicMuted) {
                this.currentMusic.volume = 0;
            } else {
                this.currentMusic.volume = this.volume.master * this.volume.music;
            }
        }
        
        return !this.musicMuted; // Retorna true se música está ligada
    }
    
    setMusicMuted(muted) {
        this.musicMuted = muted;
        if (this.currentMusic) {
            this.currentMusic.volume = muted ? 0 : this.volume.master * this.volume.music;
        }
    }
    
    isMusicPlaying() {
        return this.currentMusic && !this.currentMusic.paused;
    }
    
    // ========== EFEITOS SONOROS ==========
    
    play(soundName, volumeMultiplier = 1.0) {
        const sound = this.sounds[soundName];
        if (!sound) {
            console.warn(`Som não encontrado: ${soundName}`);
            return;
        }
        
        const now = Date.now();
        const minInterval = this.minInterval[soundName] || 50;
        
        if (now - this.lastPlayed[soundName] < minInterval) {
            return;
        }
        
        this.lastPlayed[soundName] = now;
        
        const audioClone = sound.cloneNode();
        audioClone.volume = this.volume.master * this.volume.sfx * volumeMultiplier;
        audioClone.play().catch(e => {});
    }
    
    playRandom(soundNames, volumeMultiplier = 1.0) {
        const randomIndex = Math.floor(Math.random() * soundNames.length);
        this.play(soundNames[randomIndex], volumeMultiplier);
    }
    
    playSwing() {
        this.playRandom(['swing1', 'swing2'], 0.6);
    }
    
    playHit() {
        this.play('hit', 0.7);
        setTimeout(() => this.playRandom(['swing1', 'swing2'], 0.3), 50);
    }
    
    playPlayerFootstep() {
        this.play('footstepPlayer', 0.4);
    }
    
    playSkeletonFootstep() {
        this.play('footstepSkeleton', 0.3);
    }
    
    playDodge() {
        this.play('dodge', 0.7);
    }
    
    playPlayerDeath() {
        this.play('playerDeath', 1.0);
    }
    
    playSkeletonDeath() {
        this.play('skeletonDeath', 0.8);
    }
    
    playFireballLaunch() {
        this.play('fireballLaunch', 0.8);
    }
    
    playFireballExplosion() {
        this.play('fireballExplosion', 0.7);
    }
    
    // Player se curando - toca por apenas 2 segundos
    playPlayerHeal() {
        const sound = this.sounds['healPlayer'];
        if (!sound) return;
        
        const now = Date.now();
        if (now - this.lastPlayed['healPlayer'] < 500) return;
        this.lastPlayed['healPlayer'] = now;
        
        const audioClone = sound.cloneNode();
        audioClone.volume = this.volume.master * this.volume.sfx * 0.9;
        audioClone.play().catch(e => {});
        
        setTimeout(() => {
            audioClone.pause();
            audioClone.currentTime = 0;
        }, 2000);
    }
    
    playEnemyHeal() {
        this.play('healEnemy', 0.7);
    }
    
    // ========== VOLUME CONTROLS ==========
    
    setMasterVolume(value) {
        this.volume.master = Math.max(0, Math.min(1, value));
        this.updateMusicVolume();
    }
    
    setSfxVolume(value) {
        this.volume.sfx = Math.max(0, Math.min(1, value));
    }
    
    setMusicVolume(value) {
        this.volume.music = Math.max(0, Math.min(1, value));
        this.updateMusicVolume();
    }
    
    updateMusicVolume() {
        if (this.currentMusic && !this.musicMuted) {
            this.currentMusic.volume = this.volume.master * this.volume.music;
        }
    }
}
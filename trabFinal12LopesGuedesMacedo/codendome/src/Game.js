import * as THREE from 'three';
import Resources from './Utils/Resource.js';
import InputManager from './Core/InputManager.js';
import Kaelen from './Characters/Kaelen.js';
import Enemy from './Characters/Enemy.js';
import Saruman from './Characters/Saruman.js'; // Trocar Hornet por Saruman
import MapBuilder from './World/MapBuilder.js';
import EffectManager from './Systems/EffectManager.js';
import AudioManager from './Systems/AudioManager.js';

export default class Game {
    constructor(canvas, menuSystem = null) {
        this.canvas = canvas;
        this.menuSystem = menuSystem;
        this.sizes = { width: window.innerWidth, height: window.innerHeight };
        
        this.isPaused = false;
        
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color('#101015'); 
        this.camera = new THREE.PerspectiveCamera(35, this.sizes.width / this.sizes.height, 0.1, 200);
        this.camera.position.set(0, 15, 15);
        this.scene.add(this.camera);

        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
        this.renderer.setSize(this.sizes.width, this.sizes.height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        this.effectManager = new EffectManager(this.scene);
        this.effectManager.game = this; // Referência para acessar o boss
        this.audioManager = null;

        this.raycaster = new THREE.Raycaster();
        this.mousePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

        this.enemies = [];
        this.sarumanBoss = null; // NOVO - Boss separada
        this.input = new InputManager();
        this.resources = new Resources();
        this.fadedObjects = []; 
        this.worldCreated = false;
        
        this.isInBossRoom = false;
        this.bossRoomCenter = null;
        this.bossRoomRadius = 15;
        
        // Sistema de teleporte da porta
        this.doorPosition = null;
        this.bossRoomEntrance = null;
        this.hasEnteredBossRoom = false;
        this.teleportCooldown = 0;
        this.bossRoomCheckpoint = null; // Checkpoint para respawn
        
        this.resources.onProgress = (percent) => {
            if (this.menuSystem) {
                this.menuSystem.updateLoadingBar(percent);
            }
        };

        this.resources.onReady = () => {
            if (this.menuSystem) {
                this.menuSystem.onLoadComplete();
            } else {
                this.createWorld();
            }
        };

        this.clock = new THREE.Clock();
        this.lastTime = 0;
        window.addEventListener('resize', () => this.resize());
        this.resources.load();
        this.tick();
    }

    setPaused(paused) {
        this.isPaused = paused;
        if (paused) {
            this.lastTime = this.clock.getElapsedTime();
        } else {
            this.clock.start();
        }
    }

    createWorld() {
        if (this.worldCreated) return;
        this.worldCreated = true;
        
        this.mapBuilder = new MapBuilder(this.scene, this.resources);
        this.mapBuilder.build();

        this.kaelen = new Kaelen(this.scene, this.resources, this.input, this);
        
        if (this.mapBuilder.spawnPoint) {
            this.kaelen.model.position.copy(this.mapBuilder.spawnPoint);
        } else {
            this.kaelen.model.position.set(0, 0, 0);
        }

        // Guarda posição da porta para teleporte
        if (this.mapBuilder.doorPosition) {
            this.doorPosition = this.mapBuilder.doorPosition.clone();
            this.bossRoomEntrance = this.mapBuilder.bossRoomEntrance.clone();
        }

        if (this.mapBuilder.enemySpawns) {
            this.mapBuilder.enemySpawns.forEach(spawnData => {
                if (spawnData.type === 'boss') {
                    // Spawn do SARUMAN BOSS
                    this.spawnSarumanBoss(spawnData.pos);
                    this.bossRoomCenter = spawnData.pos.clone();
                } else {
                    this.spawnEnemy(spawnData.type, spawnData.pos);
                }
            });
        }
    }

    // Renomear método para Saruman
    spawnSarumanBoss(position) {
        this.sarumanBoss = new Saruman(this.scene, this.resources, position, this.kaelen);
        this.sarumanBoss.game = this;
        console.log('=== SARUMAN, O ESQUELETO GIGANTE APARECEU! ===');
    }

    spawnEnemy(type, position) {
        const meshName = 'skel_' + type;
        if (this.resources.items[meshName]) {
            const enemy = new Enemy(this.scene, this.resources, type, position, this.kaelen);
            enemy.game = this;
            this.enemies.push(enemy);
        }
    }

    playEffect(name, position, scale = 1.0, rotationY = 0) {
        if (this.effectManager) {
            this.effectManager.play(name, position, scale, rotationY);
        }
    }

    playSound(soundName, volumeMultiplier = 1.0) {
        if (this.audioManager) {
            this.audioManager.play(soundName, volumeMultiplier);
        }
    }

    checkBossRoom() {
        if (!this.bossRoomCenter || !this.kaelen || !this.kaelen.model) return;
        
        const playerPos = this.kaelen.model.position;
        const distanceToBoss = playerPos.distanceTo(this.bossRoomCenter);
        
        if (distanceToBoss < this.bossRoomRadius && !this.isInBossRoom) {
            this.isInBossRoom = true;
            console.log('Entrou na sala do boss!');
            
            if (this.audioManager) {
                this.audioManager.playMusic('boss');
            }
        }
        else if (distanceToBoss >= this.bossRoomRadius && this.isInBossRoom) {
            this.isInBossRoom = false;
            console.log('Saiu da sala do boss!');
            
            if (this.audioManager) {
                this.audioManager.playMusic('ambient');
            }
        }
    }

    // Sistema de teleporte pela porta
    checkDoorTeleport(deltaTime) {
        if (!this.doorPosition || !this.bossRoomEntrance || !this.kaelen || !this.kaelen.model) return;
        
        // Cooldown para evitar teleporte múltiplo
        if (this.teleportCooldown > 0) {
            this.teleportCooldown -= deltaTime;
            return;
        }
        
        const playerPos = this.kaelen.model.position;
        const distToDoor = playerPos.distanceTo(this.doorPosition);
        
        // Se chegou perto da porta
        if (distToDoor < 3.0 && !this.hasEnteredBossRoom) {
            this.hasEnteredBossRoom = true;
            this.teleportCooldown = 2.0;
            
            // PAUSA O JOGO durante a mensagem
            this.setPaused(true);
            
            // Congela o boss para não atacar
            if (this.sarumanBoss) {
                this.sarumanBoss.isFrozen = true;
            }
            
            // Mostra mensagem do boss
            if (this.menuSystem) {
                this.menuSystem.showBossMessage();
            } else {
                const bossMsg = document.getElementById('boss-message');
                if (bossMsg) {
                    bossMsg.style.display = 'flex';
                    setTimeout(() => {
                        bossMsg.style.display = 'none';
                    }, 4000);
                }
            }
            
            // Teleporta após a mensagem e DESPAUSA
            setTimeout(() => {
                if (this.kaelen && this.kaelen.model) {
                    this.kaelen.model.position.copy(this.bossRoomEntrance);
                    
                    // Efeito de teleporte
                    if (this.effectManager) {
                        this.playEffect('vfx_wind', this.bossRoomEntrance.clone(), 2.0);
                    }
                    
                    // Salva checkpoint na sala do boss
                    this.bossRoomCheckpoint = this.bossRoomEntrance.clone();
                    
                    console.log('Teleportado para a sala do boss!');
                }
                
                // DESPAUSA o jogo e libera o boss
                this.setPaused(false);
                if (this.sarumanBoss) {
                    this.sarumanBoss.isFrozen = false;
                }
                
                // Mostra barra de HP do boss
                this.showBossHealthBar(true);
                
            }, 4000);
        }
    }
    
    // Mostra/esconde barra de HP do boss
    showBossHealthBar(show) {
        const bossHpContainer = document.getElementById('boss-hp-container');
        if (bossHpContainer) {
            bossHpContainer.style.display = show ? 'block' : 'none';
        }
    }
    
    // Atualiza barra de HP do boss
    updateBossHealthBar() {
        if (!this.sarumanBoss) return;
        
        const hpBar = document.getElementById('boss-hp-bar');
        const hpCurrent = document.getElementById('boss-hp-current');
        const hpMax = document.getElementById('boss-hp-max');
        
        if (hpBar) {
            const percent = (this.sarumanBoss.currentHealth / this.sarumanBoss.maxHealth) * 100;
            hpBar.style.width = `${Math.max(0, percent)}%`;
        }
        if (hpCurrent) hpCurrent.textContent = Math.max(0, Math.floor(this.sarumanBoss.currentHealth));
        if (hpMax) hpMax.textContent = this.sarumanBoss.maxHealth;
    }

    resize() {
        this.sizes.width = window.innerWidth;
        this.sizes.height = window.innerHeight;
        this.camera.aspect = this.sizes.width / this.sizes.height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(this.sizes.width, this.sizes.height);
    }

    handleOcclusion() {
        if (!this.kaelen || !this.mapBuilder) return;

        this.fadedObjects.forEach(obj => {
            obj.traverse(child => {
                if (child.isMesh && child.material) {
                    child.material.transparent = false;
                    child.material.opacity = 1.0;
                    child.material.needsUpdate = true;
                }
            });
        });
        this.fadedObjects = [];

        const playerPos = this.kaelen.model.position.clone().add(new THREE.Vector3(0, 1.5, 0));
        const camPos = this.camera.position.clone();
        const direction = new THREE.Vector3().subVectors(playerPos, camPos);
        const distance = direction.length();
        direction.normalize();

        this.raycaster.set(camPos, direction);
        const intersects = this.raycaster.intersectObjects(this.mapBuilder.walls, true);

        for (const hit of intersects) {
            if (hit.distance < distance - 0.5) {
                let objectToFade = hit.object;
                while (objectToFade.parent && objectToFade.parent.type !== 'Scene' && objectToFade.parent.name !== 'SanctuaryMap') {
                    objectToFade = objectToFade.parent;
                }
                if (!this.fadedObjects.includes(objectToFade)) {
                    this.fadedObjects.push(objectToFade);
                    objectToFade.traverse(child => {
                        if (child.isMesh && child.material) {
                            child.material.transparent = true;
                            child.material.opacity = 0.25;
                            child.material.needsUpdate = true;
                        }
                    });
                }
            } else {
                break;
            }
        }
    }

    tick() {
        const deltaTime = this.isPaused ? 0 : this.clock.getDelta();

        if (this.effectManager && !this.isPaused) {
            this.effectManager.update(deltaTime, this.kaelen, this.enemies, this.mapBuilder);
        }

        if (!this.isPaused) {
            let mouseWorldPos = null;
            if (this.input) {
                this.raycaster.setFromCamera(this.input.mouse.position, this.camera);
                const target = new THREE.Vector3();
                this.raycaster.ray.intersectPlane(this.mousePlane, target);
                mouseWorldPos = target;
            }

            if (this.kaelen) {
                const attackInfo = this.kaelen.update(deltaTime, mouseWorldPos, this.enemies, this.mapBuilder);

                this.enemies = this.enemies.filter(e => e.model !== null);

                // Atualiza inimigos normais
                this.enemies.forEach(enemy => {
                    if (!enemy.isDead && enemy.model) {
                        enemy.update(deltaTime, this.kaelen.model.position, this.enemies, this.mapBuilder);
                        if (attackInfo) {
                            const hit = enemy.checkHit(attackInfo);
                            if (hit && this.audioManager) {
                                this.audioManager.playHit();
                            }
                        }
                    } else if (enemy.isDead && enemy.model) {
                        enemy.update(deltaTime, this.kaelen.model.position, this.enemies, this.mapBuilder);
                    }
                });

                // ATUALIZA SARUMAN BOSS
                if (this.sarumanBoss && !this.sarumanBoss.isDead && this.sarumanBoss.model) {
                    this.sarumanBoss.update(deltaTime, this.mapBuilder);
                    
                    if (attackInfo) {
                        const hit = this.sarumanBoss.checkHit(attackInfo);
                        if (hit && this.audioManager) {
                            this.audioManager.playHit();
                        }
                    }
                    
                    // Atualiza barra de HP do boss
                    this.updateBossHealthBar();
                }

                this.checkBossRoom();
                this.checkDoorTeleport(deltaTime);

                // Câmera Follow
                const targetX = this.kaelen.model.position.x;
                const targetZ = this.kaelen.model.position.z + 10;
                this.camera.position.x += (targetX - this.camera.position.x) * 5 * deltaTime;
                this.camera.position.z += (targetZ - this.camera.position.z) * 5 * deltaTime;
                this.camera.lookAt(this.kaelen.model.position);

                this.handleOcclusion();
            }
        }

        this.renderer.render(this.scene, this.camera);

        window.requestAnimationFrame(() => this.tick());
    }
}
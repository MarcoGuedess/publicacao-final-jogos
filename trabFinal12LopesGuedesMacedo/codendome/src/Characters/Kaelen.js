import * as THREE from 'three';

export default class Kaelen {
    constructor(scene, resources, input, game) {
        this.scene = scene;
        this.input = input;
        this.resources = resources;
        this.game = game;

        this.resource = resources.items.knight;
        this.texture = resources.items.knightTexture;
        this.swordResource = resources.items.sword;
        this.shieldResource = resources.items.shield;

        this.animMoveBasic = resources.items.animMoveBasic;
        this.animMoveAdv = resources.items.animMoveAdv;
        this.animGeneral = resources.items.animGeneral;
        this.animMelee = resources.items.animMelee;
        
        this.anims = [
            resources.items.animMelee,
            resources.items.animMoveBasic,
            resources.items.animMoveAdv,
            resources.items.animGeneral
        ];
        
        this.speed = 5.0;
        this.backwardSpeedMultiplier = 0.5;
        
        this.maxHealth = 50;
        this.currentHealth = this.maxHealth;
        this.maxMana = 30;
        this.currentMana = this.maxMana;
        
        this.attackRange = 2.5; 
        this.scale = new THREE.Vector3(0.7, 0.8, 0.7);

        this.state = 'idle'; 
        this.comboIndex = -1;
        this.isDead = false;
        this.isInvulnerable = false;
        
        this.lungeVelocity = new THREE.Vector3();
        this.lungeFriction = 5.0;

        // COOLDOWNS - skill2 agora tem 7 segundos
        this.cooldowns = { skill1: 0, skill2: 0, skill3: 0, dodge: 0 };
        this.maxCooldowns = { skill1: 3.0, skill2: 7.0, skill3: 2.0, dodge: 1.5 }; // skill2 = 7 seg

        // Skill1 state para animação de pulo
        this.skill1Phase = null;
        this.skill1Timer = 0;

        // Guarda a posição do mouse para a skill3
        this.lastMousePos = null;

        // UI Elements
        this.ui = {
            hp: document.getElementById('hp-bar'),
            mp: document.getElementById('mp-bar'),
            s1: document.querySelector('#skill-1 .cooldown-overlay'),
            s2: document.querySelector('#skill-2 .cooldown-overlay'),
            s3: document.querySelector('#skill-3 .cooldown-overlay')
        };

        this.animations = {};
        this.currentAction = null;
        this.mixer = null;

        // Controle de passos
        this.footstepTimer = 0;
        this.footstepInterval = 0.35; // Intervalo entre passos em segundos

        this.setModel();
    }

    setModel() {
        if(!this.resource) return;

        this.model = this.resource.scene;
        this.model.scale.copy(this.scale);
        this.model.position.set(0, 0, 0);
        
        if (this.texture) {
            this.texture.colorSpace = THREE.SRGBColorSpace;
            this.texture.magFilter = THREE.NearestFilter;
            this.texture.minFilter = THREE.NearestFilter;
            this.texture.flipY = false;
        }

        this.model.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                if (this.texture) child.material.map = this.texture;
            }
        });

        this.attachWeapons();
        this.scene.add(this.model);

        this.mixer = new THREE.AnimationMixer(this.model);
        let allClips = [];
        this.anims.forEach(f => { if(f && f.animations) allClips = [...allClips, ...f.animations]; });

        this.animations.idle = allClips.find(a => a.name === 'Idle_A') || allClips.find(a => a.name.toLowerCase().includes('idle'));
        
        const basicClips = this.animMoveBasic ? this.animMoveBasic.animations : [];
        this.animations.run = basicClips.find(a => a.name === 'Run_A') || allClips.find(a => a.name.toLowerCase().includes('run'));
        this.animations.block = allClips.find(a => a.name.includes('Block_Idle')) || this.animations.idle;
        this.animations.blockHit = allClips.find(a => a.name.includes('Block_Hit'));
        
        this.animations.attack = allClips.find(a => a.name.includes('Attack_Chop')) || allClips.find(a => a.name.toLowerCase().includes('attack'));
        
        // === ANIMAÇÕES DO MovementBasic (índice 0-based) ===
        if (basicClips.length > 4) {
            this.animations.jump = basicClips[2];
            this.animations.inAir = basicClips[3];
            this.animations.land = basicClips[4];
        }

        // === ANIMAÇÕES DO MovementAdvanced ===
        const advClips = this.animMoveAdv ? this.animMoveAdv.animations : [];
        if (advClips.length > 13) {
            this.animations.walkBackward = advClips[13];
            this.animations.runDiagonalRight = advClips[10];
            this.animations.runDiagonalLeft = advClips[9];
        }
        
        // Dodges - CORRIGIDO
        if (advClips.length > 5) {
            this.dodgeClips = {
                backward: advClips[2], 
                forward: advClips[3], 
                left: advClips[4], 
                right: advClips[5]
            };
            console.log("Dodge clips carregados:", this.dodgeClips);
        }

        // === ANIMAÇÃO DO CombatMelee (índice 8) ===
        const meleeClips = this.animMelee ? this.animMelee.animations : [];
        if (meleeClips.length > 8) {
            this.animations.skill1Attack = meleeClips[8];
        }

        const wantedAttacks = ["Melee_1H_Attack_Chop", "Melee_1H_Attack_Slice_Diagonal", "Melee_1H_Attack_Slice_Horizontal", "Melee_1H_Attack_Stab"];
        this.jumpAttackClip = allClips.find(a => a.name.includes("Melee_1H_Attack_Jump_Chop"));
        this.groundAttacks = allClips.filter(a => wantedAttacks.some(w => a.name.includes(w))).sort((a, b) => a.name.localeCompare(b.name));

        this.mixer.addEventListener('finished', (e) => {
            if (this.state === 'attack' || this.state === 'dodge' || this.state === 'skill') {
                if (this.skill1Phase === 'land') {
                    this.skill1Phase = null;
                }
                this.state = 'idle';
                this.isInvulnerable = false;
                this.playAnimation('idle', false, 0.2);
            }
        });

        if(this.animations.idle) this.playAnimation('idle');
    }

    attachWeapons() {
        let rightHand, leftHand;
        const shieldPos = { x: 0.1, y: 0.05, z: 0 };
        const shieldRot = { x: Math.PI / 2, y: Math.PI / 2, z: Math.PI / 2 };

        this.model.traverse((child) => {
            if (child.isBone) {
                const n = child.name.toLowerCase();
                if (n.includes('hand')) {
                    if ((n.includes('right') || n.endsWith('r')) && !n.includes('slot')) rightHand = child;
                    if ((n.includes('left') || n.endsWith('l')) && !n.includes('slot')) leftHand = child;
                }
            }
        });

        if (rightHand) {
            const slotR = new THREE.Group();
            slotR.name = 'handslotr'; 
            rightHand.add(slotR); 

            if (this.swordResource) {
                while(rightHand.children.length > 1) rightHand.remove(rightHand.children[1]);
                const sword = this.swordResource.scene.clone();
                sword.position.set(0, 0, 0.05); 
                sword.rotation.set(Math.PI, 0, Math.PI/2);
                sword.traverse(c => { if(c.isMesh) { c.castShadow = true; if(this.texture) c.material.map = this.texture; }});
                rightHand.add(sword); 
            }
        }

        if (leftHand) {
            const slotL = new THREE.Group();
            slotL.name = 'handslotl';
            leftHand.add(slotL);

            if (this.shieldResource) {
                while(leftHand.children.length > 1) leftHand.remove(leftHand.children[1]);
                const shield = this.shieldResource.scene.clone();
                shield.position.set(shieldPos.x, shieldPos.y, shieldPos.z); 
                shield.rotation.set(shieldRot.x, shieldRot.y, shieldRot.z);
                shield.traverse(c => { if(c.isMesh) { c.castShadow = true; if(this.texture) c.material.map = this.texture; }});
                leftHand.add(shield);
            }
        }
    }

    playAnimation(name, once = false, fade = 0.1, speed = 1.0) {
        let clip = typeof name === 'string' ? this.animations[name] : name;
        if (!clip) return;
        const action = this.mixer.clipAction(clip);
        action.timeScale = speed;
        if (once) {
            action.reset().setLoop(THREE.LoopOnce).clampWhenFinished = true;
            if (this.currentAction) { this.currentAction.fadeOut(fade); action.fadeIn(fade); }
            action.play();
            this.currentAction = action;
        } else {
            if (this.currentAction && this.currentAction.getClip().name === clip.name) return;
            action.reset().setLoop(THREE.LoopRepeat).play();
            if (this.currentAction) this.currentAction.crossFadeTo(action, fade);
            this.currentAction = action;
        }
    }

    performAttack() {
        if (this.state === 'attack' || this.state === 'dodge' || this.state === 'block' || this.state === 'skill') return;
        this.state = 'attack';
        let clipToPlay;
        if (this.input.keys.jump && this.jumpAttackClip) {
            clipToPlay = this.jumpAttackClip;
        } else {
            this.comboIndex = (this.comboIndex + 1) % this.groundAttacks.length;
            clipToPlay = this.groundAttacks[this.comboIndex];
        }
        if(!clipToPlay) clipToPlay = this.animations.idle;
        this.playAnimation(clipToPlay, true, 0.05, 1.4);
        const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.model.rotation.y);
        let force = clipToPlay.name.includes("Jump") ? 8.0 : 5.0;
        this.lungeVelocity.copy(forward).multiplyScalar(force);

        // SOM DE SWING (ataque)
        if (this.game && this.game.audioManager) {
            this.game.audioManager.playSwing();
        }

        return { position: this.model.position.clone(), direction: forward, range: this.attackRange };
    }

    performDodge() {
        if (this.state === 'dodge' || this.state === 'attack' || this.state === 'skill') return;
        if (this.cooldowns.dodge > 0) return;
        if (!this.dodgeClips) {
            console.warn("Dodge clips não carregados!");
            return;
        }
        if (!this.input.keys.forward && !this.input.keys.backward && !this.input.keys.left && !this.input.keys.right) return;

        this.state = 'dodge';
        this.isInvulnerable = true;
        this.cooldowns.dodge = this.maxCooldowns.dodge;
        
        let clip = null;
        let dodgeDir = new THREE.Vector3(0, 0, 0);
        let windDir = new THREE.Vector3(0, 0, 0);

        if (this.input.keys.forward) { 
            clip = this.dodgeClips.forward; 
            dodgeDir.set(0, 0, -1); 
            windDir.set(0, 0, 1);
        }
        else if (this.input.keys.backward) { 
            clip = this.dodgeClips.backward; 
            dodgeDir.set(0, 0, 1); 
            windDir.set(0, 0, -1);
        } 
        else if (this.input.keys.left) { 
            clip = this.dodgeClips.left; 
            dodgeDir.set(-1, 0, 0); 
            windDir.set(1, 0, 0);
        } 
        else if (this.input.keys.right) { 
            clip = this.dodgeClips.right; 
            dodgeDir.set(1, 0, 0); 
            windDir.set(-1, 0, 0);
        }

        if (clip) {
            this.playAnimation(clip, true, 0.1, 1.5);
        } else {
            console.warn("Clip de dodge não encontrado!");
            this.state = 'idle';
            this.isInvulnerable = false;
            return;
        }
        
        if(dodgeDir.lengthSq() > 0) dodgeDir.normalize();
        this.lungeVelocity.copy(dodgeDir).multiplyScalar(20.0);

        // SOM DE ESQUIVA
        if (this.game && this.game.audioManager) {
            this.game.audioManager.playDodge();
        }

        // Efeito de vento
        if (this.game && this.game.effectManager) {
            const windPos = this.model.position.clone().add(new THREE.Vector3(0, 1, 0));
            this.game.playEffect('vfx_wind', windPos, 1.5);
        }

        setTimeout(() => {
            if (this.state === 'dodge') {
                this.state = 'idle';
                this.isInvulnerable = false;
            }
        }, 600);
    }

    // SKILL 1 (Q) - CORTE DE TERRA com animação de pulo
    performSkill1() {
        if (this.state === 'attack' || this.state === 'dodge' || this.state === 'skill') return;
        
        this.state = 'skill';
        this.skill1Phase = 'jump';
        this.skill1Timer = 0;
        
        this.currentMana -= 10;
        this.cooldowns.skill1 = this.maxCooldowns.skill1;
        
        if (this.animations.jump) {
            this.playAnimation(this.animations.jump, true, 0.05, 1.5);
        }
    }

    updateSkill1(deltaTime) {
        if (!this.skill1Phase) return;
        
        this.skill1Timer += deltaTime;
        
        if (this.skill1Phase === 'jump' && this.skill1Timer > 0.2) {
            this.skill1Phase = 'air';
            this.skill1Timer = 0;
            if (this.animations.inAir) {
                this.playAnimation(this.animations.inAir, false, 0.05, 1.0);
            }
        }
        else if (this.skill1Phase === 'air' && this.skill1Timer > 0.3) {
            this.skill1Phase = 'attack';
            this.skill1Timer = 0;
            
            if (this.animations.skill1Attack) {
                this.playAnimation(this.animations.skill1Attack, true, 0.05, 1.8);
            } else if (this.animations.attack) {
                this.playAnimation('attack', true, 0.05, 2.0);
            }
            
            if(this.game) {
                const pos = this.model.position.clone().add(new THREE.Vector3(0, 0.5, 0));
                this.game.playEffect('vfx_slash', pos, 2.5, -this.model.rotation.y);
                
                // Dano em inimigos normais
                this.game.enemies.forEach(e => {
                    if(!e.isDead && e.model && e.model.position.distanceTo(this.model.position) < 4.0) {
                        e.takeDamage(15);
                        this.game.playEffect('vfx_hit', e.model.position.clone().add(new THREE.Vector3(0, 1, 0)), 2.0);
                    }
                });
                
                // Dano no BOSS SARUMAN
                if (this.game.sarumanBoss && !this.game.sarumanBoss.isDead && this.game.sarumanBoss.model) {
                    if (this.game.sarumanBoss.model.position.distanceTo(this.model.position) < 5.0) {
                        this.game.sarumanBoss.takeDamage(8);
                        this.game.playEffect('vfx_hit', this.game.sarumanBoss.model.position.clone().add(new THREE.Vector3(0, 2, 0)), 2.5);
                        console.log('Skill1 acertou Saruman!');
                    }
                }
            }
        }
        else if (this.skill1Phase === 'attack' && this.skill1Timer > 0.4) {
            this.skill1Phase = 'land';
            this.skill1Timer = 0;
            if (this.animations.land) {
                this.playAnimation(this.animations.land, true, 0.1, 1.2);
            }
        }
        else if (this.skill1Phase === 'land' && this.skill1Timer > 0.3) {
            this.skill1Phase = null;
            this.state = 'idle';
            this.playAnimation('idle', false, 0.2);
        }
    }

    // SKILL 2 (E) - CURA
    performSkill2() {
        if (this.state === 'attack' || this.state === 'dodge' || this.state === 'skill') return;
        
        this.currentMana -= 20;
        this.cooldowns.skill2 = this.maxCooldowns.skill2;
        
        this.currentHealth = Math.min(this.currentHealth + 20, this.maxHealth);
        
        // SOM DE CURA DO PLAYER
        if (this.game && this.game.audioManager) {
            this.game.audioManager.playPlayerHeal();
        }
        
        if(this.game) {
            this.game.playEffect('vfx_heal', this.model.position, 2.0);
        }
    }

    // SKILL 3 (R) - BOLA DE FOGO
    performSkill3(mousePos) {
        if (this.state === 'attack' || this.state === 'dodge' || this.state === 'skill') return;
        if (!this.game || !this.game.effectManager) return;
        
        this.state = 'skill';
        this.currentMana -= 15;
        this.cooldowns.skill3 = this.maxCooldowns.skill3;
        
        this.playAnimation('attack', true, 0.05, 1.5);
        
        const origin = this.model.position.clone().add(new THREE.Vector3(0, 1.2, 0));
        
        let direction;
        if (mousePos) {
            direction = new THREE.Vector3()
                .subVectors(mousePos, origin)
                .normalize();
            direction.y = 0;
            direction.normalize();
        } else {
            direction = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.model.rotation.y);
        }
        
        const spawnPos = origin.add(direction.clone().multiplyScalar(0.5));
        
        // SOM DE LANÇAMENTO DA BOLA DE FOGO
        if (this.game && this.game.audioManager) {
            this.game.audioManager.playFireballLaunch();
        }
        
        this.game.effectManager.spawnFireball({
            origin: spawnPos,
            direction: direction,
            speed: 18,
            damage: 12,
            owner: 'player',
            color: 0xff4400
        });

        setTimeout(() => {
            if (this.state === 'skill' && !this.skill1Phase) {
                this.state = 'idle';
            }
        }, 400);
    }

    updateUI() {
        const hpPct = (this.currentHealth / this.maxHealth) * 100;
        const mpPct = (this.currentMana / this.maxMana) * 100;
        if(this.ui.hp) this.ui.hp.style.width = `${hpPct}%`;
        if(this.ui.mp) this.ui.mp.style.width = `${mpPct}%`;

        const s1Pct = Math.max(0, (this.cooldowns.skill1 / this.maxCooldowns.skill1) * 100);
        const s2Pct = Math.max(0, (this.cooldowns.skill2 / this.maxCooldowns.skill2) * 100);
        const s3Pct = Math.max(0, (this.cooldowns.skill3 / this.maxCooldowns.skill3) * 100);
        
        if(this.ui.s1) this.ui.s1.style.height = `${s1Pct}%`;
        if(this.ui.s2) this.ui.s2.style.height = `${s2Pct}%`;
        if(this.ui.s3) this.ui.s3.style.height = `${s3Pct}%`;
    }

    takeDamage(amount) {
        if (this.isDead || this.isInvulnerable) return;
        if (this.state === 'block') {
            amount = Math.ceil(amount * 0.2);
            if(this.animations.blockHit) {
                const action = this.mixer.clipAction(this.animations.blockHit);
                action.reset().setLoop(THREE.LoopOnce).play();
            }
        }
        this.currentHealth -= amount;
        
        this.model.traverse(c => { if (c.isMesh) c.material.emissive.setHex(0xff0000); });
        setTimeout(() => { if(this.model) this.model.traverse(c => { if(c.isMesh) c.material.emissive.setHex(0x000000); }); }, 200);

        if (this.currentHealth <= 0) this.die();
    }

    die() {
        this.isDead = true;
        
        // SOM DE MORTE DO PLAYER
        if (this.game && this.game.audioManager) {
            this.game.audioManager.playPlayerDeath();
        }
        
        const death = this.animGeneral.animations.find(a => a.name.includes('Death_A'));
        if(death) this.playAnimation(death, true);
        
        // Mostra menu de morte ao invés de recarregar
        setTimeout(() => {
            if (this.game && this.game.menuSystem) {
                this.game.menuSystem.showDeathMenu();
            } else {
                // Fallback se não tiver menuSystem
                const deathMenu = document.getElementById('death-menu');
                if (deathMenu) deathMenu.style.display = 'flex';
            }
        }, 2000);
    }

    getBoundingBox() {
        const box = new THREE.Box3();
        box.setFromCenterAndSize(
            this.model.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 
            new THREE.Vector3(0.8, 3.0, 0.8) 
        );
        return box;
    }

    checkCollision(playerBox, mapBuilder) {
        if (!mapBuilder || !mapBuilder.walls) return false;

        for (const wall of mapBuilder.walls) {
            const wallBox = new THREE.Box3().setFromObject(wall);
            wallBox.expandByScalar(-0.2);
            
            if (playerBox.intersectsBox(wallBox)) {
                return true;
            }
        }
        return false;
    }

    update(deltaTime, mousePos, enemies, mapBuilder) {
        if (!this.model || !this.mixer) return null;
        this.mixer.update(deltaTime);
        if (this.isDead) return null;

        // Guarda posição do mouse
        this.lastMousePos = mousePos;

        // Atualiza skill1 se estiver ativa
        this.updateSkill1(deltaTime);

        // REGENERAÇÃO MANA
        if(this.currentMana < this.maxMana) this.currentMana += 2 * deltaTime;
        this.updateUI();

        // GERENCIA COOLDOWNS
        for (const key in this.cooldowns) {
            if (this.cooldowns[key] > 0) this.cooldowns[key] -= deltaTime;
        }

        // Movimento de Impulso (Ataque/Esquiva) com Colisão
        if (this.lungeVelocity.lengthSq() > 0.1) {
            const moveAmount = this.lungeVelocity.clone().multiplyScalar(deltaTime);
            
            const futureBox = this.getBoundingBox();
            futureBox.translate(moveAmount);

            if(!this.checkCollision(futureBox, mapBuilder)) {
                this.model.position.add(moveAmount);
            } else {
                this.lungeVelocity.set(0,0,0);
            }
            this.lungeVelocity.multiplyScalar(Math.max(0, 1 - this.lungeFriction * deltaTime));
        } else {
            this.lungeVelocity.set(0,0,0);
        }

        // --- CONTROLES DE COMBATE ---
        let attackInfo = null;

        // ESQUIVA (SHIFT) - CORRIGIDO
        if (this.input.keys.dodge && this.state !== 'dodge' && this.cooldowns.dodge <= 0) {
            this.input.keys.dodge = false; // Consome o input
            this.performDodge();
            return null;
        }

        // ATK BÁSICO (LMB)
        if (this.input.mouse.leftClick) {
            this.input.mouse.leftClick = false; 
            attackInfo = this.performAttack();
        }

        // SKILL 1 (Q) - CORTE DE TERRA
        if (this.input.keys.skill1 && this.cooldowns.skill1 <= 0 && this.currentMana >= 10) {
            this.input.keys.skill1 = false;
            this.performSkill1();
        }

        // SKILL 2 (E) - CURA
        if (this.input.keys.skill2 && this.cooldowns.skill2 <= 0 && this.currentMana >= 20) {
            this.input.keys.skill2 = false;
            this.performSkill2();
        }

        // SKILL 3 (R) - BOLA DE FOGO - passa mousePos
        if (this.input.keys.skill3 && this.cooldowns.skill3 <= 0 && this.currentMana >= 15) {
            this.input.keys.skill3 = false;
            this.performSkill3(mousePos); // CORRIGIDO: passa a posição do mouse
        }

        // BLOQUEAR (RMB)
        if (this.input.mouse.rightClick && this.state !== 'attack' && this.state !== 'dodge' && this.state !== 'skill') {
            if (this.state !== 'block') {
                this.state = 'block';
                this.playAnimation(this.animations.block, false, 0.1);
            }
            this.handleRotation(mousePos);
            return null;
        } else if (!this.input.mouse.rightClick && this.state === 'block') {
            this.state = 'idle';
        }

        if (this.state !== 'dodge' && this.state !== 'skill') {
            this.handleMovement(deltaTime, enemies, mapBuilder);
            this.handleRotation(mousePos);
        }

        return attackInfo;
    }

    handleRotation(mousePos) {
        if (mousePos) this.model.lookAt(mousePos.x, this.model.position.y, mousePos.z);
    }

    handleMovement(deltaTime, enemies, mapBuilder) {
        let moveX = 0;
        let moveZ = 0;

        const forward = this.input.keys.forward;
        const backward = this.input.keys.backward;
        const left = this.input.keys.left;
        const right = this.input.keys.right;

        if (forward) moveZ -= 1;
        if (backward) moveZ += 1;
        if (left) moveX -= 1;
        if (right) moveX += 1;

        if (moveX === 0 && moveZ === 0) {
            if (this.state === 'idle' || (this.state !== 'attack' && this.state !== 'block' && this.state !== 'skill')) {
                this.playAnimation('idle');
            }
            this.footstepTimer = 0; // Reset timer quando parado
            return;
        }

        let currentSpeed = this.speed;
        if (this.state === 'attack') currentSpeed *= 0.5;

        // Velocidade reduzida ao andar de costas
        if (backward && !forward) {
            currentSpeed *= this.backwardSpeedMultiplier;
        }

        const length = Math.sqrt(moveX * moveX + moveZ * moveZ);
        moveX /= length; 
        moveZ /= length;

        const stepX = moveX * currentSpeed * deltaTime;
        const stepZ = moveZ * currentSpeed * deltaTime;

        const originalPos = this.model.position.clone();
        this.model.position.x += stepX;
        
        if (this.checkCollision(this.getBoundingBox(), mapBuilder)) {
            this.model.position.x = originalPos.x;
        }

        const posAfterX = this.model.position.clone();
        this.model.position.z += stepZ;

        if (this.checkCollision(this.getBoundingBox(), mapBuilder)) {
            this.model.position.z = posAfterX.z;
        }

        if (enemies) {
            for (const enemy of enemies) {
                if(enemy.isDead) continue;
                if (this.model.position.distanceTo(enemy.model.position) < 0.8) {
                    this.model.position.copy(originalPos); 
                    break;
                }
            }
        }

        // SOM DE PASSOS DO PLAYER
        this.footstepTimer += deltaTime;
        if (this.footstepTimer >= this.footstepInterval && this.game && this.game.audioManager) {
            this.game.audioManager.playPlayerFootstep();
            this.footstepTimer = 0;
        }

        // === ESCOLHA DA ANIMAÇÃO DE MOVIMENTO ===
        if (this.state !== 'attack' && this.state !== 'skill') {
            // Andar de costas (S sem W)
            if (backward && !forward && !left && !right) {
                if (this.animations.walkBackward) {
                    this.playAnimation(this.animations.walkBackward, false, 0.15, 1.0);
                } else {
                    this.playAnimation('run');
                }
            }
            // Diagonal frente-direita (W + D)
            else if (forward && right && !backward && !left) {
                if (this.animations.runDiagonalRight) {
                    this.playAnimation(this.animations.runDiagonalRight, false, 0.15, 1.0);
                } else {
                    this.playAnimation('run');
                }
            }
            // Diagonal frente-esquerda (W + A)
            else if (forward && left && !backward && !right) {
                if (this.animations.runDiagonalLeft) {
                    this.playAnimation(this.animations.runDiagonalLeft, false, 0.15, 1.0);
                } else {
                    this.playAnimation('run');
                }
            }
            // Movimento normal
            else {
                this.playAnimation('run');
            }
        }
    }
}
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export default class Saruman {
    constructor(scene, resources, position, player) {
        this.scene = scene;
        this.resources = resources;
        this.player = player;
        this.game = null;

        // === STATS DO BOSS SARUMAN ===
        this.maxHealth = 250;
        this.currentHealth = this.maxHealth;
        this.damage = 18;
        this.speed = 4.0;
        this.attackRange = 3.5; // Range maior por ser gigante
        this.detectionRadius = 30.0;
        
        // Estados
        this.isDead = false;
        this.isAttacking = false;
        this.isInvisible = false;
        this.isTeleporting = false;
        this.isCharging = false; // Nova habilidade: investida
        this.phase = 1;
        
        // Cooldowns
        this.attackCooldown = 0;
        this.teleportCooldown = 0;
        this.invisibilityCooldown = 0;
        this.magicCooldown = 0;
        this.chargeCooldown = 0;
        this.slamCooldown = 0; // Ground slam
        
        // Timers
        this.invisibilityTimer = 0;
        this.currentAbility = null;
        
        // Para movimento invisível
        this.invisiblePath = [];
        this.pathIndex = 0;
        
        // Raycaster
        this.raycaster = new THREE.Raycaster();
        
        // Texturas e animações
        this.texture = resources.items.skel_texture;
        this.weaponTexture = resources.items.knightTexture;
        
        this.anims = [
            resources.items.animMelee,
            resources.items.animMoveBasic,
            resources.items.animMoveAdv,
            resources.items.animGeneral
        ];
        
        this.setupMesh(position);
        this.setupAnimations();
        setTimeout(() => this.equipWeapons(), 100);
    }

    setupMesh(position) {
        // Usa o modelo do Skeleton Warrior como base
        const modelResource = this.resources.items.skel_warrior;
        if (!modelResource) {
            console.error('Saruman: Modelo skel_warrior não encontrado!');
            return;
        }
        
        this.model = SkeletonUtils.clone(modelResource.scene);
        this.model.position.copy(position);
        
        // GIGANTE - 3x maior que um esqueleto normal
        const bossScale = 2.0;
        this.model.scale.set(bossScale, bossScale, bossScale);
        
        // Aplica textura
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
                child.frustumCulled = false;
                child.material = child.material.clone();
                
                if (this.texture) {
                    child.material.map = this.texture;
                }
                
                // Visual de boss: tom vermelho/escuro
                child.material.emissive = new THREE.Color(0x330000);
                child.material.emissiveIntensity = 0.4;
            }
        });
        
        // Luz do boss
        this.bossLight = new THREE.PointLight(0xff0000, 3, 15);
        this.bossLight.position.set(0, 4, 0);
        this.model.add(this.bossLight);
        
        // Luz secundária roxa
        this.magicLight = new THREE.PointLight(0x8800ff, 2, 10);
        this.magicLight.position.set(0, 2, 0);
        this.model.add(this.magicLight);
        
        this.scene.add(this.model);
        console.log('=== SARUMAN, O ESQUELETO GIGANTE INVOCADO! ===');
    }

    setupAnimations() {
        this.mixer = new THREE.AnimationMixer(this.model);
        
        let allClips = [];
        this.anims.forEach(a => { 
            if (a && a.animations) allClips.push(...a.animations); 
        });
        
        this.clips = {};
        
        // Mapeia animações
        this.clips.idle = allClips.find(c => c.name === 'Idle_A') || allClips[0];
        this.clips.run = allClips.find(c => {
            const n = c.name.toLowerCase();
            return n.includes('run') && !n.includes('jump') && !n.includes('attack');
        }) || allClips.find(c => c.name.toLowerCase().includes('walk'));
        this.clips.die = allClips.find(c => c.name.includes('Death_A'));
        this.clips.hit = allClips.find(c => c.name.includes('Hit_A'));
        
        // Ataques
        let meleeAttacks = allClips.filter(c => c.name.includes("Melee_1H_Attack"));
        meleeAttacks.sort((a, b) => a.name.localeCompare(b.name));
        this.attackClips = meleeAttacks.slice(0, 4);
        
        if (this.attackClips.length === 0) {
            const fallback = allClips.find(c => c.name.includes('Attack'));
            if (fallback) this.attackClips.push(fallback);
        }
        
        // Jump para slam
        const basicClips = this.resources.items.animMoveBasic?.animations || [];
        this.clips.jump = basicClips.find(c => c.name.toLowerCase().includes('jump')) || this.clips.idle;
        
        this.currentAction = null;
        this.playAnim('idle');
    }

    equipWeapons() {
        let rightHand, leftHand;
        this.model.traverse(c => {
            if (c.isBone) {
                const n = c.name.toLowerCase();
                if (n.includes('hand') && !n.includes('slot')) {
                    if (n.includes('right') || n.endsWith('r')) rightHand = c;
                    if (n.includes('left') || n.endsWith('l')) leftHand = c;
                }
            }
        });

        if (!rightHand) return;

        // Saruman usa espada grande e escudo
        const swordPos = { x: 0, y: 0, z: 0.05 };
        const swordRot = { x: Math.PI, y: 0, z: Math.PI / 2 };
        const shieldPos = { x: 0.1, y: 0.05, z: 0 };
        const shieldRot = { x: Math.PI / 2, y: Math.PI / 2, z: Math.PI / 2 };

        this.attachWeapon(rightHand, 'skel_blade', swordPos, swordRot, 1.5); // Espada maior
        this.attachWeapon(leftHand, 'skel_shield', shieldPos, shieldRot, 1.5); // Escudo maior
    }

    attachWeapon(bone, resourceName, pos, rot, scale = 1.0) {
        const res = this.resources.items[resourceName];
        if (!res || !bone) return null;
        
        while (bone.children.length > 0) {
            bone.remove(bone.children[0]);
        }
        
        const mesh = res.scene.clone();
        mesh.position.set(pos.x, pos.y, pos.z);
        mesh.rotation.set(rot.x, rot.y, rot.z);
        mesh.scale.set(scale, scale, scale);
        
        mesh.traverse(c => { 
            if (c.isMesh) { 
                c.castShadow = true;
                c.receiveShadow = true;
                if (this.weaponTexture) {
                    c.material = c.material.clone();
                    c.material.map = this.weaponTexture;
                    c.material.emissive = new THREE.Color(0x220000);
                    c.material.emissiveIntensity = 0.3;
                    c.material.needsUpdate = true;
                }
            } 
        });
        
        bone.add(mesh);
        return mesh;
    }

    playAnim(name, once = false) {
        let clip = this.clips[name];
        
        if (name === 'attack' && this.attackClips.length > 0) {
            const idx = Math.floor(Math.random() * this.attackClips.length);
            clip = this.attackClips[idx];
        }
        
        if (!clip) return;
        
        const action = this.mixer.clipAction(clip);
        if (this.currentAction === action && !once) return;
        
        // Velocidades - mais lento por ser gigante, mas poderoso
        if (name === 'run') action.timeScale = 0.8;
        else if (name === 'attack') action.timeScale = 1.2;
        else action.timeScale = 1.0;
        
        if (once) {
            action.reset().setLoop(THREE.LoopOnce).clampWhenFinished = true;
            action.play();
        } else {
            if (this.currentAction) this.currentAction.fadeOut(0.2);
            action.reset().fadeIn(0.2).play();
            this.currentAction = action;
        }
    }

    // === HABILIDADES ESPECIAIS ===
    
    // TELEPORTE - Aparece atrás do jogador
    teleportBehindPlayer() {
        if (this.isTeleporting || this.teleportCooldown > 0) return;
        
        this.isTeleporting = true;
        this.teleportCooldown = 10.0;
        
        this.flashEffect(0x8800ff);
        
        if (this.game) {
            this.game.playEffect('vfx_wind', this.model.position.clone(), 3.0);
        }
        
        const playerForward = new THREE.Vector3(0, 0, 1)
            .applyQuaternion(this.player.model.quaternion);
        
        const behindPlayer = this.player.model.position.clone()
            .sub(playerForward.multiplyScalar(3.5));
        behindPlayer.y = this.model.position.y;
        
        this.setOpacity(0);
        
        setTimeout(() => {
            this.model.position.copy(behindPlayer);
            this.model.lookAt(this.player.model.position.x, this.model.position.y, this.player.model.position.z);
            
            this.setOpacity(1);
            this.flashEffect(0x8800ff);
            
            if (this.game) {
                this.game.playEffect('vfx_wind', this.model.position.clone(), 3.0);
            }
            
            setTimeout(() => {
                this.isTeleporting = false;
                this.performAttack();
            }, 300);
            
        }, 400);
    }
    
    // GROUND SLAM - Ataque em área
    performGroundSlam() {
        if (this.slamCooldown > 0 || this.isAttacking) return;
        
        this.isAttacking = true;
        this.slamCooldown = 8.0;
        
        this.playAnim('jump', true);
        
        if (this.game && this.game.audioManager) {
            this.game.audioManager.playSwing();
        }
        
        // Efeito de pulo
        setTimeout(() => {
            if (this.game) {
                // Efeito de impacto no chão
                this.game.playEffect('vfx_slash', this.model.position.clone(), 4.0);
                
                if (this.game.audioManager) {
                    this.game.audioManager.playHit();
                }
                
                // Dano em área
                const slamRadius = 6.0;
                const dist = this.model.position.distanceTo(this.player.model.position);
                
                if (dist <= slamRadius && !this.player.isDead) {
                    const slamDamage = this.damage + 5;
                    this.player.takeDamage(slamDamage);
                    this.game.playEffect('vfx_hit', this.player.model.position.clone().add(new THREE.Vector3(0, 1, 0)), 2.5);
                }
            }
            
            this.isAttacking = false;
        }, 500);
    }
    
    // INVISIBILIDADE
    startInvisibleRun() {
        if (this.isInvisible || this.invisibilityCooldown > 0) return;
        
        this.isInvisible = true;
        this.invisibilityCooldown = 18.0;
        this.invisibilityTimer = 4.0;
        this.currentAbility = 'invisible_run';
        
        this.setOpacity(0.2);
        if (this.bossLight) this.bossLight.intensity = 0.5;
        if (this.magicLight) this.magicLight.intensity = 0.3;
        
        this.generateRandomPath();
        this.pathIndex = 0;
        
        this.playAnim('run');
    }
    
    updateInvisibleRun(deltaTime) {
        if (!this.isInvisible) return;
        
        this.invisibilityTimer -= deltaTime;
        
        this.magicCooldown -= deltaTime;
        if (this.magicCooldown <= 0) {
            this.shootMagicProjectile();
            this.magicCooldown = 0.6;
        }
        
        if (this.invisiblePath.length > 0 && this.pathIndex < this.invisiblePath.length) {
            const target = this.invisiblePath[this.pathIndex];
            const dir = new THREE.Vector3().subVectors(target, this.model.position).normalize();
            dir.y = 0;
            
            this.model.position.add(dir.multiplyScalar(this.speed * 1.8 * deltaTime));
            this.model.lookAt(target.x, this.model.position.y, target.z);
            
            if (this.model.position.distanceTo(target) < 1.5) {
                this.pathIndex++;
            }
        }
        
        if (this.invisibilityTimer <= 0 || this.pathIndex >= this.invisiblePath.length) {
            this.endInvisibility();
        }
    }
    
    endInvisibility() {
        this.isInvisible = false;
        this.currentAbility = null;
        this.setOpacity(1);
        if (this.bossLight) this.bossLight.intensity = 3;
        if (this.magicLight) this.magicLight.intensity = 2;
        
        this.flashEffect(0xff0000);
        if (this.game) {
            this.game.playEffect('vfx_hit', this.model.position.clone().add(new THREE.Vector3(0, 2, 0)), 3.0);
        }
    }
    
    generateRandomPath() {
        this.invisiblePath = [];
        const center = this.model.position.clone();
        
        const numPoints = 5 + Math.floor(Math.random() * 3);
        for (let i = 0; i < numPoints; i++) {
            const angle = (i / numPoints) * Math.PI * 2 + Math.random() * 0.5;
            const radius = 10 + Math.random() * 8;
            const point = new THREE.Vector3(
                center.x + Math.cos(angle) * radius,
                center.y,
                center.z + Math.sin(angle) * radius
            );
            this.invisiblePath.push(point);
        }
    }
    
    // PROJÉTIL MÁGICO - Bola de fogo roxa
    shootMagicProjectile() {
        if (!this.game || !this.game.effectManager) return;
        
        const origin = this.model.position.clone().add(new THREE.Vector3(0, 3, 0));
        const direction = new THREE.Vector3()
            .subVectors(this.player.model.position, this.model.position)
            .normalize();
        direction.y = 0;
        
        if (this.game.audioManager) {
            this.game.audioManager.playFireballLaunch();
        }
        
        this.game.effectManager.spawnFireball({
            origin: origin,
            direction: direction,
            speed: 12,
            damage: 10,
            owner: 'enemy',
            color: 0x8800ff // Roxo
        });
    }
    
    // INVESTIDA
    performCharge() {
        if (this.chargeCooldown > 0 || this.isCharging) return;
        
        this.isCharging = true;
        this.chargeCooldown = 6.0;
        
        const dirToPlayer = new THREE.Vector3()
            .subVectors(this.player.model.position, this.model.position)
            .normalize();
        dirToPlayer.y = 0;
        
        this.model.lookAt(this.player.model.position.x, this.model.position.y, this.player.model.position.z);
        this.playAnim('run');
        
        if (this.game) {
            this.game.playEffect('vfx_wind', this.model.position.clone(), 2.0);
        }
        
        // Movimento rápido em linha reta
        const chargeDistance = 12;
        const targetPos = this.model.position.clone().add(dirToPlayer.multiplyScalar(chargeDistance));
        
        let chargeProgress = 0;
        const startPos = this.model.position.clone();
        
        const chargeInterval = setInterval(() => {
            chargeProgress += 0.1;
            
            if (chargeProgress >= 1 || this.isDead) {
                clearInterval(chargeInterval);
                this.isCharging = false;
                return;
            }
            
            // Move
            this.model.position.lerpVectors(startPos, targetPos, chargeProgress);
            
            // Verifica hit durante a investida
            const dist = this.model.position.distanceTo(this.player.model.position);
            if (dist < 2.5 && !this.player.isDead) {
                this.player.takeDamage(this.damage + 8);
                if (this.game) {
                    this.game.playEffect('vfx_hit', this.player.model.position.clone().add(new THREE.Vector3(0, 1, 0)), 2.5);
                    if (this.game.audioManager) {
                        this.game.audioManager.playHit();
                    }
                }
                clearInterval(chargeInterval);
                this.isCharging = false;
            }
        }, 30);
    }
    
    // ATAQUE NORMAL
    performAttack() {
        if (this.isAttacking || this.attackCooldown > 0 || this.isTeleporting || this.isCharging) return;
        
        this.isAttacking = true;
        this.playAnim('attack', true);
        this.attackCooldown = 1.2;
        
        if (this.game && this.game.audioManager) {
            this.game.audioManager.playSwing();
        }
        
        setTimeout(() => {
            if (!this.isDead && this.player && !this.player.isDead) {
                const dist = this.model.position.distanceTo(this.player.model.position);
                
                if (dist <= this.attackRange) {
                    const finalDamage = this.damage + (this.phase - 1) * 5;
                    this.player.takeDamage(finalDamage);
                    
                    if (this.game) {
                        this.game.playEffect('vfx_hit', this.player.model.position.clone().add(new THREE.Vector3(0, 1, 0)), 2.0);
                        if (this.game.audioManager) {
                            this.game.audioManager.playHit();
                        }
                    }
                }
            }
            this.isAttacking = false;
        }, 400);
    }
    
    // === UTILIDADES ===
    setOpacity(value) {
        this.model.traverse(c => {
            if (c.isMesh && c.material) {
                c.material.transparent = true;
                c.material.opacity = value;
                c.material.needsUpdate = true;
            }
        });
    }
    
    flashEffect(color) {
        this.model.traverse(c => {
            if (c.isMesh && c.material) {
                c.material.emissive = new THREE.Color(color);
                c.material.emissiveIntensity = 1.5;
            }
        });
        
        setTimeout(() => {
            if (this.model) {
                this.model.traverse(c => {
                    if (c.isMesh && c.material) {
                        c.material.emissive = new THREE.Color(0x330000);
                        c.material.emissiveIntensity = 0.4;
                    }
                });
            }
        }, 200);
    }
    
    canSeePlayer(mapBuilder) {
        if (!this.model || this.isDead || !this.player || !this.player.model) return false;
        
        const dist = this.model.position.distanceTo(this.player.model.position);
        if (dist > this.detectionRadius) return false;
        
        if (mapBuilder && mapBuilder.walls && mapBuilder.walls.length > 0) {
            const rayOrigin = this.model.position.clone().add(new THREE.Vector3(0, 2, 0));
            const targetHead = this.player.model.position.clone().add(new THREE.Vector3(0, 1.2, 0));
            const direction = new THREE.Vector3().subVectors(targetHead, rayOrigin).normalize();
            
            this.raycaster.set(rayOrigin, direction);
            this.raycaster.far = dist;
            
            const intersects = this.raycaster.intersectObjects(mapBuilder.walls);
            if (intersects.length > 0) return false;
        }
        return true;
    }
    
    // === UPDATE PRINCIPAL ===
    update(deltaTime, mapBuilder) {
        if (this.mixer) this.mixer.update(deltaTime);
        if (this.isDead || !this.model) return;
        
        // Cooldowns
        if (this.attackCooldown > 0) this.attackCooldown -= deltaTime;
        if (this.teleportCooldown > 0) this.teleportCooldown -= deltaTime;
        if (this.invisibilityCooldown > 0) this.invisibilityCooldown -= deltaTime;
        if (this.chargeCooldown > 0) this.chargeCooldown -= deltaTime;
        if (this.slamCooldown > 0) this.slamCooldown -= deltaTime;
        
        this.updatePhase();
        
        // Habilidades especiais ativas
        if (this.isInvisible) {
            this.updateInvisibleRun(deltaTime);
            return;
        }
        
        if (this.isTeleporting || this.isCharging) return;
        
        if (!this.player || !this.player.model) return;
        
        const distToPlayer = this.model.position.distanceTo(this.player.model.position);
        const canSee = this.canSeePlayer(mapBuilder);
        
        if (!canSee) {
            this.playAnim('idle');
            return;
        }
        
        // === LÓGICA DE COMBATE POR FASES ===
        // Fase 1 (100-60% HP): Ataques normais + investida
        // Fase 2 (60-30% HP): + Teleporte + Ground Slam
        // Fase 3 (30-0% HP): + Invisibilidade com magia
        
        // Decisão de habilidade
        if (this.phase >= 3 && this.invisibilityCooldown <= 0 && Math.random() < 0.008) {
            this.startInvisibleRun();
            return;
        }
        
        if (this.phase >= 2 && this.slamCooldown <= 0 && distToPlayer < 5 && Math.random() < 0.02) {
            this.performGroundSlam();
            return;
        }
        
        if (this.phase >= 2 && this.teleportCooldown <= 0 && distToPlayer > 6 && Math.random() < 0.015) {
            this.teleportBehindPlayer();
            return;
        }
        
        if (this.chargeCooldown <= 0 && distToPlayer > 5 && distToPlayer < 15 && Math.random() < 0.02) {
            this.performCharge();
            return;
        }
        
        // Movimento normal
        if (distToPlayer > this.attackRange && !this.isAttacking) {
            this.model.lookAt(this.player.model.position.x, this.model.position.y, this.player.model.position.z);
            
            const moveDir = new THREE.Vector3(0, 0, 1).applyQuaternion(this.model.quaternion);
            const movement = moveDir.multiplyScalar(this.speed * deltaTime);
            
            const nextPos = this.model.position.clone().add(movement);
            
            // Colisão
            let canMove = true;
            if (mapBuilder && mapBuilder.walls) {
                for (const wall of mapBuilder.walls) {
                    const wallBox = new THREE.Box3().setFromObject(wall);
                    const bossBox = new THREE.Box3().setFromCenterAndSize(
                        nextPos.clone().add(new THREE.Vector3(0, 2, 0)),
                        new THREE.Vector3(2, 4, 2)
                    );
                    if (bossBox.intersectsBox(wallBox)) {
                        canMove = false;
                        break;
                    }
                }
            }
            
            if (canMove) {
                this.model.position.copy(nextPos);
            }
            
            this.playAnim('run');
        } else if (distToPlayer <= this.attackRange) {
            this.model.lookAt(this.player.model.position.x, this.model.position.y, this.player.model.position.z);
            this.performAttack();
            if (!this.isAttacking) {
                this.playAnim('idle');
            }
        } else {
            this.playAnim('idle');
        }
    }
    
    updatePhase() {
        const healthPercent = this.currentHealth / this.maxHealth;
        
        if (healthPercent <= 0.3 && this.phase < 3) {
            this.phase = 3;
            this.flashEffect(0xff0000);
            console.log('=== SARUMAN ENTROU NA FASE 3! CUIDADO! ===');
            this.speed = 5.5;
            this.attackCooldown = 0;
            
            // Efeito visual de rage
            if (this.bossLight) this.bossLight.intensity = 5;
        } else if (healthPercent <= 0.6 && this.phase < 2) {
            this.phase = 2;
            this.flashEffect(0xff4400);
            console.log('=== SARUMAN ENTROU NA FASE 2! ===');
            this.speed = 4.5;
        }
    }
    
    checkHit(attackData) {
        if (this.isDead) return false;
        
        const dist = this.model.position.distanceTo(attackData.position);
        const toEnemy = this.model.position.clone().sub(attackData.position).normalize();
        const angle = attackData.direction.dot(toEnemy);
        
        // Hitbox maior por ser gigante
        if (dist <= attackData.range + 1.5 && angle > 0.2) {
            let dmg = this.isInvisible ? 1 : 2;
            
            // Backstab
            const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.model.quaternion);
            if (attackData.direction.dot(forward) > 0.5) dmg *= 2;
            
            this.takeDamage(dmg);
            return true;
        }
        return false;
    }
    
    takeDamage(amount) {
        if (this.isDead) return;
        
        this.currentHealth -= amount;
        this.flashEffect(0xff0000);
        
        console.log(`Saruman HP: ${this.currentHealth}/${this.maxHealth}`);
        
        if (this.currentHealth <= 0) {
            this.die();
        }
    }
    
    die() {
        this.isDead = true;
        this.isInvisible = false;
        this.isCharging = false;
        this.setOpacity(1);
        
        if (this.game && this.game.audioManager) {
            this.game.audioManager.playSkeletonDeath();
        }
        
        this.playAnim('die', true);
        
        console.log('=== SARUMAN FOI DERROTADO! ===');
        
        // Efeitos épicos de morte
        if (this.game) {
            for (let i = 0; i < 8; i++) {
                setTimeout(() => {
                    if (this.model) {
                        this.game.playEffect('vfx_hit', this.model.position.clone().add(new THREE.Vector3(
                            (Math.random() - 0.5) * 4,
                            Math.random() * 4,
                            (Math.random() - 0.5) * 4
                        )), 3.0);
                    }
                }, i * 250);
            }
        }
        
        setTimeout(() => {
            if (this.scene && this.model) {
                this.scene.remove(this.model);
                this.model = null;
            }
            console.log('========================================');
            console.log('   VITÓRIA! SARUMAN FOI DESTRUÍDO!');
            console.log('========================================');
        }, 5000);
    }
}
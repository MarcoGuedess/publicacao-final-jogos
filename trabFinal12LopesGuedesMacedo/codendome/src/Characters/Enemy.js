import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export default class Enemy {
    constructor(scene, resources, type, position, player) {
        this.scene = scene;
        this.resources = resources;
        this.player = player;
        this.type = type;
        this.game = null;

        this.config = this.getStats(type);
        this.maxHealth = this.config.health;
        this.currentHealth = this.config.health;
        this.isDead = false;
        this.isHurt = false;
        this.isAttacking = false;
        this.attackCooldown = 0;
        this.healCooldown = 0;

        this.raycaster = new THREE.Raycaster();
        this.detectionRadius = 15.0;

        this.modelResource = resources.items[this.config.modelName];
        this.texture = resources.items.skel_texture;
        // Textura para armas do jogador (usamos a mesma do cavaleiro)
        this.weaponTexture = resources.items.knightTexture;

        this.anims = [
            resources.items.animMelee,
            resources.items.animMoveBasic,
            resources.items.animMoveAdv,
            resources.items.animGeneral
        ];

        this.attackClips = [];
        this.setupMesh(position);
        this.setupAnimations();
        setTimeout(() => this.equipItems(), 100);
    }

    getStats(type) {
        switch (type) {
            // DANO AUMENTADO para todos os tipos
            case 'warrior': return { modelName: 'skel_warrior', health: 12, speed: 1.5, damage: 8, range: 2.0, scale: 0.7, attackSpeed: 1.8 };
            case 'mage': return { modelName: 'skel_mage', health: 6, speed: 1.2, damage: 10, range: 12.0, scale: 0.65, attackSpeed: 3.0 };
            case 'rogue': return { modelName: 'skel_rogue', health: 7, speed: 4.5, damage: 5, range: 1.8, scale: 0.65, attackSpeed: 0.6 };
            default: return { modelName: 'skel_minion', health: 5, speed: 2.5, damage: 4, range: 1.8, scale: 0.6, attackSpeed: 1.0 };
        }
    }

    setupMesh(position) {
        if (!this.modelResource) return;
        this.model = SkeletonUtils.clone(this.modelResource.scene);
        this.model.position.copy(position);
        this.model.scale.set(this.config.scale, this.config.scale, this.config.scale);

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
                if (this.texture) child.material.map = this.texture;
                child.material = child.material.clone();
            }
        });
        this.scene.add(this.model);
    }

    setupAnimations() {
        this.mixer = new THREE.AnimationMixer(this.model);
        let allClips = [];
        this.anims.forEach(a => { if (a && a.animations) allClips.push(...a.animations); });

        this.clips = {};
        this.clips.idle = allClips.find(c => c.name === 'Idle_A') || allClips[0];
        this.clips.run = allClips.find(c => {
            const n = c.name.toLowerCase();
            return n.includes('run') && !n.includes('jump') && !n.includes('hop') && !n.includes('attack');
        });
        if (!this.clips.run) this.clips.run = allClips.find(c => c.name.toLowerCase().includes('walk'));
        this.clips.die = allClips.find(c => c.name.includes('Death_A'));
        this.clips.hit = allClips.find(c => c.name.includes('Hit_A'));

        // Animações de ataque melee - igual ao jogador
        let allMeleeAttacks = allClips.filter(c => c.name.includes("Melee_1H_Attack"));
        allMeleeAttacks.sort((a, b) => a.name.localeCompare(b.name));

        // Usa os mesmos ataques do jogador para todos
        if (this.type === 'mage') {
            // Mage pode usar cast ou ataque básico
            const castClip = allClips.find(c => c.name.toLowerCase().includes('cast'));
            this.attackClips = castClip ? [castClip] : allMeleeAttacks.slice(0, 2);
        } else {
            // Warrior, Rogue, Minion usam ataques melee variados
            this.attackClips = allMeleeAttacks.slice(0, 4);
        }

        if (this.attackClips.length === 0) {
            const fallback = allClips.find(c => c.name.includes('Attack'));
            if (fallback) this.attackClips.push(fallback);
        }
        
        this.playAnim('idle');
    }

    equipItems() {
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

        // POSIÇÕES IGUAIS ÀS DO JOGADOR (Kaelen)
        const swordPos = { x: 0, y: 0, z: 0.05 };
        const swordRot = { x: Math.PI, y: 0, z: Math.PI / 2 };
        const shieldPos = { x: 0.1, y: 0.05, z: 0 };
        const shieldRot = { x: Math.PI / 2, y: Math.PI / 2, z: Math.PI / 2 };

        if (this.type === 'warrior') {
            this.attachWeapon(rightHand, 'skel_blade', swordPos, swordRot, 1.0);
            this.attachWeapon(leftHand, 'skel_shield', shieldPos, shieldRot, 1.0);
        } else if (this.type === 'mage') {
            // Staff na mesma posição que espada
            this.attachWeapon(rightHand, 'skel_staff', swordPos, swordRot, 1.0);
        } else if (this.type === 'rogue') {
            // Adaga menor
            this.attachWeapon(rightHand, 'skel_blade', swordPos, swordRot, 0.6);
        } else {
            // Minion com machado
            this.attachWeapon(rightHand, 'skel_axe', swordPos, swordRot, 0.8);
        }
    }

    attachWeapon(bone, resourceName, pos, rot, scale = 1.0) {
        const res = this.resources.items[resourceName];
        if (!res || !bone) return null;
        
        // Remove armas anteriores
        while (bone.children.length > 0) {
            bone.remove(bone.children[0]);
        }
        
        const mesh = res.scene.clone();
        mesh.position.set(pos.x, pos.y, pos.z);
        mesh.rotation.set(rot.x, rot.y, rot.z);
        mesh.scale.set(scale, scale, scale);
        
        // Aplica textura correta (usa textura do cavaleiro para consistência)
        mesh.traverse(c => { 
            if (c.isMesh) { 
                c.castShadow = true;
                c.receiveShadow = true;
                // Usa a textura das armas do jogador
                if (this.weaponTexture) {
                    c.material = c.material.clone();
                    c.material.map = this.weaponTexture;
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

        if (name === 'run') action.timeScale = this.config.speed * 0.5;
        else if (name === 'attack') action.timeScale = 1.4; // Ataque mais rápido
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

    canSeePlayer(playerPos, mapBuilder) {
        if (!this.model || this.isDead) return false;

        const dist = this.model.position.distanceTo(playerPos);
        if (dist > this.detectionRadius) return false;

        if (mapBuilder && mapBuilder.walls.length > 0) {
            const rayOrigin = this.model.position.clone().add(new THREE.Vector3(0, 1.2, 0));
            const targetHead = playerPos.clone().add(new THREE.Vector3(0, 1.2, 0));
            const direction = new THREE.Vector3().subVectors(targetHead, rayOrigin).normalize();

            this.raycaster.set(rayOrigin, direction);
            this.raycaster.far = dist;

            const intersects = this.raycaster.intersectObjects(mapBuilder.walls);
            if (intersects.length > 0) return false;
        }
        return true;
    }

    findWoundedAlly(allEnemies) {
        let bestTarget = null;
        let lowestHealthPercent = 1.0;

        for (const other of allEnemies) {
            if (other === this || other.isDead || !other.model) continue;
            
            const dist = this.model.position.distanceTo(other.model.position);
            if (dist > 8.0) continue;

            const healthPercent = other.currentHealth / other.maxHealth;
            if (healthPercent < 0.8 && healthPercent < lowestHealthPercent) {
                lowestHealthPercent = healthPercent;
                bestTarget = other;
            }
        }

        return bestTarget;
    }

    healAlly(target) {
        if (!target || target.isDead) return;

        const healAmount = 3;
        target.currentHealth = Math.min(target.currentHealth + healAmount, target.maxHealth);

        if (this.game && this.game.audioManager) {
            this.game.audioManager.playEnemyHeal();
        }

        if (this.game) {
            this.game.playEffect('vfx_heal', target.model.position.clone(), 1.5);
        }

        target.model.traverse(c => {
            if (c.isMesh) {
                c.material.emissive.setHex(0x00ff00);
                c.material.emissiveIntensity = 1;
            }
        });

        setTimeout(() => {
            if (target.model) target.model.traverse(c => {
                if (c.isMesh) {
                    c.material.emissive.setHex(0x000000);
                    c.material.emissiveIntensity = 0;
                }
            });
        }, 300);
    }

    update(deltaTime, playerPosition, allEnemies, mapBuilder) {
        if (this.mixer) this.mixer.update(deltaTime);
        if (this.isDead || !this.model) return;

        let totalMove = new THREE.Vector3();

        const separation = this.getSeparationVector(allEnemies);
        totalMove.add(separation);

        if (this.attackCooldown > 0) this.attackCooldown -= deltaTime;
        if (this.healCooldown > 0) this.healCooldown -= deltaTime;

        const distToPlayer = this.model.position.distanceTo(playerPosition);
        const canSee = this.canSeePlayer(playerPosition, mapBuilder);

        // MAGE: Tenta curar aliados feridos
        if (this.type === 'mage' && this.healCooldown <= 0 && !this.isAttacking) {
            const woundedAlly = this.findWoundedAlly(allEnemies);
            if (woundedAlly) {
                this.model.lookAt(woundedAlly.model.position.x, this.model.position.y, woundedAlly.model.position.z);
                this.isAttacking = true;
                this.healCooldown = 5.0;
                this.playAnim('attack', true);

                setTimeout(() => {
                    if (!this.isDead) {
                        this.healAlly(woundedAlly);
                    }
                    this.isAttacking = false;
                }, 600);

                return;
            }
        }

        let chasing = false;
        if (distToPlayer > this.config.range && distToPlayer < 20 && canSee && !this.isAttacking) {
            this.model.lookAt(playerPosition.x, this.model.position.y, playerPosition.z);

            const chaseDir = new THREE.Vector3(0, 0, 1).applyQuaternion(this.model.quaternion);
            totalMove.add(chaseDir.multiplyScalar(this.config.speed * deltaTime));
            chasing = true;
        }

        if (totalMove.lengthSq() > 0) {
            const nextPos = this.model.position.clone().add(totalMove);

            if (mapBuilder && mapBuilder.walls) {
                const enemyRadius = 0.5;
                const enemyCenter = nextPos.clone().add(new THREE.Vector3(0, 1.0, 0));

                for (const wall of mapBuilder.walls) {
                    const wallBox = new THREE.Box3().setFromObject(wall);
                    const closestPoint = new THREE.Vector3();
                    wallBox.clampPoint(enemyCenter, closestPoint);

                    const flatEnemy = new THREE.Vector3(enemyCenter.x, 0, enemyCenter.z);
                    const flatClosest = new THREE.Vector3(closestPoint.x, 0, closestPoint.z);
                    const distance = flatEnemy.distanceTo(flatClosest);

                    if (distance < enemyRadius) {
                        const pushDir = new THREE.Vector3().subVectors(flatEnemy, flatClosest).normalize();
                        if (distance === 0) pushDir.set(1, 0, 0);

                        const overlap = enemyRadius - distance;
                        nextPos.add(pushDir.multiplyScalar(overlap));
                        enemyCenter.add(pushDir.multiplyScalar(overlap));
                    }
                }
            }

            this.model.position.copy(nextPos);
        }

        if (chasing) {
            this.playAnim('run');
        } else if (distToPlayer <= this.config.range && canSee) {
            this.performAttack();
        } else {
            if (!this.isAttacking) this.playAnim('idle');
        }
    }

    getSeparationVector(enemies) {
        const separationDistance = 0.8;
        let moveVec = new THREE.Vector3(0, 0, 0);
        let count = 0;
        for (const other of enemies) {
            if (other === this || other.isDead) continue;
            const dist = this.model.position.distanceTo(other.model.position);
            if (dist > 0 && dist < separationDistance) {
                const pushDir = this.model.position.clone().sub(other.model.position).normalize();
                moveVec.add(pushDir);
                count++;
            }
        }
        if (count > 0) {
            moveVec.divideScalar(count).normalize().multiplyScalar(2.0 * 0.016);
        }
        return moveVec;
    }

    performAttack() {
        if (this.isAttacking || this.attackCooldown > 0) return;

        this.isAttacking = true;

        // Olha para o jogador antes de atacar
        this.model.lookAt(this.player.model.position.x, this.model.position.y, this.player.model.position.z);

        if (this.type === 'mage') {
            // === MAGE: BOLA DE FOGO ===
            this.playAnim('attack', true);
            this.attackCooldown = this.config.attackSpeed;

            setTimeout(() => {
                if (!this.isDead && this.player && !this.player.isDead && this.game && this.game.effectManager) {
                    // Calcula direção para posição atual do player
                    const playerPos = this.player.model.position.clone();
                    playerPos.y = this.model.position.y; // Mantém na mesma altura
                    
                    const forward = new THREE.Vector3()
                        .subVectors(playerPos, this.model.position)
                        .normalize();
                    forward.y = 0;

                    const origin = this.model.position.clone()
                        .add(new THREE.Vector3(0, 1.5, 0))
                        .add(forward.clone().multiplyScalar(0.8));

                    if (this.game.audioManager) {
                        this.game.audioManager.playFireballLaunch();
                    }

                    this.game.effectManager.spawnFireball({
                        origin: origin,
                        direction: forward,
                        speed: 10, // Velocidade reduzida para dar mais chance de desviar
                        damage: this.config.damage,
                        owner: 'enemy',
                        color: 0xff2200
                    });
                }
                this.isAttacking = false;
            }, 600);

        } else {
            // === MELEE: WARRIOR / ROGUE / MINION ===
            this.playAnim('attack', true);
            this.attackCooldown = this.config.attackSpeed;

            // SOM DE SWING
            if (this.game && this.game.audioManager) {
                this.game.audioManager.playSwing();
            }

            setTimeout(() => {
                if (!this.isDead && this.player && !this.player.isDead) {
                    const dist = this.model.position.distanceTo(this.player.model.position);
                    const enemyForward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.model.quaternion);
                    const toPlayer = this.player.model.position.clone().sub(this.model.position).normalize();
                    const angle = enemyForward.dot(toPlayer);

                    // Verifica se acertou (range + ângulo)
                    if (dist <= this.config.range + 0.5 && angle > 0.3) {
                        this.player.takeDamage(this.config.damage);
                        
                        // SOM DE HIT
                        if (this.game && this.game.audioManager) {
                            this.game.audioManager.playHit();
                        }
                        
                        // Efeito de impacto
                        if (this.game) {
                            this.game.playEffect('vfx_hit', this.player.model.position.clone().add(new THREE.Vector3(0, 1, 0)), 1.5);
                        }
                    }
                }
                this.isAttacking = false;
            }, 400); // Timing do hit
        }
    }

    checkHit(attackData) {
        if (this.isDead) return false;
        const dist = this.model.position.distanceTo(attackData.position);
        const toEnemy = this.model.position.clone().sub(attackData.position).normalize();
        const angle = attackData.direction.dot(toEnemy);

        if (dist <= attackData.range + 0.5 && angle > 0.2) {
            const enemyForward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.model.quaternion);
            const alignment = attackData.direction.dot(enemyForward);

            let dmg = 1;
            if (alignment > 0.5) dmg = 3; // Backstab

            this.takeDamage(dmg);
            return true;
        }
        return false;
    }

    takeDamage(amount) {
        if (this.isDead) return;
        this.currentHealth -= amount;

        this.model.traverse(c => {
            if (c.isMesh) {
                c.material.emissive.setHex(amount > 1 ? 0xffff00 : 0xff0000);
                c.material.emissiveIntensity = 1;
            }
        });

        setTimeout(() => {
            if (this.model) this.model.traverse(c => {
                if (c.isMesh) {
                    c.material.emissive.setHex(0x000000);
                    c.material.emissiveIntensity = 0;
                }
            });
        }, 200);

        if (this.currentHealth <= 0) {
            this.die();
        } else {
            this.playAnim('hit', true);
        }
    }

    die() {
        this.isDead = true;
        
        // SOM DE MORTE DO ESQUELETO
        if (this.game && this.game.audioManager) {
            this.game.audioManager.playSkeletonDeath();
        }
        
        this.playAnim('die', true);
        setTimeout(() => {
            if (this.scene && this.model) {
                this.scene.remove(this.model);
                this.model = null;
            }
        }, 3000);
    }
}
import * as THREE from 'three';

export default class EffectManager {
    constructor(scene) {
        this.scene = scene;
        this.particles = [];
        this.projectiles = [];
        this.spriteTexture = this.createSpriteTexture();
        this.audioManager = null; // Será setado pelo Game.js
    }

    update(deltaTime, player, enemies, mapBuilder) {
        // Atualiza partículas
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.life -= deltaTime;

            if (p.life <= 0) {
                this.scene.remove(p.mesh);
                p.mesh.geometry.dispose();
                p.mesh.material.dispose();
                this.particles.splice(i, 1);
            } else {
                p.mesh.position.add(p.velocity.clone().multiplyScalar(deltaTime));
                const lifeRatio = p.life / p.maxLife;
                p.mesh.material.opacity = lifeRatio;
                const scale = p.baseScale * (0.3 + lifeRatio * 0.7);
                p.mesh.scale.set(scale, scale, scale);
                p.velocity.y -= p.gravity * deltaTime;
            }
        }

        // Atualiza projéteis
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const proj = this.projectiles[i];
            const alive = proj.update(deltaTime, player, enemies, mapBuilder);
            
            if (!alive) {
                // SOM DE EXPLOSÃO DA BOLA DE FOGO
                if (this.audioManager) {
                    this.audioManager.playFireballExplosion();
                }
                
                // Explosão ao morrer
                this.spawnBurst({
                    pos: proj.mesh.position.clone(),
                    color: proj.explosionColor,
                    count: 20,
                    speed: 8,
                    life: 0.3,
                    scale: 0.5,
                    direction: new THREE.Vector3(0, 1, 0),
                    spread: 1.5,
                    gravity: 3
                });
                
                this.scene.remove(proj.mesh);
                if (proj.light) this.scene.remove(proj.light);
                this.projectiles.splice(i, 1);
            }
        }
    }

    play(name, position, scale = 1, rotationY = 0) {
        const pos = position.clone ? position.clone() : new THREE.Vector3(position.x, position.y, position.z);
        
        switch (name) {
            case 'vfx_slash':
                // CORTE CIRCULAR - partículas em volta do jogador - COR DE TERRA
                this.spawnCircularSlash({
                    pos,
                    color: new THREE.Color(0x8B4513), // Cor marrom terra
                    count: 50,
                    radius: 3.0 * scale,
                    life: 0.5,
                    scale: 0.7 * scale
                });
                break;
                
            case 'vfx_hit':
                this.spawnBurst({
                    pos,
                    color: new THREE.Color(0xffaa00),
                    count: 15,
                    speed: 6,
                    life: 0.25,
                    scale: 0.4 * scale,
                    direction: new THREE.Vector3(0, 1, 0),
                    spread: 1.0
                });
                break;
                
            case 'vfx_heal':
                this.spawnBurst({
                    pos: pos.clone().add(new THREE.Vector3(0, 0.5, 0)),
                    color: new THREE.Color(0x00ff66),
                    count: 30,
                    speed: 4,
                    life: 0.8,
                    scale: 0.6 * scale,
                    direction: new THREE.Vector3(0, 1, 0),
                    spread: 0.5,
                    gravity: -2
                });
                break;
                
            case 'vfx_fireball':
                // Efeito de impacto (quando bola de fogo explode) - VERMELHO
                this.spawnBurst({
                    pos,
                    color: new THREE.Color(0xff2200), // Vermelho
                    count: 35,
                    speed: 10,
                    life: 0.4,
                    scale: 0.7 * scale,
                    direction: new THREE.Vector3(0, 1, 0),
                    spread: 0.8,
                    gravity: 3
                });
                break;
                
            case 'vfx_wind':
                // EFEITO DE VENTO para esquiva
                this.spawnWindBurst({
                    pos,
                    direction: new THREE.Vector3(Math.sin(rotationY), 0, Math.cos(rotationY)),
                    count: 25,
                    life: 0.4,
                    scale: 0.5 * scale
                });
                break;

            case 'vfx_enemy_heal':
                // Cura de inimigo (cor roxa/escura para diferenciar)
                this.spawnBurst({
                    pos: pos.clone().add(new THREE.Vector3(0, 0.5, 0)),
                    color: new THREE.Color(0x9932CC), // Roxo
                    count: 20,
                    speed: 3,
                    life: 0.6,
                    scale: 0.5 * scale,
                    direction: new THREE.Vector3(0, 1, 0),
                    spread: 0.4,
                    gravity: -1.5
                });
                break;
        }
    }

    // EFEITO DE VENTO - direção específica
    spawnWindBurst({ pos, direction, count, life, scale }) {
        for (let i = 0; i < count; i++) {
            const material = new THREE.SpriteMaterial({
                map: this.spriteTexture,
                color: new THREE.Color(0xaaddff), // Azul claro vento
                transparent: true,
                opacity: 0.8,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            });

            const sprite = new THREE.Sprite(material);
            
            // Posição inicial com spread lateral
            const lateralOffset = (Math.random() - 0.5) * 2;
            const upOffset = Math.random() * 1.5;
            sprite.position.set(
                pos.x + lateralOffset,
                pos.y + upOffset,
                pos.z + lateralOffset
            );
            sprite.scale.set(scale, scale, scale);

            // Velocidade na direção oposta ao movimento (rastro)
            const velocity = direction.clone().multiplyScalar(12 + Math.random() * 5);
            velocity.y += (Math.random() - 0.5) * 3;

            this.scene.add(sprite);

            this.particles.push({
                mesh: sprite,
                velocity: velocity,
                life: life * (0.6 + Math.random() * 0.8),
                maxLife: life,
                baseScale: scale * (0.8 + Math.random() * 0.5),
                gravity: 0
            });
        }
    }

    // CORTE CIRCULAR - partículas giram em volta
    spawnCircularSlash({ pos, color, count, radius, life, scale }) {
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2;
            const material = new THREE.SpriteMaterial({
                map: this.spriteTexture,
                color: color,
                transparent: true,
                opacity: 1,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            });

            const sprite = new THREE.Sprite(material);
            
            // Posição inicial no círculo
            const startX = pos.x + Math.cos(angle) * radius * 0.3;
            const startZ = pos.z + Math.sin(angle) * radius * 0.3;
            sprite.position.set(startX, pos.y + 0.5, startZ);
            sprite.scale.set(scale, scale, scale);

            // Velocidade para fora (expansão do círculo)
            const velocity = new THREE.Vector3(
                Math.cos(angle) * 10,
                (Math.random() - 0.5) * 2 + 2, // Um pouco para cima
                Math.sin(angle) * 10
            );

            this.scene.add(sprite);

            this.particles.push({
                mesh: sprite,
                velocity: velocity,
                life: life * (0.8 + Math.random() * 0.4),
                maxLife: life,
                baseScale: scale * (1 + Math.random() * 0.5),
                gravity: 3 // Cai um pouco (terra)
            });
        }

        // Adiciona anel de luz temporário
        const ringLight = new THREE.PointLight(color, 3, 6);
        ringLight.position.copy(pos).add(new THREE.Vector3(0, 1, 0));
        this.scene.add(ringLight);
        
        // Remove luz após o efeito
        setTimeout(() => {
            this.scene.remove(ringLight);
        }, life * 1000);
    }

    // BOLA DE FOGO - projétil que viaja até atingir algo
    spawnFireball({ origin, direction, speed = 15, damage = 10, owner, color = 0xff2200, canHeal = false, healAmount = 0, enemies = null }) {
        const fireball = new Fireball(
            this.scene,
            this.spriteTexture,
            origin,
            direction,
            speed,
            damage,
            owner,
            color,
            canHeal,
            healAmount,
            enemies,
            this, // Passa referência para criar efeitos de cura
            this.game // Passa referência do game para acessar o boss
        );
        
        this.projectiles.push(fireball);
        return fireball;
    }

    spawnBurst({ pos, color, count, speed, life, scale, direction, spread, gravity = 5 }) {
        for (let i = 0; i < count; i++) {
            const material = new THREE.SpriteMaterial({
                map: this.spriteTexture,
                color: color,
                transparent: true,
                opacity: 1,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            });

            const sprite = new THREE.Sprite(material);
            sprite.position.copy(pos);
            sprite.scale.set(scale, scale, scale);

            const velocity = direction.clone();
            velocity.x += (Math.random() - 0.5) * spread;
            velocity.y += (Math.random() - 0.5) * spread;
            velocity.z += (Math.random() - 0.5) * spread;
            velocity.normalize().multiplyScalar(speed * (0.5 + Math.random() * 0.5));

            this.scene.add(sprite);

            this.particles.push({
                mesh: sprite,
                velocity: velocity,
                life: life * (0.7 + Math.random() * 0.6),
                maxLife: life,
                baseScale: scale,
                gravity: gravity
            });
        }
    }

    forwardFromRotation(rotY) {
        return new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY)).normalize();
    }

    createSpriteTexture() {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');
        
        const gradient = ctx.createRadialGradient(
            size / 2, size / 2, 0,
            size / 2, size / 2, size / 2
        );
        gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
        gradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.8)');
        gradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.3)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, size, size);
        
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        return texture;
    }
}

// Classe separada para projétil de bola de fogo
class Fireball {
    constructor(scene, texture, origin, direction, speed, damage, owner, color, canHeal = false, healAmount = 0, allEnemies = null, effectManager = null, game = null) {
        this.scene = scene;
        this.speed = speed;
        this.damage = damage;
        this.owner = owner; // 'player' ou 'enemy'
        this.direction = direction.clone().normalize();
        this.radius = 0.8; // AUMENTADO: Raio de colisão maior
        this.maxLife = 5.0;
        this.life = this.maxLife;
        this.explosionColor = new THREE.Color(color);
        
        this.canHeal = canHeal;
        this.healAmount = healAmount;
        this.allEnemies = allEnemies;
        this.effectManager = effectManager;
        this.game = game; // Referência ao game para acessar o boss
        this.healedEnemies = new Set();

        // Visual da bola de fogo
        const material = new THREE.SpriteMaterial({
            map: texture,
            color: color,
            transparent: true,
            opacity: 1,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        this.mesh = new THREE.Sprite(material);
        this.mesh.position.copy(origin);
        this.mesh.scale.set(1.5, 1.5, 1.5); // Maior para ser mais visível
        scene.add(this.mesh);

        // Luz da bola de fogo
        this.light = new THREE.PointLight(color, 3, 6);
        this.light.position.copy(origin);
        scene.add(this.light);

        this.trailTimer = 0;
    }

    update(deltaTime, player, enemies, mapBuilder) {
        this.life -= deltaTime;
        if (this.life <= 0) return false;

        // Move projétil
        const movement = this.direction.clone().multiplyScalar(this.speed * deltaTime);
        this.mesh.position.add(movement);
        this.light.position.copy(this.mesh.position);

        // Pulsar tamanho
        const pulse = 1 + Math.sin(Date.now() * 0.02) * 0.2;
        this.mesh.scale.set(1.5 * pulse, 1.5 * pulse, 1.5 * pulse);

        // === CURA DE INIMIGOS (se for bola de fogo do mago) ===
        if (this.canHeal && this.allEnemies && this.effectManager) {
            for (const enemy of this.allEnemies) {
                if (enemy.isDead || !enemy.model) continue;
                if (this.healedEnemies.has(enemy)) continue;
                
                const dist = this.mesh.position.distanceTo(enemy.model.position);
                if (dist < 2.0) {
                    enemy.currentHealth = Math.min(enemy.currentHealth + this.healAmount, enemy.config.health);
                    this.healedEnemies.add(enemy);
                    
                    this.effectManager.play('vfx_enemy_heal', enemy.model.position.clone().add(new THREE.Vector3(0, 1, 0)), 1.5);
                    
                    enemy.model.traverse(c => {
                        if (c.isMesh) c.material.emissive.setHex(0x00ff00);
                    });
                    setTimeout(() => {
                        if (enemy.model) enemy.model.traverse(c => {
                            if (c.isMesh) c.material.emissive.setHex(0x000000);
                        });
                    }, 300);
                }
            }
        }

        // Verifica colisão com paredes
        if (mapBuilder && mapBuilder.walls) {
            const fireballBox = new THREE.Box3().setFromCenterAndSize(
                this.mesh.position,
                new THREE.Vector3(this.radius * 2, this.radius * 2, this.radius * 2)
            );

            for (const wall of mapBuilder.walls) {
                const wallBox = new THREE.Box3().setFromObject(wall);
                if (fireballBox.intersectsBox(wallBox)) {
                    return false;
                }
            }
        }

        // Verifica colisão com alvos
        if (this.owner === 'player' && enemies) {
            // Bola de fogo do player atinge inimigos
            for (const enemy of enemies) {
                if (enemy.isDead || !enemy.model) continue;
                const dist = this.mesh.position.distanceTo(enemy.model.position);
                if (dist < this.radius + 0.8) {
                    enemy.takeDamage(this.damage);
                    return false;
                }
            }
            
            // Bola de fogo do player também atinge o BOSS SARUMAN
            if (this.game && this.game.sarumanBoss && !this.game.sarumanBoss.isDead && this.game.sarumanBoss.model) {
                const dist = this.mesh.position.distanceTo(this.game.sarumanBoss.model.position);
                if (dist < this.radius + 2.5) { // Hitbox maior para o boss gigante
                    this.game.sarumanBoss.takeDamage(this.damage);
                    // NOVO: Aplica lentidão e confusão no boss!
                    this.game.sarumanBoss.applyFireballDebuff();
                    console.log('Fireball acertou Saruman! Boss está LENTO e CONFUSO!');
                    return false;
                }
            }
        } else if (this.owner === 'enemy' && player) {
            // CORRIGIDO: Bola de fogo do inimigo atinge player
            if (!player.isDead && player.model) {
                // Usa bounding box do player para colisão mais precisa
                const playerPos = player.model.position.clone();
                playerPos.y += 1.0; // Centro do corpo
                
                const dist = this.mesh.position.distanceTo(playerPos);
                
                // Raio de colisão maior e verifica na altura correta
                if (dist < this.radius + 1.0) {
                    // Verifica se não está bloqueando
                    if (player.state !== 'block') {
                        player.takeDamage(this.damage);
                    } else {
                        // Bloqueou - dano reduzido
                        player.takeDamage(Math.ceil(this.damage * 0.2));
                    }
                    return false;
                }
            }
        }

        return true; // Ainda vivo
    }
}
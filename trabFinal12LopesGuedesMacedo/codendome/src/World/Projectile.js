import * as THREE from 'three';

export default class Projectile {
    constructor(scene, position, direction, type, owner) {
        this.scene = scene;
        this.type = type; // 'fireball' ou 'slash'
        this.owner = owner; // Quem atirou (para não se acertar)
        this.speed = 10.0;
        this.damage = 5;
        this.lifeTime = 3.0;
        this.toRemove = false;

        // Configura direção
        this.velocity = direction.clone().normalize().multiplyScalar(this.speed);

        // Cria visual
        this.mesh = this.createVisual(type);
        this.mesh.position.copy(position);
        this.scene.add(this.mesh);
    }

    createVisual(type) {
        // Cria uma Sprite (imagem que sempre olha pra camera)
        let material;
        let scale = 1.0;

        if (type === 'fireball') {
            // Usa a textura de fogo do MAGICALxSPIRAL
            const tex = this.owner.resources ? this.owner.resources.items.fire_texture : null;
            material = new THREE.SpriteMaterial({ 
                map: tex, 
                color: 0xffaa00, 
                blending: THREE.AdditiveBlending 
            });
            scale = 1.5;
        } else {
            material = new THREE.SpriteMaterial({ color: 0xffffff });
        }

        const sprite = new THREE.Sprite(material);
        sprite.scale.set(scale, scale, scale);
        
        // Adiciona uma luz para ficar bonito
        const light = new THREE.PointLight(0xffaa00, 5, 5);
        sprite.add(light);

        return sprite;
    }

    update(deltaTime, player, enemies, mapBuilder) {
        this.lifeTime -= deltaTime;
        if (this.lifeTime <= 0) {
            this.destroy();
            return;
        }

        // Movimento
        const moveStep = this.velocity.clone().multiplyScalar(deltaTime);
        const nextPos = this.mesh.position.clone().add(moveStep);

        // 1. Colisão com Paredes
        if (mapBuilder) {
            for (const wall of mapBuilder.walls) {
                const box = new THREE.Box3().setFromObject(wall);
                if (box.containsPoint(nextPos)) {
                    this.destroy(); // Explode na parede
                    return;
                }
            }
        }

        // 2. Colisão com Player (Se for inimigo atirando)
        if (this.owner.type !== 'player') {
            if (nextPos.distanceTo(player.model.position) < 1.0) {
                player.takeDamage(this.damage);
                this.destroy();
                return;
            }
        }

        // Atualiza posição
        this.mesh.position.add(moveStep);
        // Gira a textura levemente para dar efeito
        if(this.mesh.material.rotation !== undefined) this.mesh.material.rotation += 5 * deltaTime;
    }

    destroy() {
        this.toRemove = true;
        this.scene.remove(this.mesh);
        if(this.mesh.material) this.mesh.material.dispose();
    }
}
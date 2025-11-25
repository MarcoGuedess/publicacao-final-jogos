import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export default class Resources {
    constructor() {
        this.items = {};
        this.toLoad = [
            // --- PLAYER & INIMIGOS ---
            { name: 'knight', type: 'glb', path: '/models/Knight.glb' },
            { name: 'knightTexture', type: 'texture', path: '/models/Textures/knight_texture.png' },
            { name: 'skel_minion', type: 'glb', path: '/models/Enemies/Skeleton_Minion.glb' },
            { name: 'skel_warrior', type: 'glb', path: '/models/Enemies/Skeleton_Warrior.glb' },
            { name: 'skel_mage', type: 'glb', path: '/models/Enemies/Skeleton_Mage.glb' },
            { name: 'skel_rogue', type: 'glb', path: '/models/Enemies/Skeleton_Rogue.glb' },
            { name: 'skeleton_texture', type: 'texture', path: '/models/Enemies/skeleton_texture.png' },
            
            // === BOSS HORNET ===
            { name: 'hornet', type: 'glb', path: '/models/Enemies/Boss/hornet_silksong/hornet_silksong.glb' },
            { name: 'hornet_body_tex', type: 'texture', path: '/models/Enemies/Boss/hornet_silksong/text_hornet_body.png' },
            { name: 'hornet_cape_tex', type: 'texture', path: '/models/Enemies/Boss/hornet_silksong/text_hornet_cape.png' },
            
            // Armas...
            { name: 'skel_staff', type: 'gltf', path: '/models/Enemies/Weapons/Skeleton_Staff.gltf' },
            { name: 'sword', type: 'gltf', path: '/models/sword_1handed.gltf' },
            { name: 'shield', type: 'gltf', path: '/models/shield_round.gltf' },
            { name: 'skel_blade', type: 'gltf', path: '/models/Enemies/Weapons/Skeleton_Blade.gltf' },
            { name: 'skel_axe', type: 'gltf', path: '/models/Enemies/Weapons/Skeleton_Axe.gltf' },
            { name: 'skel_shield', type: 'gltf', path: '/models/Enemies/Weapons/Skeleton_Shield_Small_A.gltf' },

            // Animações...
            { name: 'animMelee', type: 'glb', path: '/models/Animation/Rig_Medium_CombatMelee.glb' },
            { name: 'animMoveBasic', type: 'glb', path: '/models/Animation/Rig_Medium_MovementBasic.glb' },
            { name: 'animMoveAdv', type: 'glb', path: '/models/Animation/Rig_Medium_MovementAdvanced.glb' },
            { name: 'animGeneral', type: 'glb', path: '/models/Animation/Rig_Medium_General.glb' },

            // Cenário...
            { name: 'dungeon_texture', type: 'texture', path: '/models/Dungeons/dungeon_texture.png' },
            { name: 'wall', type: 'gltf', path: '/models/Dungeons/wall.gltf' },
            { name: 'floor', type: 'gltf', path: '/models/Dungeons/floor_dirt_large.gltf' },
            { name: 'floor_stone', type: 'gltf', path: '/models/Dungeons/floor_tile_large.gltf' },
            { name: 'stairs', type: 'gltf', path: '/models/Dungeons/stairs_wide.gltf' },
            { name: 'pillar', type: 'gltf', path: '/models/Dungeons/pillar.gltf' },
            { name: 'wall_doorway', type: 'gltf', path: '/models/Dungeons/wall_doorway.gltf' },
            { name: 'torch', type: 'gltf', path: '/models/Dungeons/torch_mounted.gltf' }
        ];
        this.loaders = {
            gltfLoader: new GLTFLoader(),
            textureLoader: new THREE.TextureLoader()
        };
        this.loadedCount = 0;
        this.totalCount = this.toLoad.length;
        this.onReady = null;
        this.onProgress = null;
    }

    load() {
        for (const asset of this.toLoad) {
            const loader = asset.type === 'texture'
                ? this.loaders.textureLoader
                : this.loaders.gltfLoader;

            loader.load(
                asset.path,
                (file) => { this.items[asset.name] = file; this.checkDone(); },
                null,
                () => { console.warn(`Erro asset: ${asset.name}`); this.checkDone(); }
            );
        }
    }

    checkDone() {
        this.loadedCount++;
        if (this.onProgress) {
            this.onProgress(this.loadedCount / this.totalCount);
        }
        if (this.loadedCount === this.totalCount) {
            console.log("Resources: Tudo carregado.");
            if (this.onReady) this.onReady();
        }
    }
}
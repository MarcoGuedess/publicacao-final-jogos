export default class InputManager {
    constructor() {
        this.keys = {
            forward: false,
            backward: false,
            left: false,
            right: false,
            jump: false,
            dodge: false
        };

        // Flags para ação única (pressionou e soltou)
        this.justPressed = {
            skill1: false,
            skill2: false,
            skill3: false
        };

        this.mouse = {
            leftClick: false,
            rightClick: false,
            position: { x: 0, y: 0 }
        };

        window.addEventListener('keydown', (e) => this.keyDown(e));
        window.addEventListener('keyup', (e) => this.keyUp(e));
        window.addEventListener('mousedown', (e) => this.mouseDown(e));
        window.addEventListener('mouseup', (e) => this.mouseUp(e));
        window.addEventListener('mousemove', (e) => this.mouseMove(e));
        window.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    keyDown(event) {
        // Previne repetição de tecla quando segurada
        if (event.repeat) return;
        
        switch (event.code) {
            case 'KeyW': case 'ArrowUp': this.keys.forward = true; break;
            case 'KeyS': case 'ArrowDown': this.keys.backward = true; break;
            case 'KeyA': case 'ArrowLeft': this.keys.left = true; break;
            case 'KeyD': case 'ArrowRight': this.keys.right = true; break;
            case 'Space': this.keys.jump = true; break;
            case 'ShiftLeft': case 'ShiftRight': this.keys.dodge = true; break;
            // Skills usam justPressed para ação única
            case 'KeyQ': this.keys.skill1 = true; break;
            case 'KeyE': this.keys.skill2 = true; break;
            case 'KeyR': this.keys.skill3 = true; break;
        }
    }

    keyUp(event) {
        switch (event.code) {
            case 'KeyW': case 'ArrowUp': this.keys.forward = false; break;
            case 'KeyS': case 'ArrowDown': this.keys.backward = false; break;
            case 'KeyA': case 'ArrowLeft': this.keys.left = false; break;
            case 'KeyD': case 'ArrowRight': this.keys.right = false; break;
            case 'Space': this.keys.jump = false; break;
            case 'ShiftLeft': case 'ShiftRight': this.keys.dodge = false; break;
            // CORRIGIDO: era true, agora é false
            case 'KeyQ': this.keys.skill1 = false; break;
            case 'KeyE': this.keys.skill2 = false; break;
            case 'KeyR': this.keys.skill3 = false; break;
        }
    }

    mouseDown(event) {
        if (event.button === 0) this.mouse.leftClick = true;
        if (event.button === 2) this.mouse.rightClick = true;
    }

    mouseUp(event) {
        if (event.button === 0) this.mouse.leftClick = false;
        if (event.button === 2) this.mouse.rightClick = false;
    }

    mouseMove(event) {
        this.mouse.position.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.position.y = -(event.clientY / window.innerHeight) * 2 + 1;
    }
}
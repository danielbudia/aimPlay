'use strict';

// ════════════════════════════════════════════════════════
//  ELITE SHOOTER TRAINING v3.0  —  game.js
// ════════════════════════════════════════════════════════

// ── GLOBALS ─────────────────────────────────────────────
let scene, camera, renderer, raycaster;
let score = 0, shots = 0, hits = 0;
let timeLeft = 30;
let gameActive = false;
let playerName  = "";
let spawnTimer  = 0;
let gameTimerInterval = null;
let streak = 0, maxStreak = 0;
let bestReaction = Infinity;

// Camera
let pitch = 0, yaw = 0;
let BASE_SENSITIVITY = 0.002;
let currentSensitivity = 0.002;
const _vec2 = new THREE.Vector2(0, 0);

// Zoom
let isZoomed   = false;
let DEFAULT_FOV = 75;
const ZOOM_FOV  = 18;
//nuevo mapa
let sniperSpots = [];

// ── SETTINGS ────────────────────────────────────────────
const settings = {
    sensitivity: 5,
    sfxVolume:   0.7,
    musicVolume: 0.5,
    fov:         75,
    crosshairStyle: 'default',
    crosshairColor: '#00f2ff',
    quality:     'alto',
    particles:   true
};

// ── DIFFICULTY ──────────────────────────────────────────
let selectedDifficulty = 'facil';
const DIFF_CFG = {
    facil:    { sizeMin:0.65, sizeMax:0.90, speedMult:0.6, spawnInterval:0.75, targetLife:5000, ai:false,  name:'FÁCIL'   },
    medio:    { sizeMin:0.45, sizeMax:0.72, speedMult:1.0, spawnInterval:0.60, targetLife:4000, ai:true,   name:'MEDIO'   },
    dificil:  { sizeMin:0.28, sizeMax:0.52, speedMult:1.5, spawnInterval:0.45, targetLife:3000, ai:true,   name:'DIFÍCIL' },
    experto:  { sizeMin:0.20, sizeMax:0.38, speedMult:2.2, spawnInterval:0.30, targetLife:2200, ai:true,   name:'EXPERTO' }
};

// ── WEAPON CONFIG ────────────────────────────────────────
const WEAPON_CFG = {
    pistola:      { name:'PISTOLA',    fireRate:320,  autofire:false, className:'cross-pistol',   ammo:15,   maxAmmo:15,  reloadTime:1500, pellets:1, spread:0,    damage:1 },
    rifle:        { name:'RIFLE',      fireRate:100,  autofire:true,  className:'cross-rifle',    ammo:30,   maxAmmo:30,  reloadTime:2000, pellets:1, spread:0.003,damage:1 },
    sniper:       { name:'SNIPER',     fireRate:1500, autofire:false, className:'cross-sniper',   ammo:5,    maxAmmo:5,   reloadTime:2800, pellets:1, spread:0,    damage:3 },
    escopeta:     { name:'ESCOPETA',   fireRate:900,  autofire:false, className:'cross-shotgun',  ammo:8,    maxAmmo:8,   reloadTime:2200, pellets:8, spread:0.08, damage:1 },
};

let selectedWeapon   = 'pistola';
let lastFireTime     = 0;
let currentAmmo      = 15;
let isReloading      = false;
let isFiring         = false;
let autoFireInterval = null;
let heatLevel        = 0;

// ── OBJECT POOLS ────────────────────────────────────────
const TARGET_POOL_SIZE = 24;
const BULLET_POOL_SIZE = 20;
const targetPool  = [];
const bulletPool  = [];

let activeTargets = [];
let activeBullets = [];

let selectedMap   = 'tecnologica';

// ── MAP CONFIG ───────────────────────────────────────────
const MAP_CFG = {
    tecnologica: { bg:0x020205, wall:0x070712, grid:0x00f2ff, light:0x00f2ff, intensity:3.0, fog:false,music: 'music/geovanebruny-27-dubstep-silence-16312.mp3' },
    futurista:   { bg:0x05000a, wall:0x1a0033, grid:0xff00ff, light:0x00ffff, intensity:2.5, fog:false,music: 'music/hitslab-cyberpunk-futuristic-cyberpunk-industrial-music-474697.mp3' },
    espacio:     { bg:0x000000, wall:0x000000, grid:0x555555, light:0xffffff, intensity:1.2, fog:false,music: 'music/logicallism-renovation-407795.mp3' },
    campo:       { bg:0x87ceeb, wall:0x2d5a27, grid:0x00ff00, light:0xffffff, intensity:1.5, fog:true,  music: 'music/rikardfrizz-nature-secret-essence-328405.mp3' },
    retro:       { bg:0x1a0033, wall:0x000000, grid:0xff00ff, light:0x00ffff, intensity:3.5, fog:true, music: 'music/yakastreams-retro-gaming-271301.mp3'  },
    backrooms:   { bg:0x4a3c00, wall:0x6b5800, grid:0xffcc00, light:0xffee88, intensity:1.0, fog:true,  music: 'music/fanchisanchez-planckx27s-constant-la-constante-de-planck-127554.mp3' },
ciudad: { 
        bg: 0x000000, 
        wall: 0x050508, 
        grid: 0xff0000, 
        light: 0xff0000, 
        intensity: 1.5, 
        fog: true, 
        music: 'music/blackscorpionmusic-black-scorpion-music-matrix-132549.mp3' 
    },
};
const MENU_MUSIC_PATH = 'music/dejcomin-deep-ambient-electronic-theme-music-loading-screen-menu-dejcoart-429846.mp3';
// Backrooms exploration
let playerPos  = { x:0, z:0 };
let moveKeys   = { w:false, a:false, s:false, d:false };
let backroomsGrid = [];
const BR_CELL = 6;
const BR_SIZE = 12; // 12x12 maze

// ── AUDIO ────────────────────────────────────────────────
let audioCtx   = null;
let musicNodes = null;

function getAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
}

function playSound(type) {
    try {
        const ctx = getAudio();
        const vol = settings.sfxVolume;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);

        const types = {
            // --- SONIDOS DE DISPARO POR ARMA ---
            shoot: () => {
                const weapon = selectedWeapon;
                if (weapon === 'pistola') {
                    // Sonido seco y medio
                    osc.type = 'square';
                    osc.frequency.setValueAtTime(450, ctx.currentTime);
                    osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.05);
                    gain.gain.setValueAtTime(0.15 * vol, ctx.currentTime);
                    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.05);
                    osc.start(); osc.stop(ctx.currentTime + 0.05);
                } 
                else if (weapon === 'rifle') {
                    // Sonido rápido, metálico y ráfaga
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(320, ctx.currentTime);
                    osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.04);
                    gain.gain.setValueAtTime(0.12 * vol, ctx.currentTime);
                    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.04);
                    osc.start(); osc.stop(ctx.currentTime + 0.04);
                } 
                else if (weapon === 'sniper') {
                    // Estruendo profundo y potente con eco
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(180, ctx.currentTime);
                    osc.frequency.exponentialRampToValueAtTime(20, ctx.currentTime + 0.25);
                    gain.gain.setValueAtTime(0.4 * vol, ctx.currentTime);
                    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
                    osc.start(); osc.stop(ctx.currentTime + 0.3);
                } 
                else if (weapon === 'escopeta') {
                    // Sonido explosivo y distorsionado
                    osc.type = 'square';
                    osc.frequency.setValueAtTime(150, ctx.currentTime);
                    osc.frequency.linearRampToValueAtTime(20, ctx.currentTime + 0.12);
                    gain.gain.setValueAtTime(0.35 * vol, ctx.currentTime);
                    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
                    osc.start(); osc.stop(ctx.currentTime + 0.15);
                }
            },

            // --- OTROS SONIDOS ---
            hit:    () => { osc.type='square'; osc.frequency.setValueAtTime(880,ctx.currentTime); osc.frequency.exponentialRampToValueAtTime(200,ctx.currentTime+0.1); gain.gain.setValueAtTime(0.15*vol,ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.1); osc.start(); osc.stop(ctx.currentTime+0.1); },
            miss:   () => { osc.type='sawtooth'; osc.frequency.setValueAtTime(160,ctx.currentTime); gain.gain.setValueAtTime(0.06*vol,ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.07); osc.start(); osc.stop(ctx.currentTime+0.07); },
            reload: () => { osc.type='triangle'; osc.frequency.setValueAtTime(440,ctx.currentTime); osc.frequency.setValueAtTime(660,ctx.currentTime+0.2); gain.gain.setValueAtTime(0.1*vol,ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.3); osc.start(); osc.stop(ctx.currentTime+0.3); },
            empty:  () => { osc.type='square'; osc.frequency.setValueAtTime(200,ctx.currentTime); gain.gain.setValueAtTime(0.05*vol,ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.05); osc.start(); osc.stop(ctx.currentTime+0.05); },
            streak: () => { osc.type='sine'; osc.frequency.setValueAtTime(660,ctx.currentTime); osc.frequency.setValueAtTime(1100,ctx.currentTime+0.1); gain.gain.setValueAtTime(0.1*vol,ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.2); osc.start(); osc.stop(ctx.currentTime+0.2); },
            end:    () => { osc.type='sine'; osc.frequency.setValueAtTime(440,ctx.currentTime); osc.frequency.setValueAtTime(220,ctx.currentTime+0.4); gain.gain.setValueAtTime(0.2*vol,ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.6); osc.start(); osc.stop(ctx.currentTime+0.6); }
        };

        if (types[type]) types[type]();
    } catch(e) { console.error("Audio Error:", e); }
}

// --- SISTEMA DE AUDIO CORREGIDO ---
let currentMusic = null; 
let menuMusic = null;    

function startMenuMusic() {
    if (settings.musicVolume === 0) return;
    if (menuMusic && !menuMusic.paused) return; 

    if (!menuMusic) {
        menuMusic = new Audio(MENU_MUSIC_PATH);
        menuMusic.loop = true;
    }
    menuMusic.volume = settings.musicVolume;
    menuMusic.play().catch(e => console.log("Esperando interacción para sonar música de menú..."));
}

function stopMenuMusic() {
    if (menuMusic) {
        menuMusic.pause();
        menuMusic.currentTime = 0;
    }
}

function startAmbientMusic() {
    if (settings.musicVolume === 0) return;
    stopAmbientMusic(); 

    const track = MAP_CFG[selectedMap].music;
    if (track) {
        currentMusic = new Audio(track);
        currentMusic.loop = true;
        currentMusic.volume = settings.musicVolume;
        currentMusic.play().catch(e => console.warn("Error al cargar música del mapa:", e));
    }
}

function stopAmbientMusic() {
    if (currentMusic) {
        currentMusic.pause();
        currentMusic.currentTime = 0;
        currentMusic = null;
    }
}

function updateMusicVolume(v) {
    if (currentMusic) currentMusic.volume = v;
    if (menuMusic) menuMusic.volume = v;
}


// ── AMMO / RELOAD ─────────────────────────────────────────
function updateAmmoUI() {
    const el = document.getElementById('ammo-display');
    const cfg = WEAPON_CFG[selectedWeapon];
    if (cfg.maxAmmo === Infinity) { el.textContent = '∞'; el.classList.remove('empty'); return; }
    el.textContent = currentAmmo;
    el.classList.toggle('empty', currentAmmo === 0);
}

function startReload() {
    if (isReloading) return;
    const cfg = WEAPON_CFG[selectedWeapon];
    if (currentAmmo === cfg.maxAmmo) return;
    isReloading = true;
    playSound('reload');
    document.getElementById('reload-indicator').classList.remove('hidden');
    setTimeout(() => {
        currentAmmo = cfg.maxAmmo;
        isReloading = false;
        document.getElementById('reload-indicator').classList.add('hidden');
        updateAmmoUI();
    }, cfg.reloadTime);
}

// ── WEAPON SELECTION ─────────────────────────────────────
function seleccionarArma(id) {
    if (!WEAPON_CFG[id]) return;
    toggleZoom(false);
    stopAutoFire();
    selectedWeapon = id;
    currentAmmo    = WEAPON_CFG[id].maxAmmo;
    isReloading    = false;
    heatLevel      = 0;
    document.getElementById('reload-indicator').classList.add('hidden');
    document.querySelectorAll('.weapon-btn').forEach(b => b.classList.toggle('active', b.dataset.weapon === id));
    actualizarMira();
    updateAmmoUI();
    updateWeaponHUD();
}

function actualizarMira() {
    const ch = document.getElementById('crosshair');
    const scopeUI = document.getElementById('sniper-scope');
    const hintUI = document.getElementById('sniper-hint'); // El nuevo mensaje

    if (!ch) return;

    // --- 1. RESET GENERAL ---
    ch.innerHTML = ''; 
    ch.className = ''; 
    ch.style.display = 'block';
    if (scopeUI) scopeUI.style.display = 'none';
    if (hintUI) hintUI.style.display = 'none'; // Escondemos el mensaje por defecto

    // --- 2. CASO SNIPER CON ZOOM ---
    if (selectedWeapon === 'sniper' && isZoomed) {
        ch.style.display = 'none';
        if (scopeUI) scopeUI.style.display = 'flex';
        // El mensaje hintUI sigue oculto aquí
        return;
    }

    // --- 3. CASO SNIPER SIN ZOOM (La X + Mensaje) ---
    if (selectedWeapon === 'sniper' && !isZoomed) {
        ch.classList.add('cross-x');
        ch.style.setProperty('--crosshair-color', settings.crosshairColor);
        
        // MOSTRAR MENSAJE
        if (hintUI) hintUI.style.display = 'block'; 
        return;
    }

    // --- 4. OTROS CASOS (Pistola, Rifle, etc.) ---
    const dot = document.createElement('div'); 
    dot.className = 'dot';
    ch.appendChild(dot);

    const style = settings.crosshairStyle;
    const cfg = WEAPON_CFG[selectedWeapon];

    if (style === 'dot') { 
        ch.classList.add('cross-dot'); 
    } else if (style === 'circle') { 
        ch.classList.add('cross-pistol'); 
    } else if (cfg && cfg.className) {
        ch.classList.add(cfg.className);
    }

    ch.style.setProperty('--crosshair-color', settings.crosshairColor);
}
function updateWeaponHUD() {
    const hud = document.getElementById('weapon-hud');
    if (!gameActive) { hud.classList.add('hidden'); return; }
    hud.classList.remove('hidden');
    document.getElementById('weapon-hud-name').textContent = WEAPON_CFG[selectedWeapon].name;
    updateHeatBar();
}

function updateHeatBar() {
    document.getElementById('weapon-heat-fill').style.width = (heatLevel * 100) + '%';
}

// ── SHOOTING ─────────────────────────────────────────────
function disparar() {
    if (!gameActive || isReloading) return;
    const now = performance.now();
    if (now - lastFireTime < WEAPON_CFG[selectedWeapon].fireRate) return;
    lastFireTime = now;

    

    if (currentAmmo <= 0) { playSound('empty'); startReload(); return; }

    shots++; 
    playSound('shoot');
    currentAmmo--;
    updateAmmoUI();

    heatLevel = Math.min(1, heatLevel + 0.12);
    updateHeatBar();

    const cfg     = WEAPON_CFG[selectedWeapon];
    let totalHits = 0;

    for (let p = 0; p < cfg.pellets; p++) {
        const spreadX = (Math.random() - 0.5) * cfg.spread;
        const spreadY = (Math.random() - 0.5) * cfg.spread;
        const rayVec  = new THREE.Vector2(spreadX, spreadY);

        raycaster.setFromCamera(rayVec, camera);
        const meshes = activeTargets.map(t => t.mesh);
        const hits2  = raycaster.intersectObjects(meshes);

        if (hits2.length > 0) {
            const hitMesh = hits2[0].object;
            const t       = activeTargets.find(t => t.mesh === hitMesh);
            if (t) {
                const reaction = performance.now() - t.spawnTime;
                if (reaction < bestReaction) bestReaction = reaction;
                const bonus = reaction < 500 ? cfg.damage * 2 : cfg.damage;
                score += bonus;
                hits++;
                streak++;
                if (streak > maxStreak) maxStreak = streak;
                burstParticles(hitMesh.position);
                releaseTarget(t);
                document.getElementById('score1').textContent = score;
                mostrarFeedback(bonus);
                if (streak >= 3) { playSound('streak'); mostrarStreak(); }
                else              { playSound('hit'); }
                totalHits++;
            }
        }
    }

    if (totalHits === 0) {
        streak = 0;
        ocultarStreak();
        playSound('miss');
    }

    spawnBullet();
    if (currentAmmo === 0) setTimeout(startReload, 200);
}



function stopAutoFire() {
    isFiring = false;
    clearInterval(autoFireInterval);
    autoFireInterval = null;
}

// ── TARGET POOL ───────────────────────────────────────────
function buildTargetPool() {
    const geo = new THREE.CylinderGeometry(1, 1, 0.07, 28);
    const mat = new THREE.MeshStandardMaterial({ color:0xff2020, emissive:0x440000, roughness:0.3, metalness:0.5 });
    for (let i = 0; i < TARGET_POOL_SIZE; i++) {
        const mesh = new THREE.Mesh(geo, mat.clone());
        mesh.rotation.x = Math.PI / 2;
        mesh.visible = false;
        scene.add(mesh);
        targetPool.push({ mesh, active:false, startX:0, startY:0, startZ:0,
            vx:0, vy:0, oscillate:true, spawnTime:0, size:1,
            aiState:'idle', aiTimer:0, targetCamX:0, targetCamY:0 });
    }
}

function buildBulletPool() {
    const geo = new THREE.SphereGeometry(0.022, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color:0x00f2ff });
    for (let i = 0; i < BULLET_POOL_SIZE; i++) {
        const mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        scene.add(mesh);
        bulletPool.push({ mesh, active:false, velocity:new THREE.Vector3(), life:0 });
    }
}

function spawnTarget(x, y, z) {
    const t = targetPool.find(t => !t.active);
    if (!t) return;

    const diff = DIFF_CFG[selectedDifficulty];
    const progFactor = Math.min(score * 0.03, 1.0);
    const size  = THREE.MathUtils.lerp(diff.sizeMax, diff.sizeMin, progFactor);
    const speed = diff.speedMult * THREE.MathUtils.lerp(0.012, 0.04, progFactor);

    t.startX   = x; t.startY = y; t.startZ = z;
    t.size     = size;
    t.vx       = (Math.random() - 0.5) * speed * 2;
    t.vy       = (Math.random() - 0.5) * speed;
    t.spawnTime = performance.now();
    t.oscillate = !diff.ai || Math.random() > 0.4;
    t.active   = true;
    t.aiState  = 'idle';
    t.aiTimer  = 0;

    t.mesh.scale.set(size, 1, size);
    t.mesh.position.set(x, y, z);
    t.mesh.visible = true;

    const hue = THREE.MathUtils.lerp(0.0, 0.09, 1 - size / diff.sizeMax);
    t.mesh.material.color.setHSL(hue, 1.0, 0.5);
    t.mesh.material.emissive.setHSL(hue, 1.0, 0.12);
    activeTargets.push(t);
}

function releaseTarget(t) {
    t.active = false; t.mesh.visible = false;
    const i = activeTargets.indexOf(t);
    if (i !== -1) activeTargets.splice(i, 1);
}

function spawnBullet() {
    const b = bulletPool.find(b => !b.active);
    if (!b) return;
    b.active = true; b.life = 22;
    b.mesh.position.copy(camera.position);
    b.mesh.position.y -= 0.07;
    b.velocity.set(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(1.6);
    b.mesh.visible = true;
    activeBullets.push(b);
}

function releaseBullet(b) {
    b.active = false; b.mesh.visible = false;
    const i = activeBullets.indexOf(b);
    if (i !== -1) activeBullets.splice(i, 1);
}

// ── AI TARGET MOVEMENT ────────────────────────────────────
function updateTargetAI(t, dt) {
    const diff = DIFF_CFG[selectedDifficulty];
    if (!diff.ai) {
        // Simple oscillation
        const elapsed = (performance.now() - t.spawnTime) * 0.001;
        t.mesh.position.x = t.startX + Math.sin(elapsed * t.vx * 40) * 2.5;
        return;
    }

    t.aiTimer -= dt;
    const speed = diff.speedMult * 0.05;

    if (selectedDifficulty === 'experto') {
        // Predictive: move opposite to camera yaw
        const camDirX = -Math.sin(yaw);
        t.mesh.position.x += camDirX * speed * 1.5 * dt * 60;
        t.mesh.position.y += Math.sin(performance.now() * 0.003) * speed * dt * 30;
    } else {
        // State machine: idle → dash → pause
        if (t.aiTimer <= 0) {
            t.aiState = t.aiState === 'idle' ? 'dash' : 'idle';
            t.aiTimer = t.aiState === 'dash' ? 0.3 + Math.random() * 0.4 : 0.2 + Math.random() * 0.5;
            t.vx      = (Math.random() - 0.5) * speed * 120;
            t.vy      = (Math.random() - 0.5) * speed * 60;
        }
        if (t.aiState === 'dash') {
            t.mesh.position.x += t.vx * dt;
            t.mesh.position.y += t.vy * dt;
            t.mesh.position.x = Math.max(-8, Math.min(8, t.mesh.position.x));
            t.mesh.position.y = Math.max(0.5, Math.min(5.5, t.mesh.position.y));
        }
    }
}

// ── PARTICLES ────────────────────────────────────────────
const PARTICLE_COUNT = 16;
const particleGeo    = new THREE.BufferGeometry();
const particleVerts  = new Float32Array(PARTICLE_COUNT * 3);
particleGeo.setAttribute('position', new THREE.Float32BufferAttribute(particleVerts, 3));
let particleMesh = null, particleTimer = 0;

function initParticles() {
    if (!settings.particles) return;
    particleMesh = new THREE.Points(particleGeo, new THREE.PointsMaterial({ size:0.09, color:0xffaa00, transparent:true, opacity:0 }));
    scene.add(particleMesh);
}

function burstParticles(pos, count = PARTICLE_COUNT, color = 0xffaa00) {
    if (!settings.particles || !particleMesh) return;
    const arr = particleGeo.attributes.position.array;
    const n   = Math.min(count, PARTICLE_COUNT);
    for (let i = 0; i < n; i++) {
        arr[i*3]   = pos.x + (Math.random()-0.5)*0.7;
        arr[i*3+1] = pos.y + (Math.random()-0.5)*0.7;
        arr[i*3+2] = pos.z + (Math.random()-0.5)*0.7;
    }
    particleGeo.attributes.position.needsUpdate = true;
    particleMesh.material.color.setHex(color);
    particleMesh.material.opacity = 1;
    particleTimer = 12;
}

// ── SCENE BUILDERS ────────────────────────────────────────
const _staticObjects = [];

function clearScene() {
    activeTargets.slice().forEach(releaseTarget);
    activeBullets.slice().forEach(releaseBullet);
    _staticObjects.forEach(obj => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
            else obj.material.dispose();
        }
        scene.remove(obj);
    });
    _staticObjects.length = 0;
    scene.fog = null;
    if (particleMesh) scene.add(particleMesh);
}

function addEnv(obj) { _staticObjects.push(obj); scene.add(obj); }

function configurarEscena() {
    clearScene();
    const cfg = MAP_CFG[selectedMap];
    scene.background = new THREE.Color(cfg.bg);
    camera.position.set(0, 1.6, 5);
    pitch = 0; yaw = 0;

    switch (selectedMap) {
        case 'tecnologica': buildTech();       break;
        case 'futurista':   buildFuturista();   break;
        case 'espacio':     buildEspacio();     break;
        case 'campo':       buildCampo();       break;
        case 'retro':       buildRetro();       break;
        case 'backrooms':   buildBackrooms();   break;
      case 'ciudad': buildSniperRange(); break;
    buildCiudad(); 
    // Posicionamos la cámara de lado para el efecto 2D
    camera.position.set(0, 10, 60); 
    pitch = 0; 
    yaw = 0; // Mirando hacia el fondo (-z)
    break; 
    }

    addEnv(new THREE.AmbientLight(0xffffff, selectedMap === 'espacio' ? 0.4 : 0.7));
    const ptLight = new THREE.PointLight(cfg.light, cfg.intensity, 140);
    ptLight.position.set(0, 8, -8); addEnv(ptLight);

    if (cfg.fog) {
        if (selectedMap === 'campo')     scene.fog = new THREE.FogExp2(0xaaccff, 0.007);
        if (selectedMap === 'retro')     scene.fog = new THREE.FogExp2(0x1a0033, 0.025);
        if (selectedMap === 'backrooms') scene.fog = new THREE.Fog(0x3a2e00, 4, 22);
    }
    if (particleMesh) scene.add(particleMesh);
}

// TECH
function buildTech() {
    // --- PARÁMETROS DE LA HABITACIÓN TOTAL ---
    const roomWidth = 30;
    const roomHeight = 12;
    const roomDepthFront = 50; // Cuánto espacio hay hacia adelante
    const roomDepthBack = 15;  // Cuánto espacio hay detrás de ti
    const totalDepth = roomDepthFront + roomDepthBack;
    const tileSize = 5;

    // --- 1. SUELO TOTAL (Desde atrás hacia adelante) ---
    const tileGeo = new THREE.PlaneGeometry(tileSize - 0.1, tileSize - 0.1);
    const edgeGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(tileSize, tileSize));
    const tileMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.2, metalness: 0.8 });
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x00f2ff });

    for (let x = -roomWidth / 2; x <= roomWidth / 2; x += tileSize) {
        // Ahora el bucle empieza en roomDepthBack (detrás del jugador)
        for (let z = roomDepthBack; z > -roomDepthFront; z -= tileSize) {
            const tile = new THREE.Mesh(tileGeo, tileMat);
            tile.rotation.x = -Math.PI / 2;
            tile.position.set(x, 0, z);
            addEnv(tile);

            const edges = new THREE.LineSegments(edgeGeo, edgeMat);
            edges.rotation.x = -Math.PI / 2;
            edges.position.set(x, 0.01, z);
            addEnv(edges);
        }
    }

    // --- 2. PAREDES LATERALES LARGAS ---
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.4, metalness: 0.5 });
    const sideWallGeo = new THREE.PlaneGeometry(totalDepth, roomHeight);
    
    const leftWall = new THREE.Mesh(sideWallGeo, wallMat);
    leftWall.rotation.y = Math.PI / 2;
    // La centramos entre el fondo y el frente
    leftWall.position.set(-roomWidth / 2 - tileSize / 2, roomHeight / 2, (roomDepthBack - roomDepthFront) / 2);
    addEnv(leftWall);

    const rightWall = new THREE.Mesh(sideWallGeo, wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(roomWidth / 2 + tileSize / 2, roomHeight / 2, (roomDepthBack - roomDepthFront) / 2);
    addEnv(rightWall);

    // --- 3. TECHO TOTAL ---
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(roomWidth + tileSize, totalDepth), wallMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, roomHeight, (roomDepthBack - roomDepthFront) / 2);
    addEnv(ceil);

    // --- 4. PARED DEL FONDO (DIANAS) ---
    const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(roomWidth + tileSize, roomHeight), wallMat);
    frontWall.position.set(0, roomHeight / 2, -roomDepthFront + tileSize / 2);
    addEnv(frontWall);

    // --- 5. LA CUARTA PARED (DETRÁS DEL JUGADOR) ---
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(roomWidth + tileSize, roomHeight), wallMat);
    backWall.position.set(0, roomHeight / 2, roomDepthBack + tileSize / 2);
    backWall.rotation.y = Math.PI; // Mirando hacia adentro
    addEnv(backWall);

    // Detalle para la pared de atrás: Una "Puerta" de neón por donde entraste
    const doorFrameGeo = new THREE.PlaneGeometry(6, 8);
    const doorFrameMat = new THREE.MeshBasicMaterial({ color: 0x00f2ff, wireframe: true });
    const door = new THREE.Mesh(doorFrameGeo, doorFrameMat);
    door.position.set(0, 4, roomDepthBack + 0.4);
    addEnv(door);

    // --- 6. VIGAS DE ESQUINA EN TODO EL PERÍMETRO ---
    const beamGeo = new THREE.BoxGeometry(0.2, 0.2, totalDepth);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0x00f2ff });
    
    [-1, 1].forEach(side => {
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.set((roomWidth / 2 + tileSize / 2) * side, roomHeight - 0.1, (roomDepthBack - roomDepthFront) / 2);
        addEnv(beam);
    });

    // --- 7. COLUMNAS DE REFUERZO (RIBES) ---
    for (let z = roomDepthBack; z > -roomDepthFront; z -= 10) {
        const ribGeo = new THREE.BoxGeometry(1, roomHeight, 1);
        const ribMat = new THREE.MeshStandardMaterial({ color: 0x151515, metalness: 0.8 });
        
        [-1, 1].forEach(side => {
            const rib = new THREE.Mesh(ribGeo, ribMat);
            rib.position.set((roomWidth / 2 + 2.5) * side, roomHeight / 2, z);
            addEnv(rib);
        });
    }

    // --- 8. LUCES ---
    // Luz ambiental para no estar a oscuras detrás
    const ambientIn = new THREE.PointLight(0x00f2ff, 1.0, 30);
    ambientIn.position.set(0, roomHeight - 2, 0); // Encima del jugador
    addEnv(ambientIn);

    // Luz principal sobre las dianas
    const targetLight = new THREE.PointLight(0xffffff, 2, 50);
    targetLight.position.set(0, roomHeight - 2, -roomDepthFront + 10);
    addEnv(targetLight);
}
// FUTURISTA
function buildFuturista() {
    const roomWidth = 36;
    const roomHeight = 15;
    const roomDepthFront = 55;
    const roomDepthBack = 15;
    const totalDepth = roomDepthFront + roomDepthBack;

    // --- 1. MATERIALES PESADOS (Gris espacial y metal cepillado) ---
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, metalness: 0.8, roughness: 0.3 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x050505, metalness: 0.9, roughness: 0.2 });

    // --- 2. SUELO CON "CANALES DE ENERGÍA" ROSAS ---
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomWidth, totalDepth), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, (roomDepthBack - roomDepthFront) / 2);
    addEnv(floor);

    // Líneas de energía en el suelo que recorren la habitación
    for (let x = -1; x <= 1; x += 2) {
        const line = new THREE.Mesh(
            new THREE.PlaneGeometry(0.1, totalDepth),
            new THREE.MeshBasicMaterial({ color: 0xff007f })
        );
        line.rotation.x = -Math.PI / 2;
        line.position.set(x * 6, 0.02, (roomDepthBack - roomDepthFront) / 2);
        addEnv(line);
    }

    // --- 3. PAREDES LATERALES "MODULARES" (Con relieve) ---
    for (let z = roomDepthBack; z > -roomDepthFront; z -= 8) {
        [-1, 1].forEach(side => {
            // Paneles de pared gruesos
            const panelGeo = new THREE.BoxGeometry(1, roomHeight * 0.9, 6);
            const panel = new THREE.Mesh(panelGeo, wallMat);
            panel.position.set((roomWidth / 2) * side, roomHeight / 2, z - 4);
            addEnv(panel);

            // Tira LED Rosa vertical incrustada en cada panel
            const led = new THREE.Mesh(
                new THREE.BoxGeometry(0.1, roomHeight * 0.9, 0.1),
                new THREE.MeshBasicMaterial({ color: 0xff007f })
            );
            led.position.set((roomWidth / 2 - 0.45) * side, roomHeight / 2, z - 4);
            addEnv(led);

            // Luz indirecta Cian entre paneles
            const pL = new THREE.PointLight(0x00ffff, 0.4, 12);
            pL.position.set((roomWidth / 2 - 2) * side, roomHeight * 0.7, z - 8);
            addEnv(pL);
        });
    }

    // --- 4. TECHO INDUSTRIAL (Cables y Vigas) ---
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(roomWidth, totalDepth), floorMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, roomHeight, (roomDepthBack - roomDepthFront) / 2);
    addEnv(ceil);

    // Tubos de energía en el techo
    for (let i = -1; i <= 1; i++) {
        const pipeGeo = new THREE.CylinderGeometry(0.3, 0.3, totalDepth, 8);
        const pipe = new THREE.Mesh(pipeGeo, wallMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(i * 10, roomHeight - 1, (roomDepthBack - roomDepthFront) / 2);
        addEnv(pipe);

        // Anillos rosas en los tubos
        for(let r = 0; r < 5; r++) {
            const ring = new THREE.Mesh(
                new THREE.TorusGeometry(0.35, 0.05, 8, 16),
                new THREE.MeshBasicMaterial({ color: 0xff007f })
            );
            ring.rotation.x = Math.PI / 2;
            ring.position.set(i * 10, roomHeight - 1, roomDepthBack - (r * 15));
            addEnv(ring);
        }
    }

    // --- 5. PARED TRASERA (NÚCLEO DE DATOS) ---
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(roomWidth, roomHeight), wallMat);
    backWall.position.set(0, roomHeight / 2, roomDepthBack);
    backWall.rotation.y = Math.PI;
    addEnv(backWall);

    // Una gran rejilla de ventilación o "ventilador" rosa al fondo
    const fanGeo = new THREE.TorusGeometry(4, 0.1, 16, 4);
    const fan = new THREE.Mesh(fanGeo, new THREE.MeshBasicMaterial({ color: 0xff007f }));
    fan.position.set(0, roomHeight / 2, roomDepthBack - 0.2);
    addEnv(fan);

    // --- 6. PARED FRONTAL (ZONA DE TIRO) ---
    const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(roomWidth, roomHeight), wallMat);
    frontWall.position.set(0, roomHeight / 2, -roomDepthFront);
    addEnv(frontWall);

    // --- 7. ILUMINACIÓN INTEGRAL REFORMADA ---
    addEnv(new THREE.AmbientLight(0xffffff, 0.2)); // Luz base muy baja

    // Gran panel difuso cian en el centro para iluminar todo el volumen
    const areaLight = new THREE.RectAreaLight(0x00ffff, 2, 20, 40);
    areaLight.position.set(0, roomHeight - 2, -15);
    areaLight.lookAt(0, 0, -15);
    addEnv(areaLight);

    // Luz rosa sutil desde el suelo para rellenar sombras
    const groundLight = new THREE.PointLight(0xff007f, 0.5, 50);
    groundLight.position.set(0, 2, 0);
    addEnv(groundLight);

    // --- 8. HOLOGRAMAS CON MÁS DETALLE ---
    for (let i = 0; i < 4; i++) {
        const group = new THREE.Group();
        const hGeo = new THREE.IcosahedronGeometry(1, 1);
        const hMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, wireframe: true, transparent: true, opacity: 0.2 });
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.2), new THREE.MeshBasicMaterial({color: 0xff007f}));
        group.add(new THREE.Mesh(hGeo, hMat), core);
        
        group.position.set(i % 2 === 0 ? -12 : 12, 5, -10 - (i * 12));
        group.userData.isFut = true;
        addEnv(group);
    }
}

// ESPACIO
function buildEspacio() {
    // Stars
    const starGeo   = new THREE.BufferGeometry();
    const starVerts = new Float32Array(4000 * 3);
    for (let i = 0; i < starVerts.length; i++) starVerts[i] = THREE.MathUtils.randFloatSpread(200);
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
    addEnv(new THREE.Points(starGeo, new THREE.PointsMaterial({ size:0.14, color:0xffffff, transparent:true, opacity:0.8 })));

    // Asteroids
    const astGeo = new THREE.DodecahedronGeometry(1, 0);
    const astMat = new THREE.MeshStandardMaterial({ color:0x665544, roughness:1.0 });
    for (let i = 0; i < 10; i++) {
        const a = new THREE.Mesh(astGeo, astMat.clone());
        const s = Math.random()*0.5+0.2;
        a.scale.setScalar(s);
        a.position.set((Math.random()-0.5)*24, Math.random()*10, -Math.random()*24-6);
        a.userData.rotSpeed = { x:Math.random()*0.01, y:Math.random()*0.01 };
        a.name = 'ast'; addEnv(a);
    }

    // Distant nebula (big sphere)
    const nebGeo = new THREE.SphereGeometry(60, 16, 16);
    const nebMat = new THREE.MeshBasicMaterial({ color:0x0a0025, side:THREE.BackSide, transparent:true, opacity:0.8 });
    addEnv(new THREE.Mesh(nebGeo, nebMat));



// --- SATURNO DISTANTE (DE FONDO) ---
const saturnGroup = new THREE.Group();

// El cuerpo del planeta
const planetGeo = new THREE.SphereGeometry(5, 32, 32);
const planetMat = new THREE.MeshStandardMaterial({ 
    color: 0xccb581, // Color arena/ocre típico de Saturno
    roughness: 0.8 
});
const planet = new THREE.Mesh(planetGeo, planetMat);
saturnGroup.add(planet);

// Los anillos
// Usamos RingGeometry para que sean planos y elegantes
const ringsGeo = new THREE.RingGeometry(6, 11, 64);
const ringsMat = new THREE.MeshStandardMaterial({ 
    color: 0x9a8b72, 
    side: THREE.DoubleSide, 
    transparent: true, 
    opacity: 0.6 
});
const rings = new THREE.Mesh(ringsGeo, ringsMat);
rings.rotation.x = Math.PI / 2.2; // Inclinación de los anillos
saturnGroup.add(rings);

// Posicionamiento: Muy lejos (-120), a un lado y arriba para que sea solo decorativo
saturnGroup.position.set(25, 15, -120);
saturnGroup.rotation.z = 0.3; // Inclinación general del planeta
saturnGroup.name = 'saturn'; // Nombre para identificarlo si quieres animarlo
addEnv(saturnGroup);

// Una luz muy tenue que solo afecte a Saturno para que no sea un bloque negro
const saturnLight = new THREE.DirectionalLight(0xffffff, 0.5);
saturnLight.position.set(30, 20, -100);
addEnv(saturnLight);



}

// CAMPO
function buildCampo() {
    const terrain = new THREE.Mesh(
        new THREE.PlaneGeometry(400, 400, 20, 20),
        new THREE.MeshStandardMaterial({ color:0x2d5a22, roughness:0.95 })
    );
    terrain.rotation.x = -Math.PI/2; terrain.position.y = -1;
    addEnv(terrain);

    // Trees
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.5, 6);
    const leafGeo  = new THREE.ConeGeometry(1.2, 3.0, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color:0x5d4037 });
    const leafMat  = new THREE.MeshStandardMaterial({ color:0x1b5e20 });
    for (let i = 0; i < 60; i++) {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(trunkGeo, trunkMat));
        const leaf = new THREE.Mesh(leafGeo, leafMat.clone());
        leaf.position.y = 2.5; g.add(leaf);
        const leaf2 = new THREE.Mesh(leafGeo, leafMat.clone());
        leaf2.scale.setScalar(0.7); leaf2.position.y = 4; g.add(leaf2);
        g.position.set((Math.random()-0.5)*180, -1.5, -Math.random()*120-10);
        g.rotation.y = Math.random()*Math.PI*2;
        addEnv(g);
    }

    // Sky-like background
    scene.background = new THREE.Color(0x87ceeb);

    // Ground patches
    for (let i = 0; i < 20; i++) {
        const pGeo = new THREE.CircleGeometry(Math.random()*3+1, 8);
        const pMat = new THREE.MeshStandardMaterial({ color:0x3d7a32, roughness:1 });
        const patch = new THREE.Mesh(pGeo, pMat);
        patch.rotation.x = -Math.PI/2;
        patch.position.set((Math.random()-0.5)*80, -0.99, -Math.random()*50-5);
        addEnv(patch);
    }
}

// RETRO
// RETRO
function buildRetro() {
    // Sol
    const sun = new THREE.Mesh(
        new THREE.CircleGeometry(18, 32),
        new THREE.MeshBasicMaterial({ color: 0xff6600, side: THREE.DoubleSide, fog: false })
    );
    sun.position.set(0, 12, -50); 
    addEnv(sun);

    // Líneas del sol
    for (let i = 1; i <= 6; i++) {
        const line = new THREE.Mesh(
            new THREE.PlaneGeometry(36, 0.6),
            new THREE.MeshBasicMaterial({ color: 0x1a0033 })
        );
        line.position.set(0, 12 - i * 1.4, -49.8);
        addEnv(line);
    }

    // Rejilla (Grid)
    const grid = new THREE.GridHelper(200, 60, 0xff00ff, 0x440044); // Más grande para evitar cortes
    grid.position.y = 0; 
    grid.name = 'retro-grid'; 
    addEnv(grid);

    // Líneas de carretera infinitas
    for (let i = 0; i < 15; i++) { // Aumentamos a 15 líneas
        const lGeo = new THREE.PlaneGeometry(0.2, 3); // Líneas un poco más cortas para que parezcan de carretera
        const lMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });
        const line = new THREE.Mesh(lGeo, lMat);
        line.rotation.x = -Math.PI / 2;
        
        // Las posicionamos a lo largo del eje Z
        line.position.set(0, 0.02, -i * 6); 
        line.name = 'retro-line'; // Importante para la animación
        addEnv(line);
    }
}

// BACKROOMS
function buildBackrooms() {
    backroomsGrid = generateMaze(BR_SIZE, BR_SIZE);
    playerPos = { x: 1, z: 1 };

    const wallMat  = new THREE.MeshStandardMaterial({ color:0xc8a832, roughness:0.95 });
    const floorMat = new THREE.MeshStandardMaterial({ color:0x8a7020, roughness:0.9 });
    const ceilMat  = new THREE.MeshStandardMaterial({ color:0x706018, roughness:0.85 });

    for (let row = 0; row < BR_SIZE; row++) {
        for (let col = 0; col < BR_SIZE; col++) {
            const wx = col * BR_CELL - (BR_SIZE * BR_CELL / 2);
            const wz = row * BR_CELL - (BR_SIZE * BR_CELL / 2);

            if (backroomsGrid[row][col] === 1) {
                const wallGeo = new THREE.BoxGeometry(BR_CELL, 3, BR_CELL);
                const wall    = new THREE.Mesh(wallGeo, wallMat);
                wall.position.set(wx + BR_CELL/2, 1.5, wz + BR_CELL/2);
                addEnv(wall);
            } else {
                // Floor
                const fGeo = new THREE.PlaneGeometry(BR_CELL, BR_CELL);
                const floor = new THREE.Mesh(fGeo, floorMat);
                floor.rotation.x = -Math.PI/2;
                floor.position.set(wx + BR_CELL/2, 0, wz + BR_CELL/2);
                addEnv(floor);
                // Ceiling
                const ceil = new THREE.Mesh(fGeo.clone(), ceilMat);
                ceil.rotation.x = Math.PI/2;
                ceil.position.set(wx + BR_CELL/2, 3, wz + BR_CELL/2);
                addEnv(ceil);
                // Ceiling lights (some cells)
                if (Math.random() < 0.3) {
                    const lampGeo = new THREE.BoxGeometry(1, 0.1, 0.4);
                    const lampMat = new THREE.MeshBasicMaterial({ color:0xffffcc });
                    const lamp    = new THREE.Mesh(lampGeo, lampMat);
                    lamp.position.set(wx + BR_CELL/2, 2.95, wz + BR_CELL/2);
                    addEnv(lamp);
                    const ptL = new THREE.PointLight(0xffffcc, 1.2, BR_CELL * 2.5);
                    ptL.position.set(wx + BR_CELL/2, 2.8, wz + BR_CELL/2);
                    addEnv(ptL);
                }
            }
        }
    }

    // Place camera at start
    const startX = 1 * BR_CELL - (BR_SIZE * BR_CELL / 2) + BR_CELL/2;
    const startZ = 1 * BR_CELL - (BR_SIZE * BR_CELL / 2) + BR_CELL/2;
    camera.position.set(startX, 1.6, startZ);
    pitch = 0; yaw = 0;

    drawMinimap();
}

// Maze generator (simple recursive backtracking)
function generateMaze(rows, cols) {
    const grid = [];
    for (let r = 0; r < rows; r++) { grid[r] = []; for (let c = 0; c < cols; c++) grid[r][c] = 1; }

    function carve(r, c) {
        grid[r][c] = 0;
        const dirs = [[0,2],[2,0],[0,-2],[-2,0]].sort(()=>Math.random()-0.5);
        for (const [dr,dc] of dirs) {
            const nr = r+dr, nc = c+dc;
            if (nr>0&&nr<rows-1&&nc>0&&nc<cols-1&&grid[nr][nc]===1) {
                grid[r+dr/2][c+dc/2] = 0;
                carve(nr, nc);
            }
        }
    }
    carve(1, 1);
    return grid;
}

function drawMinimap() {
    const canvas = document.getElementById('minimap');
    if (!canvas) return;
    const ctx    = canvas.getContext('2d');
    const cw     = canvas.width / BR_SIZE;
    const ch_    = canvas.height / BR_SIZE;
    ctx.fillStyle = '#0a0a00';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let r = 0; r < BR_SIZE; r++) {
        for (let c = 0; c < BR_SIZE; c++) {
            ctx.fillStyle = backroomsGrid[r][c] === 0 ? '#4a3c00' : '#1a1200';
            ctx.fillRect(c * cw, r * ch_, cw, ch_);
        }
    }
    // Player dot
    ctx.fillStyle = '#ffcc00';
    ctx.fillRect(playerPos.x * cw + cw*0.25, playerPos.z * ch_ + ch_*0.25, cw*0.5, ch_*0.5);
}

// ── BACKROOMS MOVEMENT ────────────────────────────────────
function updateBackroomsMovement(dt) {
    if (selectedMap !== 'backrooms') return;
    const speed = 4.5 * dt;
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(speed);
    const right   = new THREE.Vector3( Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(speed);

    const newPos = camera.position.clone();
    if (moveKeys.w) newPos.add(forward);
    if (moveKeys.s) newPos.sub(forward);
    if (moveKeys.a) newPos.sub(right);
    if (moveKeys.d) newPos.add(right);

    // Collision
    if (!checkBackroomsCollision(newPos)) {
        camera.position.copy(newPos);
        // Update player grid position
        const gridX = Math.round((newPos.x + (BR_SIZE * BR_CELL / 2)) / BR_CELL);
        const gridZ = Math.round((newPos.z + (BR_SIZE * BR_CELL / 2)) / BR_CELL);
        if (gridX !== playerPos.x || gridZ !== playerPos.z) {
            playerPos.x = gridX; playerPos.z = gridZ;
            drawMinimap();
        }
    }
}

function checkBackroomsCollision(pos) {
    const margin = 0.5;
    for (const dx of [-margin, 0, margin]) {
        for (const dz of [-margin, 0, margin]) {
            const gx = Math.floor((pos.x + dx + (BR_SIZE * BR_CELL / 2)) / BR_CELL);
            const gz = Math.floor((pos.z + dz + (BR_SIZE * BR_CELL / 2)) / BR_CELL);
            if (gx < 0 || gz < 0 || gx >= BR_SIZE || gz >= BR_SIZE) return true;
            if (backroomsGrid[gz] && backroomsGrid[gz][gx] === 1) return true;
        }
    }
    return false;
}

// ── ANIMATE ───────────────────────────────────────────────
let lastTime = 0;
function animate (now = 0) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) * 0.001, 0.05); lastTime = now;
    const t  = now * 0.001;

    if (gameActive) {
        const diff = DIFF_CFG[selectedDifficulty];
        spawnTimer += dt;
        const spawnInterval = diff.spawnInterval - Math.min(score * 0.005, 0.25);
        if (spawnTimer >= spawnInterval) { crearDiana(); spawnTimer = 0; }
    }

    // Update targets
    for (let i = activeTargets.length - 1; i >= 0; i--) {
        const t2 = activeTargets[i];
        updateTargetAI(t2, dt);
        const diff = DIFF_CFG[selectedDifficulty];
        if (gameActive && (performance.now() - t2.spawnTime) > diff.targetLife) releaseTarget(t2);
    }

    // Update bullets
    for (let i = activeBullets.length - 1; i >= 0; i--) {
        const b = activeBullets[i];
        b.mesh.position.add(b.velocity);
        if (--b.life <= 0) releaseBullet(b);
    }

  

    // Heat dissipation
    if (heatLevel > 0) { heatLevel = Math.max(0, heatLevel - dt * 0.3); updateHeatBar(); }

    // Particles
    if (particleTimer > 0) { particleTimer--; if (particleMesh) particleMesh.material.opacity = particleTimer / 12; }

    // Scene animations
    for (const obj of _staticObjects) {
        const speed = dt * 15; // Esta es la velocidad global del mapa retro

        // MOVIMIENTO DEL MAPA RETRO
        if (obj.name === 'retro-grid') { 
            obj.position.z += speed; 
            // Reseteamos el grid cuando avanza una celda para que sea infinito
            if (obj.position.z > 5) obj.position.z = 0; 
        }

        if (obj.name === 'retro-line') {
            obj.position.z += speed;
            // Cuando la línea desaparece por detrás, la mandamos al fondo
            if (obj.position.z > 5) obj.position.z = -85; 
        }

        // OTROS MAPAS (Asteroides, Anillos, Futurista)
        if (obj.name === 'ast') { 
            obj.rotation.x += obj.userData.rotSpeed.x; 
            obj.rotation.y += obj.userData.rotSpeed.y; 
        }
        if (obj.name === 'ring') { 
            obj.rotation.y += obj.userData.rotSpeed; 
        }
        if (obj.userData.isFut) { 
            obj.rotation.y += obj.userData.rotSpeed; 
            obj.position.y += Math.sin(t + obj.position.x) * 0.0018; 
        }
        // Dentro de for (const obj of _staticObjects)
    }
    // Backrooms movement
    updateBackroomsMovement(dt);

    renderer.render(scene, camera);
}

// ── INIT & SETUP ─────────────────────────────────────────
function init() {
    scene    = new THREE.Scene();
    camera   = new THREE.PerspectiveCamera(DEFAULT_FOV, innerWidth / innerHeight, 0.1, 500);
    camera.position.set(0, 1.6, 5);

    renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
    renderer.setSize(innerWidth, innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping      = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.4;
    document.body.appendChild(renderer.domElement);

    raycaster      = new THREE.Raycaster();
    raycaster.far  = 200;

    buildTargetPool(); buildBulletPool(); initParticles();
    setupNavigation(); setupControls(); setupSettings();
    actualizarTablaUI('ranking-table');
    window.addEventListener('resize', onResize, { passive:true });
    animate();
}

function onResize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
}

// ── NAVIGATION ────────────────────────────────────────────
function setupNavigation() {
    document.getElementById('btn-to-maps').addEventListener('click', () => {
        const val = document.getElementById('player-name').value.trim();
        if (!val) { document.getElementById('player-name').focus(); return; }
        
        // ─── AGREGAR ESTA LÍNEA AQUÍ ───
        startMenuMusic(); // Esto activa la música cuando pasas del nombre al menú
        // ──────────────────────────────

        playerName = val;
        document.getElementById('current-player-display').textContent = playerName;
        transicion('start-screen', 'map-selection');
    });

    document.querySelectorAll('.map-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.map-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedMap = btn.dataset.map;
        });
    });

    document.querySelectorAll('.diff-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedDifficulty = btn.dataset.diff;
        });
    });

    document.querySelectorAll('.weapon-btn').forEach(btn => {
        btn.addEventListener('click', () => seleccionarArma(btn.dataset.weapon));
    });

    document.getElementById('btn-start-game').addEventListener('click', () => {
        if (!selectedMap) return;
        iniciarCarga();
    });

    // Nuevo comportamiento: solo abre el panel
    document.getElementById('btn-settings-ingame').addEventListener('click', () => {
        document.getElementById('settings-panel').classList.remove('hidden');
    });

    // Solo oculta el panel y vuelve al menú donde ya estabas
    document.getElementById('btn-close-settings').addEventListener('click', () => {
        document.getElementById('settings-panel').classList.add('hidden');
    });

    seleccionarArma('pistola');
}
// ── SETTINGS ─────────────────────────────────────────────
function setupSettings() {
    const $ = id => document.getElementById(id);

    $('sens-slider').addEventListener('input', e => {
        settings.sensitivity = +e.target.value;
        $('sens-val').textContent = e.target.value;
        currentSensitivity = BASE_SENSITIVITY * settings.sensitivity / 5;
    });
    $('sfx-slider').addEventListener('input', e => {
        settings.sfxVolume = e.target.value / 10;
        $('sfx-val').textContent = e.target.value;
    });
    $('music-slider').addEventListener('input', e => {
    settings.musicVolume = e.target.value / 10;
    $('music-val').textContent = e.target.value;
    updateMusicVolume(settings.musicVolume); // Ahora ajustará el volumen del archivo mp3
});
    $('fov-slider').addEventListener('input', e => {
        settings.fov = +e.target.value; DEFAULT_FOV = settings.fov;
        $('fov-val').textContent = e.target.value + '°';
        if (!isZoomed) { camera.fov = settings.fov; camera.updateProjectionMatrix(); }
    });
    $('crosshair-color').addEventListener('input', e => {
        settings.crosshairColor = e.target.value;
        document.documentElement.style.setProperty('--crosshair-color', e.target.value);
        actualizarMira();
    });
    document.querySelectorAll('.ch-opt').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.ch-opt').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            settings.crosshairStyle = btn.dataset.ch;
            actualizarMira();
        });
    });
    document.querySelectorAll('.toggle-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const group = btn.dataset.set;
            document.querySelectorAll(`.toggle-btn[data-set="${group}"]`).forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            if (group === 'quality') settings.quality = btn.dataset.val;
            if (group === 'particles') { settings.particles = btn.dataset.val === 'on'; }
        });
    });
}

// ── CONTROLS ─────────────────────────────────────────────
function setupControls() {
    document.addEventListener('contextmenu', e => e.preventDefault());

    document.addEventListener('mousemove', e => {
        if (document.pointerLockElement !== renderer.domElement) return;
        const sens = isZoomed ? currentSensitivity * 0.25 : currentSensitivity;
        yaw   -= e.movementX * sens;
        pitch -= e.movementY * sens;
        pitch  = Math.max(-Math.PI/2.2, Math.min(Math.PI/2.2, pitch));
        camera.rotation.order = 'YXZ';
        camera.rotation.set(pitch, yaw, 0);
    }, { passive:true });

    renderer.domElement.addEventListener('mousedown', e => {
        if (document.pointerLockElement === renderer.domElement) {
            if (e.button === 0) {
                const cfg = WEAPON_CFG[selectedWeapon];
                if (cfg.autofire) {
                    isFiring = true;
                    disparar();
                    autoFireInterval = setInterval(disparar, cfg.fireRate);
                } else {
                    disparar();
                }
                if (selectedWeapon === 'sniper' && isZoomed) toggleZoom(false);
            }
            if (e.button === 2 && selectedWeapon === 'sniper') toggleZoom(!isZoomed);
        } else {
            renderer.domElement.requestPointerLock();
        }
    });

    renderer.domElement.addEventListener('mouseup', e => {
        if (e.button === 0) { stopAutoFire(); }
    });

    // Keyboard controls (backrooms + reload)
    document.addEventListener('keydown', e => {
        const k = e.key.toLowerCase();
        if (k === 'w' || k === 'arrowup')    moveKeys.w = true;
        if (k === 'a' || k === 'arrowleft')  moveKeys.a = true;
        if (k === 's' || k === 'arrowdown')  moveKeys.s = true;
        if (k === 'd' || k === 'arrowright') moveKeys.d = true;
        if (k === 'r' && gameActive && !isReloading) startReload();
        if (k === 'escape') {
            if (isZoomed) toggleZoom(false);
        }
    });

    document.addEventListener('keyup', e => {
        const k = e.key.toLowerCase();
        if (k === 'w' || k === 'arrowup')    moveKeys.w = false;
        if (k === 'a' || k === 'arrowleft')  moveKeys.a = false;
        if (k === 's' || k === 'arrowdown')  moveKeys.s = false;
        if (k === 'd' || k === 'arrowright') moveKeys.d = false;
    });

    // Scroll to switch weapons
    renderer.domElement.addEventListener('wheel', e => {
        if (!gameActive) return;
        const weapons = Object.keys(WEAPON_CFG);
        const idx     = weapons.indexOf(selectedWeapon);
        const next    = (idx + (e.deltaY > 0 ? 1 : -1) + weapons.length) % weapons.length;
        seleccionarArma(weapons[next]);
    }, { passive:true });
}

function toggleZoom(active) {
    if (!gameActive) return;
    
    // 1. Guardamos el estado
    isZoomed = active;

    // 2. Cambiamos el FOV de la cámara
    // Si es sniper usa el ZOOM_FOV (18), si no, el FOV de los ajustes
    camera.fov = active ? ZOOM_FOV : settings.fov;
    camera.updateProjectionMatrix();

    // 3. Actualizamos la interfaz visual
    actualizarMira();
}
// ── GAME FLOW ─────────────────────────────────────────────
function transicion(hide, show) {
    document.getElementById(hide).classList.add('hidden');
    document.getElementById(show).classList.remove('hidden');
}

function iniciarCarga() {
    stopMenuMusic(); // <--- PARA EL MENÚ
    transicion('map-selection', 'loading-screen');
    const msgs = ['Generando entorno...', 'Cargando activos...', 'Iniciando IA...', 'Calibrando armas...', 'Listo para combate'];
    const sub   = document.getElementById('loading-subtext');
    const bar   = document.getElementById('load-bar');
    let p = 0, msgI = 0;
    const iv = setInterval(() => {
        p += Math.random() * 22 + 8;
        if (p >= 100) { p = 100; clearInterval(iv); }
        bar.style.width = p + '%';
        if (msgI < msgs.length && p > msgI * 22) { sub.textContent = msgs[msgI++]; }
    }, 130);

    configurarEscena();

    setTimeout(() => {
        transicion('loading-screen', 'ui-container');
        // Show/hide backrooms specific UI
        if (selectedMap === 'backrooms') {
            document.getElementById('minimap-container').classList.remove('hidden');
            showOrCreateExplorePrompt();
        } else {
            document.getElementById('minimap-container').classList.add('hidden');
            removeExplorePrompt();
        }
        updateWeaponHUD();
        renderer.domElement.requestPointerLock();
        iniciarTurno();
        startAmbientMusic();
    }, 1800);
}

function showOrCreateExplorePrompt() {
    let el = document.getElementById('explore-prompt');
    if (!el) {
        el = document.createElement('div');
        el.id = 'explore-prompt';
        el.textContent = 'W/A/S/D — EXPLORAR  ·  CLIC — DISPARAR  ·  R — RECARGAR';
        document.body.appendChild(el);
    }
    el.style.display = 'block';
}

function removeExplorePrompt() {
    const el = document.getElementById('explore-prompt');
    if (el) el.style.display = 'none';
}

function iniciarTurno() {
    score = 0; shots = 0; hits = 0; streak = 0; maxStreak = 0;
    bestReaction = Infinity; timeLeft = 30; spawnTimer = 0;
    gameActive = true; heatLevel = 0; isReloading = false;
    currentAmmo = WEAPON_CFG[selectedWeapon].maxAmmo;

    document.getElementById('score1').textContent = '0';
    document.getElementById('rank-score-1').textContent = '0';
    updateAmmoUI();
    document.getElementById('wind-value').textContent = '30s';
    document.getElementById('hud-timer-wrap').classList.remove('low');

    if (gameTimerInterval) clearInterval(gameTimerInterval);
    gameTimerInterval = setInterval(() => {
        timeLeft--;
        document.getElementById('wind-value').textContent = `${timeLeft}s`;
        if (timeLeft <= 5) document.getElementById('hud-timer-wrap').classList.add('low');
        if (timeLeft <= 0) finalizarPartida();
    }, 1000);
}

function crearDiana() {
    let x, y, z;
    if (selectedMap === 'ciudad' && sniperSpots.length > 0) {
        const spot = sniperSpots[Math.floor(Math.random() * sniperSpots.length)];
        // Variamos ligeramente la posición para que no sea siempre el mismo pixel
        x = spot.x + (Math.random() - 0.5) * 3.5; 
        y = spot.y + (Math.random() - 0.5) * 1.5;
        z = spot.z;
    } else if (selectedMap === 'backrooms') {
        x = (Math.random() - 0.5) * 6;
        y = Math.random() * 1.5 + 0.8;
        z = -Math.random() * 9 - 3;
    } else {
        x = (Math.random() - 0.5) * 22;
        y = Math.random() * 6 + 1.2;
        z = -Math.random() * 30 - 15;
    }
    spawnTarget(x, y, z);
}
function finalizarPartida() {
    gameActive = false;
    stopAmbientMusic();
    stopAutoFire();
    clearInterval(gameTimerInterval);
    document.exitPointerLock();
    stopAmbientMusic();
    playSound('end');
    activeTargets.slice().forEach(releaseTarget);
    toggleZoom(false);
    removeExplorePrompt();
    document.getElementById('minimap-container').classList.add('hidden');

    // 1. Calcular precisión
    const accuracy = shots > 0 ? Math.round((hits / shots) * 100) : 0;

    // 2. ACTUALIZAR LOS PUNTOS (Usando tu ID 'rank-score-1')
    document.getElementById('rank-score-1').textContent = score; // <-- ESTA LÍNEA ES EL ARREGLO

    // 3. Actualizar el resto de estadísticas
    document.getElementById('final-accuracy').textContent = accuracy + '%';
    document.getElementById('stat-hits').textContent     = hits;
    document.getElementById('stat-best').textContent     = bestReaction === Infinity ? '—' : Math.round(bestReaction) + 'ms';
    document.getElementById('stat-streak').textContent   = maxStreak;
    document.getElementById('diff-badge').textContent    = DIFF_CFG[selectedDifficulty].name;

    // 4. Guardar en el ranking
    guardarResultado(playerName, score, selectedDifficulty);

    // 5. Mostrar mensaje y cambiar de pantalla
    const msg = document.getElementById('time-up-message');
    msg.classList.remove('hidden');
    setTimeout(() => { 
        msg.classList.add('hidden'); 
        transicion('ui-container', 'end-screen'); 
        startMenuMusic();
    }, 950);
}

// ── FEEDBACK ─────────────────────────────────────────────
function flashDamageOverlay(enemy = true) {
    const el = document.getElementById('damage-overlay');
    el.classList.remove('show');
    el.offsetHeight;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 360);
}

let popupTimeout = null;
function mostrarFeedback(bonus) {
    const hm = document.getElementById('hit-marker');
    hm.classList.remove('hidden', 'show');
    hm.offsetHeight;
    hm.classList.add('show');
    setTimeout(() => hm.classList.add('hidden'), 180);

    const popup = document.getElementById('score-popup');
    popup.textContent = bonus > 1 ? `+${bonus} ⚡` : '+1';
    popup.classList.remove('hidden', 'show');
    popup.offsetHeight;
    popup.classList.add('show');
    clearTimeout(popupTimeout);
    popupTimeout = setTimeout(() => popup.classList.add('hidden'), 560);
}

let streakTimeout = null;
function mostrarStreak() {
    const el = document.getElementById('streak-display');
    el.textContent = streak >= 10 ? `★★ RACHA x${streak} ★★` : `★ RACHA x${streak}`;
    el.classList.remove('hidden');
    el.style.animation = 'none'; el.offsetHeight; el.style.animation = '';
    clearTimeout(streakTimeout);
    streakTimeout = setTimeout(ocultarStreak, 1600);
}
function ocultarStreak() { document.getElementById('streak-display').classList.add('hidden'); }

// ── RANKING ───────────────────────────────────────────────
function guardarResultado(nombre, puntos, dificultad) {
    let ranking = JSON.parse(localStorage.getItem('shooter_ranking_v3') || '[]');
    ranking.push({ nombre, puntos, dificultad: DIFF_CFG[dificultad].name });
    ranking.sort((a, b) => b.puntos - a.puntos);
    ranking = ranking.slice(0, 10);
    localStorage.setItem('shooter_ranking_v3', JSON.stringify(ranking));
    actualizarTablaUI('ranking-table');
}

function actualizarTablaUI(cls) {
    const ranking = JSON.parse(localStorage.getItem('shooter_ranking_v3') || '[]');
    document.querySelectorAll('.' + cls).forEach(container => {
        container.innerHTML = '';
        ranking.forEach((entry, i) => {
            const row = document.createElement('div');
            row.className = 'rank-row';
            row.innerHTML = `<span>${i+1}º</span><span>${entry.nombre}</span><span>${entry.puntos}</span><span>${entry.dificultad||'—'}</span>`;
            container.appendChild(row);
        });
    });
}

// ── BOOT ─────────────────────────────────────────────────
document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && gameActive) {
        // Pointer lock released during game (e.g. pressed Escape): pause
    }
});

function buildSniperRange() {
    sniperSpots = [];
    scene.background = new THREE.Color(0x050508); // Fondo ligeramente menos negro
    scene.fog = new THREE.FogExp2(0x050508, 0.01); // Niebla más suave para ver más lejos

    const tw = 50, th = 30, tl = 220; 

    // 1. SUELO MÁS BRILLANTE (Refleja mejor la luz)
    const floorMat = new THREE.MeshStandardMaterial({ 
        color: 0x15151a, 
        metalness: 0.8, 
        roughness: 0.2 
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(tw, tl), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = -tl / 2 + 15;
    addEnv(floor);

    // 2. TIRAS DE LUZ EN EL SUELO (Definen el camino)
    [-1, 1].forEach(side => {
        const strip = new THREE.Mesh(
            new THREE.PlaneGeometry(0.3, tl),
            new THREE.MeshBasicMaterial({ color: 0xff0000 })
        );
        strip.rotation.x = -Math.PI / 2;
        strip.position.set(side * (tw/2 - 5), 0.02, -tl/2 + 15);
        addEnv(strip);
    });

    // 3. VIGAS Y PANELES DE LUZ EN EL TECHO
    for (let z = 0; z >= -tl; z -= 15) {
        const frameGroup = new THREE.Group();
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x222228, metalness: 0.7 });
        
        // Vigas verticales
        [-1, 1].forEach(side => {
            const beam = new THREE.Mesh(new THREE.BoxGeometry(1.5, th, 1.5), frameMat);
            beam.position.set(side * (tw/2 - 1), th/2, 0);
            frameGroup.add(beam);
        });

        // Viga superior con PANEL LED BLANCO
        const topBeam = new THREE.Mesh(new THREE.BoxGeometry(tw, 1.5, 1.5), frameMat);
        topBeam.position.set(0, th - 1, 0);
        frameGroup.add(topBeam);

        // El Panel LED (Añade mucha luz visual)
        const ledPanel = new THREE.Mesh(
            new THREE.PlaneGeometry(tw * 0.4, 1.2),
            new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        ledPanel.rotation.x = Math.PI / 2;
        ledPanel.position.set(0, th - 1.8, 0);
        frameGroup.add(ledPanel);

        // Luz real que emite cada panel
        const pL = new THREE.PointLight(0xffffff, 0.8, 40);
        pL.position.set(0, th - 3, 0);
        frameGroup.add(pL);

        frameGroup.position.z = z;
        addEnv(frameGroup);

        // Marcadores de metros con luz roja
        if (z % 50 === 0 && z !== 0) {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.width = 256; canvas.height = 128;
            ctx.fillStyle = "#ff3333"; ctx.font = "bold 90px Arial";
            ctx.textAlign = "center";
            ctx.fillText(`${Math.abs(z)}M`, 128, 90);
            const tex = new THREE.CanvasTexture(canvas);
            const label = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshBasicMaterial({ map:tex, transparent:true }));
            label.position.set(-tw/2 + 4, 8, z);
            label.rotation.y = 0.3;
            addEnv(label);
        }
    }

    // 4. PLATAFORMAS FLOTANTES (Con base iluminada)
    for (let i = 0; i < 22; i++) {
        const px = (Math.random() - 0.5) * (tw - 10);
        const py = 1.5 + Math.random() * 15;
        const pz = -40 - (Math.random() * 160);

        const platGroup = new THREE.Group();
        const base = new THREE.Mesh(
            new THREE.CylinderGeometry(3, 3.5, 0.6, 6),
            new THREE.MeshStandardMaterial({ color: 0x202025 })
        );
        platGroup.add(base);

        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(3.1, 0.15, 8, 24),
            new THREE.MeshBasicMaterial({ color: 0xff0000 })
        );
        ring.rotation.x = Math.PI/2;
        ring.position.y = -0.3;
        platGroup.add(ring);

        platGroup.position.set(px, py, pz);
        addEnv(platGroup);
        sniperSpots.push({ x: px, y: py + 1.5, z: pz });

        // Luz de la diana (Un poco más fuerte para verla bien)
        const targetLight = new THREE.PointLight(0xff4444, 1.2, 18);
        targetLight.position.set(px, py + 2.5, pz);
        addEnv(targetLight);
    }

    // 5. ILUMINACIÓN GLOBAL REFORZADA
    // Luz ambiental (Ahora mucho más alta para ver las paredes)
    addEnv(new THREE.AmbientLight(0xffffff, 0.25));
    
    // Luz Direccional desde arriba para dar volumen
    const sun = new THREE.DirectionalLight(0xffffff, 0.5);
    sun.position.set(0, 50, -50);
    addEnv(sun);

    // Fondo final: Un gran panel rojo suave
    const endWall = new THREE.Mesh(
        new THREE.PlaneGeometry(tw * 2, th * 2),
        new THREE.MeshStandardMaterial({ color: 0x110000 })
    );
    endWall.position.z = -tl - 10;
    endWall.position.y = th/2;
    addEnv(endWall);
}
currentSensitivity = BASE_SENSITIVITY;
init();
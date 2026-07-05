// --- Scene Setup ---
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

// Camera
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 6, 22);

// Renderer
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setClearColor(0x000000, 0); 
container.appendChild(renderer.domElement);

// Controls
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.maxPolarAngle = Math.PI / 2 + 0.2; 

// --- Lighting ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffe5ec, 1.5);
directionalLight.position.set(15, 25, 10);
scene.add(directionalLight);

// --- Master Bouquet Group ---
const bouquet = new THREE.Group();
scene.add(bouquet);

// --- Procedural Flower Generator Functions ---
function createPetalGeometry(type) {
    const geometry = new THREE.ParametricGeometry((u, v, target) => {
        let r, x, y, z;
        
        if (type === 'rose') {
            r = v * 2.0; 
            const theta = u * Math.PI * 2 * 4; 
            x = r * Math.cos(theta) * (1 - v * 0.15);
            z = r * Math.sin(theta) * (1 - v * 0.15);
            y = Math.pow(v, 2) * 1.8 + Math.sin(r * 4) * 0.15;
        } else if (type === 'lily') {
            r = v * 2.8;
            const theta = u * Math.PI * 2;
            const petalFactor = Math.sin(theta * 3); 
            x = r * Math.cos(theta) * (0.3 + 0.7 * Math.abs(petalFactor));
            z = r * Math.sin(theta) * (0.3 + 0.7 * Math.abs(petalFactor));
            y = v * 2.8 - Math.pow(r, 2) * 0.12;
        } else { // Sunflower
            r = v * 3.0; // Slightly reduced radius to handle spacing cleanly
            const theta = u * Math.PI * 2;
            const petalFactor = Math.abs(Math.sin(theta * 12)); 
            x = r * Math.cos(theta) * (0.8 + 0.2 * petalFactor);
            z = r * Math.sin(theta) * (0.8 + 0.2 * petalFactor);
            y = v * 0.3;
        }
        
        target.set(x, y, z);
    }, 40, 40);
    
    return geometry;
}

function createFlower(type, colorHex) {
    const flowerGroup = new THREE.Group();

    const petalMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.5,
        metalness: 0.1,
        side: THREE.DoubleSide
    });
    const petalsGeo = createPetalGeometry(type);
    const petalsMesh = new THREE.Mesh(petalsGeo, petalMat);
    flowerGroup.add(petalsMesh);

    let centerGeo, centerMat;
    if (type === 'sunflower') {
        centerGeo = new THREE.CylinderGeometry(0.9, 0.9, 0.4, 24);
        centerMat = new THREE.MeshStandardMaterial({ color: 0x3d2314, roughness: 0.9 });
    } else {
        centerGeo = new THREE.SphereGeometry(0.35, 16, 16);
        centerGeo.scale(1, 1.4, 1);
        centerMat = new THREE.MeshStandardMaterial({ color: 0xffd700, roughness: 0.5 });
    }
    const center = new THREE.Mesh(centerGeo, centerMat);
    center.position.y = 0.1;
    flowerGroup.add(center);

    const stemLength = 15;
    const stemGeo = new THREE.CylinderGeometry(0.1, 0.1, stemLength, 12);
    stemGeo.translate(0, -stemLength / 2, 0); 
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x2d4a34, roughness: 0.8 });
    const stem = new THREE.Mesh(stemGeo, stemMat);
    flowerGroup.add(stem);

    // Orient flower heads to look forward out of their transformation matrices
    flowerGroup.children.forEach(child => {
        child.rotation.x = Math.PI / 2;
    });

    return flowerGroup;
}

// --- Assemble the Bouquet with Collision Avoidance ---
const flowerTypes = ['rose', 'lily', 'sunflower'];
const colors = [0xff3b60, 0xff9ebb, 0xffffff, 0xffca3a, 0xdeaaff];
const totalFlowers = 24; // Balanced number to keep the bouquet full but spaced out
const placedFlowers = [];
const MIN_DISTANCE = 3.8; // Safety buffer zone radius around each flower center

for (let i = 0; i < totalFlowers; i++) {
    const type = flowerTypes[i % flowerTypes.length];
    const color = colors[Math.floor(Math.random() * colors.length)];
    const flower = createFlower(type, color);

    // Generate initial spiral positioning coordinates
    const phi = Math.acos(-1 + (2 * i) / totalFlowers); 
    const theta = Math.sqrt(totalFlowers * Math.PI) * phi;

    let radius = 5.0; 
    let x = radius * Math.sin(phi) * Math.cos(theta);
    let z = radius * Math.sin(phi) * Math.sin(theta);
    let y = 5 - (Math.sqrt(x*x + z*z) * 0.55);

    // COLLISION CHECK: Push the flower outward dynamically if it hits a neighbor
    let attempts = 0;
    let colliding = true;

    while (colliding && attempts < 30) {
        colliding = false;
        for (let j = 0; j < placedFlowers.length; j++) {
            const other = placedFlowers[j];
            const dist = Math.sqrt(
                Math.pow(x - other.x, 2) + 
                Math.pow(y - other.y, 2) + 
                Math.pow(z - other.z, 2)
            );

            if (dist < MIN_DISTANCE) {
                colliding = true;
                // Push further out along its directional path to relieve crowding
                radius += 0.5;
                x = radius * Math.sin(phi) * Math.cos(theta);
                z = radius * Math.sin(phi) * Math.sin(theta);
                y = 5 - (Math.sqrt(x*x + z*z) * 0.55);
                break;
            }
        }
        attempts++;
    }

    flower.position.set(x, y, z);

    // Save tracking positions for the collision grid
    placedFlowers.push({ x: x, y: y, z: z });

    // Lock dynamic tilt away from center bouquet axis
    const target = new THREE.Vector3(x * 1.6, y + 5, z * 1.6);
    flower.lookAt(target);

    bouquet.add(flower);
}

bouquet.position.y = -4.5;

// --- WebGL Backup Sakura Particle System ---
const petalCount = 100;
const particleGeo = new THREE.BoxGeometry(0.2, 0.3, 0.05);
const particleMat = new THREE.MeshStandardMaterial({
    color: 0xffb3c1,
    side: THREE.DoubleSide,
    roughness: 0.6
});
const particles = new THREE.Group();

for (let i = 0; i < petalCount; i++) {
    const mesh = new THREE.Mesh(particleGeo, particleMat);
    mesh.position.set(
        (Math.random() - 0.5) * 30,
        Math.random() * 20 - 5,
        (Math.random() - 0.5) * 30
    );
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
    mesh.userData = {
        speedY: 0.03 + Math.random() * 0.04,
        speedX: (Math.random() - 0.5) * 0.02,
        rotSpeed: Math.random() * 0.02
    };
    particles.add(mesh);
}
scene.add(particles);

// --- Animation Render Loop ---
function animate() {
    requestAnimationFrame(animate);

    bouquet.rotation.y += 0.003;
    
    const time = Date.now() * 0.001;
    bouquet.children.forEach((fl, idx) => {
        fl.rotation.z += Math.sin(time + idx) * 0.0008;
    });

    particles.children.forEach(p => {
        p.position.y -= p.userData.speedY;
        p.position.x += p.userData.speedX;
        p.rotation.x += p.userData.rotSpeed;
        p.rotation.y += p.userData.rotSpeed;

        if (p.position.y < -10) {
            p.position.y = 15;
            p.position.x = (Math.random() - 0.5) * 30;
        }
    });

    controls.update();
    renderer.render(scene, camera);
}

animate();

// --- Responsive Canvas Resizing ---
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
// This prevents mobile devices from over-rendering pixels and lagging
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
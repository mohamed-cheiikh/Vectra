/**
 * SignCoach MR — Visualiseur 3D Réaliste de Main ASL (FSP Realistic Hand)
 * Intégration du modèle 3D haute fidélité (hand_animated_v6.glb) issu du projet FSP
 * avec textures PBR (diffuse, normales, rugosité), 421 animations ASL, éclairage studio
 * et contrôle orbital interactif (rotation 360° pour apprentissage sous tous les angles).
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export class StudyHand3DViewer {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.clock = new THREE.Clock();
    this.mixer = null;
    this.clips = [];
    this.handMesh = null;
    this.currentAction = null;
    this.currentLetter = null;
    this.isLoaded = false;
    this.isLoading = false;
    this.animFrameId = null;

    this.onLoadCallbacks = [];
  }

  async init() {
    if (this.isLoaded || this.isLoading) return;
    this.isLoading = true;

    const width = this.canvas.clientWidth || 320;
    const height = this.canvas.clientHeight || 320;

    // 1. Scène Three.js
    this.scene = new THREE.Scene();

    // 2. Caméra Perspective centrée sur la main (dézoomée pour cadrer toute la main et les doigts)
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 50);
    this.camera.position.set(0, 0.0, 5.8);

    // 3. Rendu WebGL haute qualité
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    // 4. Éclairage Studio Réaliste (Key, Fill, Rim Light)
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    this.scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
    keyLight.position.set(3, 4, 4);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.8);
    fillLight.position.set(-3, 1, 2);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rimLight.position.set(0, -3, -2);
    this.scene.add(rimLight);

    // 5. Contrôles Orbitaux (Rotation 3D libre par l'utilisateur)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.target.set(0, -0.20, 0);
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 10.0;
    this.controls.minPolarAngle = Math.PI / 6;
    this.controls.maxPolarAngle = (5 * Math.PI) / 6;

    // 6. Chargement des textures PBR et du modèle GLB
    await this._loadHandModel();

    // 7. Lancement de la boucle de rendu
    this._startRenderLoop();

    // Écouteur de redimensionnement
    window.addEventListener('resize', () => this.onResize());
  }

  async _loadHandModel() {
    return new Promise((resolve) => {
      const textureLoader = new THREE.TextureLoader();

      // Textures issues du repo FSP
      const diffuse = textureLoader.load('./textures/diffuse.jpg', (tex) => {
        tex.flipY = false;
        tex.colorSpace = THREE.SRGBColorSpace;
      });

      const normals = textureLoader.load('./textures/normals_inverse_1k.png', (tex) => {
        tex.flipY = false;
      });

      const roughness = textureLoader.load('./textures/roughness.jpg', (tex) => {
        tex.flipY = false;
      });

      const gltfLoader = new GLTFLoader();
      gltfLoader.load(
        './models/hand_animated_v6.glb',
        (gltf) => {
          this.handMesh = gltf.scene;

          // Matériau réaliste PBR peau humaine
          const skinMaterial = new THREE.MeshStandardMaterial({
            map: diffuse,
            normalMap: normals,
            normalScale: new THREE.Vector2(0.9, 0.9),
            roughnessMap: roughness,
            roughness: 0.72,
            metalness: 0.04
          });

          this.handMesh.traverse((child) => {
            if (child.isMesh) {
              child.material = skinMaterial;
              child.castShadow = true;
              child.receiveShadow = true;
            }
          });

          // Ajustement de position et échelle pour cadrer harmonieusement la main et tous les doigts (abaissée pour laisser un dégagement supérieur franc)
          this.handMesh.position.set(0, -1.55, 0);
          this.handMesh.scale.set(0.85, 0.85, 0.85);
          this.scene.add(this.handMesh);

          // Préparation des animations
          this.mixer = new THREE.AnimationMixer(this.handMesh);
          this.clips = gltf.animations || [];
          console.log(`[StudyHand3D] Modèle FSP chargé avec succès (${this.clips.length} animations ASL).`);

          this.isLoaded = true;
          this.isLoading = false;

          // Exécuter les callbacks en attente
          this.onLoadCallbacks.forEach((cb) => cb());
          this.onLoadCallbacks = [];

          resolve();
        },
        undefined,
        (err) => {
          console.error('[StudyHand3D] Erreur lors du chargement de hand_animated_v6.glb :', err);
          this.isLoading = false;
          resolve();
        }
      );
    });
  }

  _startRenderLoop() {
    const animate = () => {
      this.animFrameId = requestAnimationFrame(animate);

      const delta = this.clock.getDelta();

      if (this.mixer) {
        this.mixer.update(delta);
      }

      if (this.controls) {
        this.controls.update();
      }

      if (this.renderer && this.scene && this.camera) {
        this.renderer.render(this.scene, this.camera);
      }
    };
    animate();
  }

  /**
   * Joue la pose dactylologique 3D pour la lettre spécifiée (A-Z)
   * avec fondu croisé réaliste (cross-fade).
   */
  setLetterPose(letter) {
    if (!letter) return;
    const l = letter.toLowerCase();
    this.currentLetter = letter.toUpperCase();

    if (!this.isLoaded) {
      this.onLoadCallbacks.push(() => this.setLetterPose(letter));
      return;
    }

    if (!this.mixer || this.clips.length === 0) return;

    // Recherche de l'animation correspondante : ex 'a_hand', 'b_hand', etc.
    const targetClipName = `${l}_hand`;
    let targetClip = THREE.AnimationClip.findByName(this.clips, targetClipName);

    // Si non trouvé directement, chercher clip contenant la lettre
    if (!targetClip) {
      targetClip = this.clips.find((c) => c.name === targetClipName || c.name.startsWith(`${l}_`));
    }

    if (!targetClip) {
      console.warn(`[StudyHand3D] Aucun clip trouvé pour la lettre ${letter}`);
      return;
    }

    const nextAction = this.mixer.clipAction(targetClip);

    // Pour les signes dynamiques comme J et Z, on boucle le mouvement
    const isDynamicLetter = (l === 'j' || l === 'z');

    if (isDynamicLetter) {
      nextAction.setLoop(THREE.LoopRepeat, Infinity);
      nextAction.clampWhenFinished = false;
    } else {
      // Pour les lettres statiques, on fige sur la dernière image de la pose
      nextAction.setLoop(THREE.LoopOnce, 1);
      nextAction.clampWhenFinished = true;
    }

    if (this.currentAction && this.currentAction !== nextAction) {
      // Fondu croisé fluide de 0.28 seconde entre les poses
      nextAction.reset();
      nextAction.crossFadeFrom(this.currentAction, 0.28, true);
      nextAction.play();
    } else {
      nextAction.reset().play();
    }

    this.currentAction = nextAction;
  }

  /**
   * Réinitialise la vue de la caméra (Face, Profil, Dessus)
   */
  setViewAngle(angle = 'front') {
    if (!this.controls || !this.camera) return;

    if (angle === 'front') {
      this.camera.position.set(0, 0.0, 5.8);
      this.controls.target.set(0, -0.20, 0);
    } else if (angle === 'side') {
      this.camera.position.set(5.5, 0.0, 1.5);
      this.controls.target.set(0, -0.20, 0);
    } else if (angle === 'top') {
      this.camera.position.set(0, 5.5, 1.2);
      this.controls.target.set(0, -0.20, 0);
    }
    this.controls.update();
  }

  onResize() {
    if (!this.canvas || !this.renderer || !this.camera) return;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (width > 0 && height > 0) {
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height, false);
    }
  }

  dispose() {
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
    }
    if (this.renderer) {
      this.renderer.dispose();
    }
    if (this.controls) {
      this.controls.dispose();
    }
  }
}

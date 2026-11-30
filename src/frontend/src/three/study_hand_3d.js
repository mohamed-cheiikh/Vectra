/**
 * SignCoach MR — Visualiseur 3D Réaliste de Main ASL (FSP Realistic Hand)
 * Intégration du modèle 3D haute fidélité (hand_animated_v6.glb) avec textures PBR,
 * 421 animations ASL, ResizeObserver automatique et protection React StrictMode.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { HANDSHAPE_3D_FALLBACK } from '../data/constants.js';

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
    this._disposed = false;
    this.animFrameId = null;
    this._resizeObserver = null;
    this._onWindowResize = () => this.onResize();

    this.onLoadCallbacks = [];
  }

  async init() {
    if (this.isLoaded || this.isLoading || this._disposed) return;
    this.isLoading = true;

    const width = this.canvas.clientWidth || 280;
    const height = this.canvas.clientHeight || 260;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 50);
    this.camera.position.set(0, 0.0, 5.8);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    // Éclairage Studio Réaliste
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.9));

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
    keyLight.position.set(3, 4, 4);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    fillLight.position.set(-3, 1, 2);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.0);
    rimLight.position.set(0, -3, -2);
    this.scene.add(rimLight);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.target.set(0, -0.20, 0);
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 10.0;
    this.controls.minPolarAngle = Math.PI / 6;
    this.controls.maxPolarAngle = (5 * Math.PI) / 6;

    await this._loadHandModel();

    if (this._disposed) return;

    this.onResize();
    this._startRenderLoop();

    window.addEventListener('resize', this._onWindowResize);
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this._resizeObserver = new ResizeObserver(() => this.onResize());
      this._resizeObserver.observe(this.canvas.parentElement);
    }
  }

  async _loadHandModel() {
    return new Promise((resolve) => {
      const textureLoader = new THREE.TextureLoader();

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
          if (this._disposed || !this.scene) {
            this.isLoading = false;
            resolve();
            return;
          }

          this.handMesh = gltf.scene;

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

          this.handMesh.position.set(0, -1.55, 0);
          this.handMesh.scale.set(0.85, 0.85, 0.85);
          this.scene.add(this.handMesh);

          this.mixer = new THREE.AnimationMixer(this.handMesh);
          this.clips = gltf.animations || [];

          this.isLoaded = true;
          this.isLoading = false;

          this.onLoadCallbacks.forEach((cb) => cb());
          this.onLoadCallbacks = [];

          resolve();
        },
        undefined,
        (err) => {
          console.error('[StudyHand3D] Erreur chargement hand_animated_v6.glb :', err);
          this.isLoading = false;
          resolve();
        }
      );
    });
  }

  _startRenderLoop() {
    const animate = () => {
      if (this._disposed) return;
      this.animFrameId = requestAnimationFrame(animate);

      const delta = this.clock.getDelta();
      if (this.mixer) this.mixer.update(delta);
      if (this.controls) this.controls.update();
      if (this.renderer && this.scene && this.camera) {
        this.renderer.render(this.scene, this.camera);
      }
    };
    animate();
  }

  setLetterPose(letter) {
    if (!letter || this._disposed) return;
    // Formes de main sans animation dans le GLB (ILY, 5) : forme de lettre la plus proche.
    letter = HANDSHAPE_3D_FALLBACK[String(letter).toUpperCase()] || letter;
    const l = letter.toLowerCase();
    this.currentLetter = letter.toUpperCase();

    if (!this.isLoaded) {
      this.onLoadCallbacks.push(() => this.setLetterPose(letter));
      return;
    }

    if (!this.mixer || this.clips.length === 0) return;

    const targetClipName = `${l}_hand`;
    let targetClip = THREE.AnimationClip.findByName(this.clips, targetClipName);
    if (!targetClip) {
      targetClip = this.clips.find((c) => c.name === targetClipName || c.name.startsWith(`${l}_`));
    }
    if (!targetClip) return;

    const nextAction = this.mixer.clipAction(targetClip);
    const isDynamicLetter = (l === 'j' || l === 'z');

    if (isDynamicLetter) {
      nextAction.setLoop(THREE.LoopRepeat, Infinity);
      nextAction.clampWhenFinished = false;
    } else {
      nextAction.setLoop(THREE.LoopOnce, 1);
      nextAction.clampWhenFinished = true;
    }

    if (this.currentAction && this.currentAction !== nextAction) {
      nextAction.reset();
      nextAction.crossFadeFrom(this.currentAction, 0.28, true);
      nextAction.play();
    } else {
      nextAction.reset().play();
    }

    this.currentAction = nextAction;
  }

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
    if (this._disposed || !this.canvas || !this.renderer || !this.camera) return;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (width > 0 && height > 0) {
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height, false);
    }
  }

  dispose() {
    this._disposed = true;
    this.onLoadCallbacks = [];
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    window.removeEventListener('resize', this._onWindowResize);
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    if (this.controls) {
      this.controls.dispose();
      this.controls = null;
    }
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }
    // Libère géométries, matériaux et textures du GLB (sinon fuite GPU à chaque changement de vue)
    if (this.scene) {
      this.scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
        mats.forEach((m) => {
          Object.values(m).forEach((v) => { if (v && v.isTexture) v.dispose(); });
          m.dispose();
        });
      });
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    this.scene = null;
    this.camera = null;
  }
}

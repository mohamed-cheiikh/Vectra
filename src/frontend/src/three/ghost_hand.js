/**
 * SignCoach MR — Moteur 3D Three.js de Réalité Mixte (Squelette Colorimétrique & Guide)
 * Rendu 100% pixel-perfect superposé sur la main de l'utilisateur :
 * - Indépendant du devicePixelRatio (Windows 125%/150% et Retina)
 * - Coloration phalangienne dynamique (Vert = conforme, Rouge = à corriger, Bleu = paume)
 * - Zéro allocation mémoire par frame
 */

import * as THREE from 'three';

const HAND_CONNECTIONS = [
  // Paume
  [0, 1], [1, 2], [2, 5], [5, 9], [9, 13], [13, 17], [17, 0],
  // Pouce
  [2, 3], [3, 4],
  // Index
  [5, 6], [6, 7], [7, 8],
  // Majeur
  [9, 10], [10, 11], [11, 12],
  // Annulaire
  [13, 14], [14, 15], [15, 16],
  // Auriculaire
  [17, 18], [18, 19], [19, 20]
];

// Couleurs contrastées (accessibles daltonisme)
const COLORS = {
  match: new THREE.Color(0x22c55e),        // Vert émeraude (doigt conforme)
  mismatch: new THREE.Color(0xef4444),     // Rouge vif (doigt à corriger)
  neutral: new THREE.Color(0x3b82f6),      // Bleu minimaliste (paume)
  boneMatch: new THREE.Color(0x4ade80),    // Vert clair
  boneMismatch: new THREE.Color(0xf87171), // Rouge clair
  ghostJoint: new THREE.Color(0x94a3b8),   // Guide cible discret
  ghostBone: new THREE.Color(0x64748b)
};

const UP_AXIS = new THREE.Vector3(0, 1, 0);

export class GhostHandScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = null;
    this.camera = null;
    this.renderer = null;

    this.logicalWidth = 640;
    this.logicalHeight = 480;

    this.ghostGroup = new THREE.Group();
    this.userGroup = new THREE.Group();
    this.userGroup2 = new THREE.Group();

    this.ghostJointMeshes = [];
    this.ghostBoneMeshes = [];
    this.userJointMeshes = [];
    this.userBoneMeshes = [];
    this.userJointMeshes2 = [];
    this.userBoneMeshes2 = [];

    // Vecteurs temporaires pré-alloués (zéro GC par frame)
    this._tmpDir = new THREE.Vector3();
    this._tmpMid = new THREE.Vector3();

    this.smoothPos = { x: 0, y: 0, scale: 100, angle: 0, initialized: false };
    this.smoothUser1 = Array.from({ length: 21 }, () => ({ x: 0, y: 0, initialized: false }));
    this.smoothUser2 = Array.from({ length: 21 }, () => ({ x: 0, y: 0, initialized: false }));

    this.fingerMatches = {
      thumb: true,
      index: true,
      middle: true,
      ring: true,
      pinky: true
    };

    this.canonicalPoses = {};
    this.currentPose = null;

    this.init();
  }

  init() {
    this.scene = new THREE.Scene();

    const width = this.canvas.width || 640;
    const height = this.canvas.height || 480;
    this.logicalWidth = width;
    this.logicalHeight = height;

    // Caméra orthographique pixel-perfect : 1 unité Three.js = 1 pixel logique vidéo
    this.camera = new THREE.OrthographicCamera(
      -width / 2,
      width / 2,
      height / 2,
      -height / 2,
      -1000,
      1000
    );
    this.camera.position.set(0, 0, 200);
    this.camera.lookAt(0, 0, 0);

    this.scene.add(new THREE.AmbientLight(0xffffff, 1.0));

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);

    this.buildSkeletons();
    this.scene.add(this.ghostGroup);
    this.scene.add(this.userGroup);
    this.scene.add(this.userGroup2);
  }

  buildSkeletons() {
    // 1. Fantôme Cible optionnel (silhouette discrète)
    const ghostJointGeo = new THREE.SphereGeometry(3.2, 10, 10);
    const ghostBoneGeo = new THREE.CylinderGeometry(1.2, 1.2, 1, 6);

    for (let i = 0; i < 21; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: COLORS.ghostJoint,
        transparent: true,
        opacity: 0.40
      });
      const mesh = new THREE.Mesh(ghostJointGeo, mat);
      mesh.visible = false;
      this.ghostJointMeshes.push(mesh);
      this.ghostGroup.add(mesh);
    }

    for (let k = 0; k < HAND_CONNECTIONS.length; k++) {
      const boneMat = new THREE.MeshBasicMaterial({
        color: COLORS.ghostBone,
        transparent: true,
        opacity: 0.30
      });
      const boneMesh = new THREE.Mesh(ghostBoneGeo, boneMat);
      boneMesh.visible = false;
      this.ghostBoneMeshes.push(boneMesh);
      this.ghostGroup.add(boneMesh);
    }

    // 2. Squelette MR sur la main réelle (coloré par conformité de chaque doigt)
    const userJointGeo = new THREE.SphereGeometry(3.8, 12, 12);
    const userBoneGeo = new THREE.CylinderGeometry(1.5, 1.5, 1, 6);

    for (let i = 0; i < 21; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: COLORS.neutral,
        transparent: true,
        opacity: 0.90
      });
      const mesh = new THREE.Mesh(userJointGeo, mat);
      mesh.visible = false;
      this.userJointMeshes.push(mesh);
      this.userGroup.add(mesh);
    }

    for (let k = 0; k < HAND_CONNECTIONS.length; k++) {
      const userBoneMat = new THREE.MeshBasicMaterial({
        color: COLORS.neutral,
        transparent: true,
        opacity: 0.72
      });
      const userBoneMesh = new THREE.Mesh(userBoneGeo, userBoneMat);
      userBoneMesh.visible = false;
      this.userBoneMeshes.push(userBoneMesh);
      this.userGroup.add(userBoneMesh);
    }

    // 3. Deuxième Main Utilisateur
    for (let i = 0; i < 21; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: COLORS.neutral,
        transparent: true,
        opacity: 0.85
      });
      const mesh = new THREE.Mesh(userJointGeo, mat);
      mesh.visible = false;
      this.userJointMeshes2.push(mesh);
      this.userGroup2.add(mesh);
    }

    for (let k = 0; k < HAND_CONNECTIONS.length; k++) {
      const userBoneMat2 = new THREE.MeshBasicMaterial({
        color: COLORS.neutral,
        transparent: true,
        opacity: 0.65
      });
      const userBoneMesh2 = new THREE.Mesh(userBoneGeo, userBoneMat2);
      userBoneMesh2.visible = false;
      this.userBoneMeshes2.push(userBoneMesh2);
      this.userGroup2.add(userBoneMesh2);
    }
  }

  hideAll() {
    this._hideHandGroup(this.ghostJointMeshes, this.ghostBoneMeshes, null);
    this._hideHandGroup(this.userJointMeshes, this.userBoneMeshes, this.smoothUser1);
    this._hideHandGroup(this.userJointMeshes2, this.userBoneMeshes2, this.smoothUser2);
    this.smoothPos.initialized = false;
    if (this.renderer && this.scene && this.camera) {
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);
    }
  }

  async loadCanonicalPoses(url = './models/canonical_hands.json') {
    try {
      const res = await fetch(url);
      this.canonicalPoses = await res.json();
      return true;
    } catch (err) {
      console.warn('[GhostHand] Impossible de charger canonical_hands.json :', err);
      return false;
    }
  }

  setPoseByLetter(letter) {
    if (!letter) return;
    if (this.canonicalPoses[letter]) {
      this.currentPose = this.canonicalPoses[letter];
    }
  }

  /**
   * Superposition pixel-perfect utilisant strictement la résolution logique de la vidéo
   * (évite tout décalage lié au devicePixelRatio sur écrans Windows 125%/150% ou Retina).
   */
  updateSuperimposed(targetCoords42, userLandmarks, videoWidth, videoHeight, userLandmarks2 = null, options = {}) {
    if (!userLandmarks || userLandmarks.length !== 21) {
      this.hideAll();
      return { flipX: 1 };
    }

    const w = this.logicalWidth || videoWidth || 640;
    const h = this.logicalHeight || videoHeight || 480;

    // Si la vidéo a changé de dimensions, recaler la caméra orthographique exactement
    if (videoWidth && videoHeight && (videoWidth !== this.logicalWidth || videoHeight !== this.logicalHeight)) {
      this.resize(videoWidth, videoHeight);
    }

    const showUser = options.showUserSkeleton !== false;
    const showGhost = options.showGhost === true && Boolean(targetCoords42 && targetCoords42.length >= 42);

    if (options.fingerMatches) {
      this.fingerMatches = { ...options.fingerMatches };
    }

    const flipX = (userLandmarks[17].x >= userLandmarks[2].x) ? 1 : -1;

    // 1. Squelette MR pixel-perfect sur la main réelle de l'utilisateur (avec couleurs vert/rouge par doigt)
    if (showUser) {
      for (let i = 0; i < 21; i++) {
        const targetUx = userLandmarks[i].x * w - w / 2;
        const targetUy = h / 2 - userLandmarks[i].y * h;
        const sm = this.smoothUser1[i];
        if (!sm.initialized) {
          sm.x = targetUx;
          sm.y = targetUy;
          sm.initialized = true;
        } else {
          const dist = Math.hypot(targetUx - sm.x, targetUy - sm.y);
          // Tracking direct à 0.85..1.0 : zéro latence tout en stabilisant les micro-vibrations < 1.5px
          const alpha = dist > 40 ? 1.0 : (dist < 1.5 ? 0.65 : 0.94);
          sm.x += (targetUx - sm.x) * alpha;
          sm.y += (targetUy - sm.y) * alpha;
        }
        this.userJointMeshes[i].position.set(sm.x, sm.y, 10);
        this.userJointMeshes[i].visible = true;
        this.updateJointColor(this.userJointMeshes[i], i, true);
      }
      this.updateBoneLinks(this.userJointMeshes, this.userBoneMeshes, true);

      if (userLandmarks2 && userLandmarks2.length === 21) {
        for (let i = 0; i < 21; i++) {
          const targetUx2 = userLandmarks2[i].x * w - w / 2;
          const targetUy2 = h / 2 - userLandmarks2[i].y * h;
          const sm2 = this.smoothUser2[i];
          if (!sm2.initialized) {
            sm2.x = targetUx2;
            sm2.y = targetUy2;
            sm2.initialized = true;
          } else {
            const dist2 = Math.hypot(targetUx2 - sm2.x, targetUy2 - sm2.y);
            const alpha2 = dist2 > 40 ? 1.0 : (dist2 < 1.5 ? 0.65 : 0.94);
            sm2.x += (targetUx2 - sm2.x) * alpha2;
            sm2.y += (targetUy2 - sm2.y) * alpha2;
          }
          this.userJointMeshes2[i].position.set(sm2.x, sm2.y, 10);
          this.userJointMeshes2[i].visible = true;
          this.updateJointColor(this.userJointMeshes2[i], i, false);
        }
        this.updateBoneLinks(this.userJointMeshes2, this.userBoneMeshes2, false);
      } else {
        this._hideHandGroup(this.userJointMeshes2, this.userBoneMeshes2, this.smoothUser2);
      }
    } else {
      this._hideHandGroup(this.userJointMeshes, this.userBoneMeshes, this.smoothUser1);
      this._hideHandGroup(this.userJointMeshes2, this.userBoneMeshes2, this.smoothUser2);
    }

    // 2. Guide Fantôme Cible optionnel (aligné en chiralité et rotation)
    if (showGhost) {
      const wristPx = userLandmarks[0].x * w;
      const wristPy = userLandmarks[0].y * h;
      const mcpPx = userLandmarks[9].x * w;
      const mcpPy = userLandmarks[9].y * h;

      const userPalmLen = Math.hypot(mcpPx - wristPx, mcpPy - wristPy) || 80;
      const userAngle = Math.atan2(mcpPy - wristPy, mcpPx - wristPx);

      const canonSign = (targetCoords42[17 * 2] >= targetCoords42[2 * 2]) ? 1 : -1;
      const effectiveFlip = flipX * canonSign;

      const tx9 = targetCoords42[9 * 2] * effectiveFlip;
      const ty9 = targetCoords42[9 * 2 + 1];
      const canonPalmLen = Math.hypot(tx9, ty9) || 0.6;
      const canonAngle = Math.atan2(ty9, tx9);

      const targetScale = userPalmLen / canonPalmLen;
      const deltaAngle = userAngle - canonAngle;

      if (!this.smoothPos.initialized) {
        this.smoothPos.x = wristPx;
        this.smoothPos.y = wristPy;
        this.smoothPos.scale = targetScale;
        this.smoothPos.angle = deltaAngle;
        this.smoothPos.initialized = true;
      } else {
        const factor = 0.94;
        this.smoothPos.x += (wristPx - this.smoothPos.x) * factor;
        this.smoothPos.y += (wristPy - this.smoothPos.y) * factor;
        this.smoothPos.scale += (targetScale - this.smoothPos.scale) * factor;
        let diffAngle = deltaAngle - this.smoothPos.angle;
        while (diffAngle < -Math.PI) diffAngle += Math.PI * 2;
        while (diffAngle > Math.PI) diffAngle -= Math.PI * 2;
        this.smoothPos.angle += diffAngle * factor;
      }

      const cosA = Math.cos(this.smoothPos.angle);
      const sinA = Math.sin(this.smoothPos.angle);

      for (let i = 0; i < 21; i++) {
        const txi = (targetCoords42[i * 2] || 0) * effectiveFlip;
        const tyi = (targetCoords42[i * 2 + 1] || 0);
        const rx = (txi * cosA - tyi * sinA) * this.smoothPos.scale;
        const ry = (txi * sinA + tyi * cosA) * this.smoothPos.scale;

        const gpx = this.smoothPos.x + rx;
        const gpy = this.smoothPos.y + ry;
        this.ghostJointMeshes[i].position.set(gpx - w / 2, h / 2 - gpy, 5);
        this.ghostJointMeshes[i].visible = true;
      }
      this.updateBoneLinks(this.ghostJointMeshes, this.ghostBoneMeshes, false);
    } else {
      this._hideHandGroup(this.ghostJointMeshes, this.ghostBoneMeshes, null);
    }

    return { flipX };
  }

  _hideHandGroup(joints, bones, smoothArr) {
    for (let i = 0; i < 21; i++) {
      if (joints[i]) joints[i].visible = false;
      if (smoothArr && smoothArr[i]) smoothArr[i].initialized = false;
    }
    for (let k = 0; k < HAND_CONNECTIONS.length; k++) {
      if (bones[k]) bones[k].visible = false;
    }
  }

  updateBoneLinks(joints, bones, applyColor = false) {
    for (let k = 0; k < HAND_CONNECTIONS.length; k++) {
      const [i, j] = HAND_CONNECTIONS[k];
      const p1 = joints[i].position;
      const p2 = joints[j].position;

      const bone = bones[k];
      const distance = p1.distanceTo(p2);
      if (distance < 0.1) {
        bone.visible = false;
        continue;
      }

      this._tmpMid.addVectors(p1, p2).multiplyScalar(0.5);
      bone.position.copy(this._tmpMid);
      bone.scale.set(1, distance, 1);
      this._tmpDir.subVectors(p2, p1).normalize();
      bone.quaternion.setFromUnitVectors(UP_AXIS, this._tmpDir);
      bone.visible = true;

      if (applyColor && bone.material) {
        const fingerKey = this.getFingerForJoint(j);
        if (fingerKey === 'palm') {
          bone.material.color.copy(COLORS.neutral);
        } else {
          const isMatched = this.fingerMatches[fingerKey];
          bone.material.color.copy(isMatched ? COLORS.boneMatch : COLORS.boneMismatch);
        }
      }
    }
  }

  getFingerForJoint(jointIndex) {
    if (jointIndex >= 1 && jointIndex <= 4) return 'thumb';
    if (jointIndex >= 5 && jointIndex <= 8) return 'index';
    if (jointIndex >= 9 && jointIndex <= 12) return 'middle';
    if (jointIndex >= 13 && jointIndex <= 16) return 'ring';
    if (jointIndex >= 17 && jointIndex <= 20) return 'pinky';
    return 'palm';
  }

  updateJointColor(mesh, jointIndex, applyMatchColor = true) {
    if (!mesh || !mesh.material) return;
    if (!applyMatchColor) {
      mesh.material.color.copy(COLORS.neutral);
      return;
    }
    const fingerKey = this.getFingerForJoint(jointIndex);
    if (fingerKey === 'palm') {
      mesh.material.color.copy(COLORS.neutral);
    } else {
      const isMatched = this.fingerMatches[fingerKey];
      mesh.material.color.copy(isMatched ? COLORS.match : COLORS.mismatch);
    }
  }

  render() {
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  resize(width, height) {
    if (!this.renderer || !this.camera || !width || !height) return;
    this.logicalWidth = width;
    this.logicalHeight = height;
    this.camera.left = -width / 2;
    this.camera.right = width / 2;
    this.camera.top = height / 2;
    this.camera.bottom = -height / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  dispose() {
    this.hideAll();
    if (this.scene) {
      this.scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
          else obj.material.dispose();
        }
      });
    }
    if (this.renderer) {
      this.renderer.dispose();
      if (typeof this.renderer.forceContextLoss === 'function') {
        this.renderer.forceContextLoss();
      }
      this.renderer.domElement = null;
    }
    this.scene = null;
    this.camera = null;
    this.renderer = null;
  }
}

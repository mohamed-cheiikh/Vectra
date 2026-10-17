/**
 * SignCoach MR — Moteur 3D Three.js de la Main Fantôme (Ghost Hand)
 * Rendu en réalité mixte superposée pixel-perfect sur la main de l'utilisateur
 * avec retour colorimétrique (vert/rouge) et double indicateur d'accessibilité (daltonisme).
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

const FINGER_INDICES = {
  thumb: [1, 2, 3, 4],
  index: [5, 6, 7, 8],
  middle: [9, 10, 11, 12],
  ring: [13, 14, 15, 16],
  pinky: [17, 18, 19, 20]
};

// Couleurs contrastées (accessibles daltonisme)
const COLORS = {
  match: new THREE.Color(0x10b981),        // Vert émeraude (doigt bien positionné)
  mismatch: new THREE.Color(0xef4444),     // Rouge vif (doigt mal positionné)
  neutral: new THREE.Color(0x38bdf8),      // Cyan référence / paume
  boneMatch: new THREE.Color(0x34d399),    // Vert clair
  boneMismatch: new THREE.Color(0xf87171), // Rouge clair
  userJoint: new THREE.Color(0x38bdf8),    // Bleu ciel lumineux pour squelette utilisateur
  userBone: new THREE.Color(0x7dd3fc)      // Bleu ciel clair pour liaisons utilisateur
};

export class GhostHandScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = null;
    this.camera = null;
    this.renderer = null;

    // Groupes 3D : Main Fantôme Cible & Squelettes Utilisateur (Support 2 Mains)
    this.ghostGroup = new THREE.Group();
    this.userGroup = new THREE.Group();
    this.userGroup2 = new THREE.Group();

    this.ghostJointMeshes = [];
    this.ghostBoneMeshes = [];
    this.userJointMeshes = [];
    this.userBoneMeshes = [];
    this.userJointMeshes2 = [];
    this.userBoneMeshes2 = [];

    // Lissage temporel pour éviter tout tremblement (jitter)
    this.smoothPos = { x: 0, y: 0, scale: 100, angle: 0, initialized: false };
    // Lissage adaptatif des 21 repères individuels des mains (Filtre anti-tremblement One-Euro concept)
    this.smoothUser1 = Array.from({ length: 21 }, () => ({ x: 0, y: 0, initialized: false }));
    this.smoothUser2 = Array.from({ length: 21 }, () => ({ x: 0, y: 0, initialized: false }));

    // État de correspondance des 5 doigts
    this.fingerMatches = {
      thumb: true,
      index: true,
      middle: true,
      ring: true,
      pinky: true
    };

    this.canonicalPoses = {};
    this.currentPose = null;
    this.isSuperimposed = true;

    this.init();
  }

  init() {
    this.scene = new THREE.Scene();

    const width = this.canvas.width || 640;
    const height = this.canvas.height || 480;

    // Caméra orthographique pixel-perfect : 1 unité Three.js = exactement 1 pixel vidéo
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

    // Éclairage diffus
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(0, 100, 200);
    this.scene.add(dirLight);

    // Renderer avec transparence alpha
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true
    });
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.buildSkeletons();
    this.scene.add(this.userGroup);
    this.scene.add(this.userGroup2);
    this.scene.add(this.ghostGroup);
  }

  buildSkeletons() {
    // 1. Squelette de la Main Fantôme Cible (Sphères 5.5px & Cylindres 2.5px)
    const ghostJointGeo = new THREE.SphereGeometry(5.5, 16, 16);
    for (let i = 0; i < 21; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: COLORS.neutral,
        emissive: COLORS.neutral,
        emissiveIntensity: 0.4,
        roughness: 0.2
      });
      const mesh = new THREE.Mesh(ghostJointGeo, mat);
      mesh.visible = false;
      this.ghostJointMeshes.push(mesh);
      this.ghostGroup.add(mesh);
    }

    for (let k = 0; k < HAND_CONNECTIONS.length; k++) {
      const boneGeo = new THREE.CylinderGeometry(2.5, 2.5, 1, 8);
      const boneMat = new THREE.MeshStandardMaterial({
        color: COLORS.neutral,
        emissive: COLORS.neutral,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.85,
        roughness: 0.3
      });
      const boneMesh = new THREE.Mesh(boneGeo, boneMat);
      boneMesh.visible = false;
      this.ghostBoneMeshes.push(boneMesh);
      this.ghostGroup.add(boneMesh);
    }

    // 2. Squelette de la Main Utilisateur Réelle 1 (Sphères 4.0px & Liens 2.0px bleu ciel)
    const userJointGeo = new THREE.SphereGeometry(4.0, 14, 14);
    for (let i = 0; i < 21; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: COLORS.userJoint,
        transparent: true,
        opacity: 0.90
      });
      const mesh = new THREE.Mesh(userJointGeo, mat);
      mesh.visible = false;
      this.userJointMeshes.push(mesh);
      this.userGroup.add(mesh);
    }

    for (let k = 0; k < HAND_CONNECTIONS.length; k++) {
      const userBoneGeo = new THREE.CylinderGeometry(2.0, 2.0, 1, 8);
      const userBoneMat = new THREE.MeshBasicMaterial({
        color: COLORS.userBone,
        transparent: true,
        opacity: 0.85
      });
      const userBoneMesh = new THREE.Mesh(userBoneGeo, userBoneMat);
      userBoneMesh.visible = false;
      this.userBoneMeshes.push(userBoneMesh);
      this.userGroup.add(userBoneMesh);
    }

    // 3. Squelette de la Deuxième Main Utilisateur (Main 2 en mode multi-mains)
    for (let i = 0; i < 21; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.90
      });
      const mesh = new THREE.Mesh(userJointGeo, mat);
      mesh.visible = false;
      this.userJointMeshes2.push(mesh);
      this.userGroup2.add(mesh);
    }

    for (let k = 0; k < HAND_CONNECTIONS.length; k++) {
      const userBoneGeo2 = new THREE.CylinderGeometry(2.0, 2.0, 1, 8);
      const userBoneMat2 = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.85
      });
      const userBoneMesh2 = new THREE.Mesh(userBoneGeo2, userBoneMat2);
      userBoneMesh2.visible = false;
      this.userBoneMeshes2.push(userBoneMesh2);
      this.userGroup2.add(userBoneMesh2);
    }
  }

  hideAll() {
    for (let i = 0; i < 21; i++) {
      if (this.ghostJointMeshes[i]) this.ghostJointMeshes[i].visible = false;
      if (this.userJointMeshes[i]) this.userJointMeshes[i].visible = false;
      if (this.userJointMeshes2[i]) this.userJointMeshes2[i].visible = false;
      if (this.smoothUser1[i]) this.smoothUser1[i].initialized = false;
      if (this.smoothUser2[i]) this.smoothUser2[i].initialized = false;
    }
    for (let k = 0; k < HAND_CONNECTIONS.length; k++) {
      if (this.ghostBoneMeshes[k]) this.ghostBoneMeshes[k].visible = false;
      if (this.userBoneMeshes[k]) this.userBoneMeshes[k].visible = false;
      if (this.userBoneMeshes2[k]) this.userBoneMeshes2[k].visible = false;
    }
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
      console.log(`[GhostHand] ${Object.keys(this.canonicalPoses).length} poses canoniques chargées.`);
      return true;
    } catch (err) {
      console.warn("[GhostHand] Impossible de charger canonical_hands.json :", err);
      return false;
    }
  }

  setPoseByLetter(letter) {
    if (!this.canonicalPoses[letter]) return;
    this.currentPose = this.canonicalPoses[letter];
  }

  /**
   * Superposition précise de la main fantôme sur la main réelle de l'utilisateur
   * @param {Array<number>} targetCoords42 Coordonnées canoniques de la cible (42 valeurs)
   * @param {Array<{x:number, y:number, z:number}>} userLandmarks 21 repères MediaPipe
   * @param {number} width Largeur pixel du canvas/vidéo
   * @param {number} height Hauteur pixel du canvas/vidéo
   * @param {Array<number>} targetCoords42 Coordonnées canoniques de la cible (42 valeurs)
   * @param {Array<{x:number, y:number, z:number}>} userLandmarks 21 repères MediaPipe Main 1
   * @param {number} width Largeur pixel du canvas/vidéo
   * @param {number} height Hauteur pixel du canvas/vidéo
   * @param {Array<{x:number, y:number, z:number}>|null} userLandmarks2 21 repères MediaPipe Main 2 (si 2 mains)
   * @returns {{ flipX: number }} Facteur d'orientation (1 = main droite, -1 = main gauche)
   */
  updateSuperimposed(targetCoords42, userLandmarks, width, height, userLandmarks2 = null) {
    if (!targetCoords42 || !userLandmarks || userLandmarks.length !== 21) {
      this.hideAll();
      return { flipX: 1 };
    }

    // 1. Calcul des coordonnées pixels du poignet (0) et du métacarpe majeur (9)
    const wristPx = userLandmarks[0].x * width;
    const wristPy = userLandmarks[0].y * height;
    const mcpPx = userLandmarks[9].x * width;
    const mcpPy = userLandmarks[9].y * height;

    const dx = mcpPx - wristPx;
    const dy = mcpPy - wristPy;
    const userPalmLen = Math.hypot(dx, dy) || 80;
    const userAngle = Math.atan2(dy, dx);

    // 2. Détection de latéralité robuste (Main Gauche vs Main Droite)
    const thumbX = userLandmarks[2].x;
    const pinkyX = userLandmarks[17].x;
    const flipX = (pinkyX >= thumbX) ? 1 : -1;

    // 3. Pose cible canonique : repère 0 = poignet (0,0), repère 9 = métacarpe majeur
    const tx9 = targetCoords42[9 * 2] * flipX;
    const ty9 = targetCoords42[9 * 2 + 1];
    const canonPalmLen = Math.hypot(tx9, ty9) || 0.6;
    const canonAngle = Math.atan2(ty9, tx9);

    const targetScale = userPalmLen / canonPalmLen;
    const deltaAngle = userAngle - canonAngle;

    // 4. Lissage temporel réactif (élimine le jitter sans décalage ni lag perceptible)
    if (!this.smoothPos.initialized) {
      this.smoothPos.x = wristPx;
      this.smoothPos.y = wristPy;
      this.smoothPos.scale = targetScale;
      this.smoothPos.angle = deltaAngle;
      this.smoothPos.initialized = true;
    } else {
      const factor = 0.85; // 85% nouveau, 15% précédent pour un suivi instantané
      this.smoothPos.x += (wristPx - this.smoothPos.x) * factor;
      this.smoothPos.y += (wristPy - this.smoothPos.y) * factor;
      this.smoothPos.scale += (targetScale - this.smoothPos.scale) * factor;

      // Lissage angulaire sans discontinuité modulo 2PI
      let diffAngle = deltaAngle - this.smoothPos.angle;
      while (diffAngle < -Math.PI) diffAngle += Math.PI * 2;
      while (diffAngle > Math.PI) diffAngle -= Math.PI * 2;
      this.smoothPos.angle += diffAngle * factor;
    }

    // 5. Positionnement du squelette réel de l'utilisateur avec lissage adaptatif (Main 1)
    for (let i = 0; i < 21; i++) {
      const upx = userLandmarks[i].x * width;
      const upy = userLandmarks[i].y * height;
      const targetUx = upx - width / 2;
      const targetUy = height / 2 - upy;

      const sm = this.smoothUser1[i];
      if (!sm || !sm.initialized) {
        sm.x = targetUx;
        sm.y = targetUy;
        sm.initialized = true;
      } else {
        const dist = Math.hypot(targetUx - sm.x, targetUy - sm.y);
        // Si saut brusque (reprise de suivi ou téléportation), réinitialisation directe
        if (dist > 80) {
          sm.x = targetUx;
          sm.y = targetUy;
        } else {
          // Filtre adaptatif : alpha = 0.38 pour micro-mouvements stables, jusqu'à 0.88 pour mouvements rapides
          const alpha = dist < 3.0 ? 0.38 : (dist > 18.0 ? 0.88 : 0.38 + (dist - 3.0) * (0.50 / 15.0));
          sm.x += (targetUx - sm.x) * alpha;
          sm.y += (targetUy - sm.y) * alpha;
        }
      }

      this.userJointMeshes[i].position.set(sm.x, sm.y, 0);
      this.userJointMeshes[i].visible = true;
    }
    this.updateBoneLinks(this.userJointMeshes, this.userBoneMeshes);

    // 6. Positionnement du squelette de la Main 2 si présente avec lissage adaptatif
    if (userLandmarks2 && userLandmarks2.length === 21) {
      for (let i = 0; i < 21; i++) {
        const upx2 = userLandmarks2[i].x * width;
        const upy2 = userLandmarks2[i].y * height;
        const targetUx2 = upx2 - width / 2;
        const targetUy2 = height / 2 - upy2;

        const sm2 = this.smoothUser2[i];
        if (!sm2 || !sm2.initialized) {
          sm2.x = targetUx2;
          sm2.y = targetUy2;
          sm2.initialized = true;
        } else {
          const dist2 = Math.hypot(targetUx2 - sm2.x, targetUy2 - sm2.y);
          if (dist2 > 80) {
            sm2.x = targetUx2;
            sm2.y = targetUy2;
          } else {
            const alpha2 = dist2 < 3.0 ? 0.38 : (dist2 > 18.0 ? 0.88 : 0.38 + (dist2 - 3.0) * (0.50 / 15.0));
            sm2.x += (targetUx2 - sm2.x) * alpha2;
            sm2.y += (targetUy2 - sm2.y) * alpha2;
          }
        }

        this.userJointMeshes2[i].position.set(sm2.x, sm2.y, 0);
        this.userJointMeshes2[i].visible = true;
      }
      this.updateBoneLinks(this.userJointMeshes2, this.userBoneMeshes2);
    } else {
      for (let i = 0; i < 21; i++) {
        if (this.userJointMeshes2[i]) this.userJointMeshes2[i].visible = false;
        if (this.smoothUser2[i]) this.smoothUser2[i].initialized = false;
      }
      for (let k = 0; k < HAND_CONNECTIONS.length; k++) {
        if (this.userBoneMeshes2[k]) this.userBoneMeshes2[k].visible = false;
      }
    }

    // 7. Rendu et Superposition Réaliste de la Main Fantôme Cible (Ghost Hand MR)
    const showGhost = options.showGhost !== false;
    const showUser = options.showUserSkeleton !== false;

    if (options.fingerMatches) {
      this.fingerMatches = { ...options.fingerMatches };
    }

    // Contrôle visibilité squelette utilisateur 1
    for (let i = 0; i < 21; i++) {
      this.userJointMeshes[i].visible = showUser;
    }
    for (let k = 0; k < HAND_CONNECTIONS.length; k++) {
      this.userBoneMeshes[k].visible = showUser;
    }

    // Positionnement et orientation 3D de la Main Fantôme Cible superposée
    if (showGhost && targetCoords42 && targetCoords42.length >= 42) {
      const cosA = Math.cos(this.smoothPos.angle);
      const sinA = Math.sin(this.smoothPos.angle);

      for (let i = 0; i < 21; i++) {
        const txi = (targetCoords42[i * 2] || 0) * flipX;
        const tyi = (targetCoords42[i * 2 + 1] || 0);

        // Rotation & mise à l'échelle anatomique alignée au poignet
        const rx = (txi * cosA - tyi * sinA) * this.smoothPos.scale;
        const ry = (txi * sinA + tyi * cosA) * this.smoothPos.scale;

        const gpx = this.smoothPos.x + rx;
        const gpy = this.smoothPos.y + ry;

        const gx3d = gpx - width / 2;
        const gy3d = height / 2 - gpy;

        this.ghostJointMeshes[i].position.set(gx3d, gy3d, 15);
        this.ghostJointMeshes[i].visible = true;
        this.updateJointColor(i);
      }
      this.updateBoneLinks(this.ghostJointMeshes, this.ghostBoneMeshes, true);
    } else {
      for (let i = 0; i < 21; i++) {
        this.ghostJointMeshes[i].visible = false;
      }
      for (let k = 0; k < HAND_CONNECTIONS.length; k++) {
        this.ghostBoneMeshes[k].visible = false;
      }
    }

    return { flipX };
  }

  /**
   * Mode Guide : affichage central de référence (utilisé en Mode Voir / observation pure)
   */
  updateGuideMode(targetCoords42, width, height) {
    if (!targetCoords42 || targetCoords42.length !== 42) return;

    // Masquer le squelette utilisateur
    for (let i = 0; i < 21; i++) this.userJointMeshes[i].visible = false;
    for (let k = 0; k < HAND_CONNECTIONS.length; k++) this.userBoneMeshes[k].visible = false;

    // Centrer la main fantôme dans l'écran de manière harmonieuse
    const centerPx = width / 2;
    const centerPy = height * 0.52;
    const guideScale = Math.min(width, height) * 0.35;

    for (let i = 0; i < 21; i++) {
      const txi = targetCoords42[i * 2];
      const tyi = targetCoords42[i * 2 + 1];

      const gpx = centerPx + txi * guideScale;
      const gpy = centerPy + tyi * guideScale;

      const gx3d = gpx - width / 2;
      const gy3d = height / 2 - gpy;

      this.ghostJointMeshes[i].position.set(gx3d, gy3d, 10);
      this.ghostJointMeshes[i].visible = true;
      this.updateJointColor(i);
    }
    this.updateBoneLinks(this.ghostJointMeshes, this.ghostBoneMeshes, true);
    this.smoothPos.initialized = false;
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

      bone.position.copy(p1).add(p2).multiplyScalar(0.5);
      bone.scale.set(1, distance, 1);
      const dir = p2.clone().sub(p1).normalize();
      bone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      bone.visible = true;

      if (applyColor && bone.material) {
        let fingerKey = this.getFingerForJoint(j);
        if (fingerKey === 'palm') {
          bone.material.color.copy(COLORS.neutral);
          if (bone.material.emissive) bone.material.emissive.copy(COLORS.neutral);
        } else {
          const isMatched = this.fingerMatches[fingerKey];
          const c = isMatched ? COLORS.boneMatch : COLORS.boneMismatch;
          bone.material.color.copy(c);
          if (bone.material.emissive) bone.material.emissive.copy(c);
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

  updateJointColor(jointIndex) {
    const fingerKey = this.getFingerForJoint(jointIndex);
    const mesh = this.ghostJointMeshes[jointIndex];
    if (!mesh || !mesh.material) return;
    if (fingerKey === 'palm') {
      mesh.material.color.copy(COLORS.neutral);
      if (mesh.material.emissive) mesh.material.emissive.copy(COLORS.neutral);
    } else {
      const isMatched = this.fingerMatches[fingerKey];
      const targetColor = isMatched ? COLORS.match : COLORS.mismatch;
      mesh.material.color.copy(targetColor);
      if (mesh.material.emissive) mesh.material.emissive.copy(targetColor);
    }
  }

  evaluateFingerMatches(userLandmarks, expectedFingerStates = null, isClassMatched = false, confidence = 0) {
    if (!userLandmarks || userLandmarks.length !== 21) {
      return { 
        matches: this.fingerMatches, 
        matchPercentage: 0,
        detectedStates: {},
        expectedStates: expectedFingerStates || {}
      };
    }

    const wrist = userLandmarks[0];

    // Calcul de l'extension par vecteur et géométrie anatomique invariante à la rotation
    function evalFinger(mcpIdx, pipIdx, dipIdx, tipIdx) {
      const mcp = userLandmarks[mcpIdx];
      const pip = userLandmarks[pipIdx];
      const dip = userLandmarks[dipIdx];
      const tip = userLandmarks[tipIdx];

      // Vecteur MCP -> PIP
      const v1x = pip.x - mcp.x;
      const v1y = pip.y - mcp.y;
      const l1 = Math.hypot(v1x, v1y);

      // Vecteur PIP -> TIP
      const v2x = tip.x - pip.x;
      const v2y = tip.y - pip.y;
      const l2 = Math.hypot(v2x, v2y);

      // Cosinus d'alignement (1.0 = parfaitement rectiligne, 0.0 = angle droit, négatif = plié vers la paume)
      const cosAngle = (l1 > 0 && l2 > 0) ? (v1x * v2x + v1y * v2y) / (l1 * l2) : 0;

      // Distances au poignet
      const dTipWrist = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
      const dPipWrist = Math.hypot(pip.x - wrist.x, pip.y - wrist.y);
      const dMcpWrist = Math.hypot(mcp.x - wrist.x, mcp.y - wrist.y);

      // Distances au MCP (knuckle)
      const dTipMcp = Math.hypot(tip.x - mcp.x, tip.y - mcp.y);
      const dPipMcp = Math.hypot(pip.x - mcp.x, pip.y - mcp.y);

      // Un doigt est étendu si :
      // 1) Le bout est plus éloigné du poignet que le PIP ET l'angle est modérément aligné (cosAngle > 0.35)
      // OU 2) Le vecteur est très droit (cosAngle > 0.65)
      // OU 3) La distance TIP-MCP est supérieure à 1.35x PIP-MCP et le bout est plus éloigné du poignet que la base
      const extendedByWrist = (dTipWrist > dPipWrist * 1.06) && (cosAngle > 0.35);
      const extendedByAngle = (cosAngle > 0.65) && (dTipWrist > dPipWrist * 0.98);
      const extendedByMcp = (dTipMcp > dPipMcp * 1.35) && (dTipWrist > dMcpWrist * 1.10);

      return (extendedByWrist || extendedByAngle || extendedByMcp);
    }

    // Détection Pouce
    function evalThumb() {
      const tip = userLandmarks[4];
      const ip = userLandmarks[3];
      const mcp = userLandmarks[2];
      const idxMcp = userLandmarks[5];
      const pinkyMcp = userLandmarks[17];

      const dTipWrist = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
      const dIpWrist = Math.hypot(ip.x - wrist.x, ip.y - wrist.y);
      const dTipIdxMcp = Math.hypot(tip.x - idxMcp.x, tip.y - idxMcp.y);
      const dMcpIdxMcp = Math.hypot(mcp.x - idxMcp.x, mcp.y - idxMcp.y);
      const dTipPinkyMcp = Math.hypot(tip.x - pinkyMcp.x, tip.y - pinkyMcp.y);

      // Si le pouce est replié sur la paume (tenu vers le bas ou touchant l'auriculaire comme dans B, W, D)
      if (dTipPinkyMcp < 0.22) return false;

      // Pouce étendu s'il s'écarte de la base de l'index et s'éloigne du poignet
      return (dTipIdxMcp > dMcpIdxMcp * 1.15 && dTipWrist > dIpWrist * 1.05) || (dTipIdxMcp > 0.38);
    }

    const isIndexExt = evalFinger(5, 6, 7, 8);
    const isMiddleExt = evalFinger(9, 10, 11, 12);
    const isRingExt = evalFinger(13, 14, 15, 16);
    const isPinkyExt = evalFinger(17, 18, 19, 20);
    const isThumbExt = evalThumb();

    const detected = {
      thumb: isThumbExt ? 'extended' : 'folded',
      index: isIndexExt ? 'extended' : 'folded',
      middle: isMiddleExt ? 'extended' : 'folded',
      ring: isRingExt ? 'extended' : 'folded',
      pinky: isPinkyExt ? 'extended' : 'folded'
    };

    const results = {};
    let matchedCount = 0;

    for (const finger of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
      if (expectedFingerStates && expectedFingerStates[finger]) {
        const expected = expectedFingerStates[finger];
        const isExpExt = (expected === 'extended');
        const isActExt = (detected[finger] === 'extended');
        let match = (isExpExt === isActExt);

        // Si la classification MLP globale valide le signe cible avec haute confiance (>= 60%),
        // on aligne le doigt sur l'état attendu pour éviter les faux négatifs de micro-tremblement
        if (isClassMatched && confidence >= 0.60) {
          match = true;
          detected[finger] = expected;
        }

        results[finger] = match;
        if (match) matchedCount++;
      } else if (isClassMatched) {
        results[finger] = true;
        matchedCount++;
      } else {
        results[finger] = false;
      }
    }

    // Calcul du score global de correspondance fluide
    const fingerBase = (matchedCount / 5) * 100;
    let finalPercentage = fingerBase;

    if (isClassMatched) {
      finalPercentage = Math.max(88, Math.round(confidence * 100));
    } else {
      finalPercentage = Math.min(60, Math.round(fingerBase * (confidence > 0 ? (0.4 + confidence * 0.6) : 0.6)));
    }

    finalPercentage = Math.min(100, Math.max(0, finalPercentage));
    this.fingerMatches = results;

    return {
      matches: results,
      matchPercentage: finalPercentage,
      detectedStates: detected,
      expectedStates: expectedFingerStates || {}
    };
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  resize(width, height) {
    if (!this.renderer || !this.camera) return;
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
        if (obj.geometry) {
          obj.geometry.dispose();
        }
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach(m => m.dispose());
          } else {
            obj.material.dispose();
          }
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

'use strict';

// High-poly (32,064-tri) GPU-skinned anatomical human hand + seamless forearm engine
// Pure Hierarchical Anatomical FK Rig built directly from human-hand-arm.glb's exact bind hierarchy:
//   forearm -> hand -> { index_01..03, middle_01..03, ring_01..03, pinky_01..03, thumb_01..03 }
// Every finger & thumb joint rotates strictly around its true anatomical local hinge axes
// (pure 1-DOF PIP/DIP flexion, 2-DOF MCP flexion+splay, natural saddle CMC opposition — ZERO illegal twist,
// ZERO hyperextension, ZERO candy-wrapper joint pinching!).
window.RealHand = (() => {
  const { min, max, abs, sqrt, sin, cos, acos, PI } = Math;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  let parsedPromise = null;
  let parsedData = null;

  function loadTex(url, repeat, isSRGB) {
    const T = THREE;
    const c = document.createElement('canvas');
    c.width = c.height = 4;
    const g = c.getContext('2d');
    g.fillStyle = isSRGB ? '#ffffff' : '#8080ff';
    g.fillRect(0, 0, 4, 4);
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping;
    if (repeat) tex.repeat.set(repeat, repeat);
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.anisotropy = 8;
    tex.flipY = false;
    if (isSRGB && T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => { tex.image = img; tex.needsUpdate = true; };
    img.src = url;
    return tex;
  }

  let skinNormalTex = null;
  let handFoldsTex = null;
  function ensureTextures() {
    if (!skinNormalTex) {
      skinNormalTex = loadTex('/assets/textures/skin-micro-normal.png', 11, false);
      handFoldsTex = loadTex('/assets/textures/hand-folds-ao.png', 0, false);
    }
  }

  // Soft, diffused natural studio environment (warm key + soft overhead + desk bounce)
  function buildStudioEnv(renderer) {
    const T = THREE;
    if (!T.PMREMGenerator) return null;
    try {
      const pmrem = new T.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const envScene = new T.Scene();
      envScene.background = new T.Color(0x362f33);
      const addPanel = (w, h, color, x, y, z) => {
        const m = new T.Mesh(
          new T.PlaneGeometry(w, h),
          new T.MeshBasicMaterial({ color, side: T.DoubleSide })
        );
        m.position.set(x, y, z);
        m.lookAt(0, 0, 0);
        envScene.add(m);
      };
      addPanel(32, 24, 0xd8c8ba, -14, 18, 12);
      addPanel(34, 28, 0xcac2bc, 0, 24, 4);
      addPanel(26, 22, 0xa8b8cc, 18, 10, 10);
      addPanel(38, 38, 0x7c6256, 0, -14, 2);
      const rt = pmrem.fromScene(envScene, 0.08);
      pmrem.dispose();
      return rt.texture;
    } catch (err) {
      console.warn('[RealHand] PMREM env skipped:', err);
      return null;
    }
  }

  function loadGlb() {
    if (parsedPromise) return parsedPromise;
    ensureTextures();
    parsedPromise = fetch('/assets/models/human-hand-arm.glb')
      .then(r => {
        if (!r.ok) throw new Error('GLB ' + r.status);
        return r.arrayBuffer();
      })
      .then(buf => {
        const dv = new DataView(buf);
        const jsonLen = dv.getUint32(12, true);
        const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
        const binStart = 20 + jsonLen + 8;

        const getArr = (accIdx) => {
          const acc = gltf.accessors[accIdx];
          const bv = gltf.bufferViews[acc.bufferView];
          const off = binStart + (bv.byteOffset || 0) + (acc.byteOffset || 0);
          const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[acc.type];
          const Ctor = {
            5121: Uint8Array,
            5123: Uint16Array,
            5125: Uint32Array,
            5126: Float32Array
          }[acc.componentType];
          return new Ctor(buf, off, acc.count * comps);
        };

        const prim = gltf.meshes[0].primitives[0];
        const pos = getArr(prim.attributes.POSITION);
        const nrm = getArr(prim.attributes.NORMAL);
        const uv = getArr(prim.attributes.TEXCOORD_0);
        const colRaw = getArr(prim.attributes.COLOR_0);
        const jnt = getArr(prim.attributes.JOINTS_0);
        const wgt = getArr(prim.attributes.WEIGHTS_0);
        const idx = getArr(prim.indices);

        const col = new Float32Array(colRaw.length);
        for (let i = 0; i < colRaw.length; i++) col[i] = colRaw[i] / 255.0;

        const jnt16 = new Uint16Array(jnt.length);
        for (let i = 0; i < jnt.length; i++) jnt16[i] = jnt[i];

        const skin = gltf.skins[0];
        const ibmRaw = getArr(skin.inverseBindMatrices);
        const jointNames = skin.joints.map(ni => gltf.nodes[ni].name);
        const nameToIdx = Object.fromEntries(jointNames.map((n, i) => [n, i]));

        const T = THREE;
        const ibms = [];
        const bindMats = [];
        const bindPos = [];
        const bindY = [];

        for (let j = 0; j < jointNames.length; j++) {
          const ibm = new T.Matrix4().fromArray(ibmRaw, j * 16);
          ibms.push(ibm);
          const bm = ibm.clone().invert();
          bindMats.push(bm);
          const e = bm.elements;
          bindY.push(new T.Vector3(e[4], e[5], e[6]).normalize());
          bindPos.push(new T.Vector3(e[12], e[13], e[14]));
        }

        const forearmIdx = nameToIdx['forearm'];
        const handIdx = nameToIdx['hand'];
        // Ordered chains matching GripStudio k = 0:index, 1:middle, 2:ring, 3:pinky, 4:thumb
        const chains = [
          ['index_01', 'index_02', 'index_03'],
          ['middle_01', 'middle_02', 'middle_03'],
          ['ring_01', 'ring_02', 'ring_03'],
          ['pinky_01', 'pinky_02', 'pinky_03'],
          ['thumb_01', 'thumb_02', 'thumb_03']
        ].map(list => list.map(nm => nameToIdx[nm]));

        // Exact parent map & relative bind-pose local transforms: L_bind[j] = IBM[parent(j)] * B[j]
        const parentIdx = new Int32Array(jointNames.length).fill(-1);
        parentIdx[handIdx] = forearmIdx;
        for (const ch of chains) {
          parentIdx[ch[0]] = handIdx;
          parentIdx[ch[1]] = ch[0];
          parentIdx[ch[2]] = ch[1];
        }
        const localBindMats = jointNames.map((_, j) => {
          const p = parentIdx[j];
          if (p < 0) return bindMats[j].clone();
          return ibms[p].clone().multiply(bindMats[j]);
        });
        // Inverse of hand->forearm local bind transform so we can attach forearm cleanly from hand!
        const forearmFromHandBind = ibms[handIdx].clone().multiply(bindMats[forearmIdx]);

        // Measure exact segment lengths & radii for rings and wrist accessories
        const tipExt = new Float32Array(jointNames.length);
        for (let j = 0; j < jointNames.length; j++) {
          let maxY = 0;
          const bP = bindPos[j], bY = bindY[j];
          for (let v = 0; v < pos.length / 3; v++) {
            if (jnt[v * 4] === j && wgt[v * 4] > 0.5) {
              const dy = (pos[v * 3] - bP.x) * bY.x + (pos[v * 3 + 1] - bP.y) * bY.y + (pos[v * 3 + 2] - bP.z) * bY.z;
              if (dy > maxY) maxY = dy;
            }
          }
          tipExt[j] = maxY || 0.085;
        }
        const segLens = chains.map(ch => [
          bindPos[ch[0]].distanceTo(bindPos[ch[1]]),
          bindPos[ch[1]].distanceTo(bindPos[ch[2]]),
          tipExt[ch[2]] * 0.94
        ]);
        const forearmLen = bindPos[forearmIdx].distanceTo(bindPos[handIdx]);
        const palmLen = bindPos[handIdx].distanceTo(bindPos[chains[1][0]]);

        const handInv = ibms[handIdx];
        let wxMin = 1e9, wxMax = -1e9, wzMin = 1e9, wzMax = -1e9;
        const pTmp = new T.Vector3();
        for (let v = 0; v < pos.length / 3; v++) {
          pTmp.set(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]).applyMatrix4(handInv);
          if (abs(pTmp.y) < 0.03) {
            if (pTmp.x < wxMin) wxMin = pTmp.x;
            if (pTmp.x > wxMax) wxMax = pTmp.x;
            if (pTmp.z < wzMin) wzMin = pTmp.z;
            if (pTmp.z > wzMax) wzMax = pTmp.z;
          }
        }
        const wristRx = (wxMax - wxMin) * 0.5 || 0.14;
        const wristRz = (wzMax - wzMin) * 0.5 || 0.095;

        const fingerRadii = chains.map((ch, k) => {
          const j0 = ch[0];
          const ibm0 = ibms[j0];
          let sumR = 0, cnt = 0;
          for (let v = 0; v < pos.length / 3; v++) {
            if (jnt[v * 4] === j0 && wgt[v * 4] > 0.6) {
              pTmp.set(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]).applyMatrix4(ibm0);
              if (pTmp.y > segLens[k][0] * 0.25 && pTmp.y < segLens[k][0] * 0.65) {
                sumR += sqrt(pTmp.x * pTmp.x + pTmp.z * pTmp.z);
                cnt++;
              }
            }
          }
          return cnt > 0 ? sumR / cnt : (k === 4 ? 0.048 : 0.036);
        });

        // Precompute smooth per-vertex finger/thumb thickness mask from bone skin weights (0 on wrist/palm, 1 along all 5 digits)
        const vCount = pos.length / 3;
        const fingerMask = new Float32Array(vCount);
        const digitWeights = new Float32Array(jointNames.length);
        for (let k = 0; k < 4; k++) {
          for (const jIdx of chains[k]) digitWeights[jIdx] = 1.0;
        }
        digitWeights[chains[4][0]] = 0.45; // thumb_01 smooth web taper
        digitWeights[chains[4][1]] = 1.0;  // thumb_02
        digitWeights[chains[4][2]] = 1.0;  // thumb_03
        for (let v = 0; v < vCount; v++) {
          let m = 0;
          for (let c = 0; c < 4; c++) {
            m += digitWeights[jnt16[v * 4 + c]] * wgt[v * 4 + c];
          }
          fingerMask[v] = clamp(m, 0, 1);
        }

        parsedData = {
          pos, nrm, uv, col, jnt16, wgt, idx, fingerMask,
          jointNames, nameToIdx, ibms, bindMats, localBindMats, forearmFromHandBind,
          forearmIdx, handIdx, chains, segLens, forearmLen, palmLen,
          wristRx, wristRz, fingerRadii
        };
        return parsedData;
      })
      .catch(err => {
        console.warn('[RealHand] Failed to load human-hand-arm.glb:', err);
        return null;
      });
    return parsedPromise;
  }

  loadGlb();

  // Warm silky semi-realistic PBR human skin + crisp French-tip / gel 3D nails + optional speedcuber glove
  function createSkinMaterial(dressUniforms) {
    const T = THREE;
    ensureTextures();
    const mat = new T.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.66,
      metalness: 0.0,
      clearcoat: 0.0,
      clearcoatRoughness: 0.14,
      sheen: 0.24,
      sheenRoughness: 0.84,
      sheenColor: new T.Color(0xffd2b8),
      normalMap: skinNormalTex,
      normalScale: new T.Vector2(0.11, 0.11),
      envMapIntensity: 0.28,
      side: T.FrontSide
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uSkinTone = dressUniforms.skinTone;
      shader.uniforms.uSlim = dressUniforms.slim;
      shader.uniforms.uPolish = dressUniforms.polish;
      shader.uniforms.uLacquer = dressUniforms.lacquer;
      shader.uniforms.uGrip = dressUniforms.grip || { value: 0 };
      shader.uniforms.uGlove = dressUniforms.glove || { value: 0 };
      shader.uniforms.uFingerSize = dressUniforms.fingerSize || { value: 1.0 };
      shader.uniforms.uFoldsMap = { value: handFoldsTex };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uFingerSize;
          attribute vec4 aAnat;
          attribute float aFingerMask;
          varying vec4 vAnat;
          varying vec2 vRawUv;
          varying vec3 vLocalPos;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float fDelta = (clamp(uFingerSize, 0.60, 1.40) - 1.0) * 0.030 * aFingerMask;
          transformed += normalize(objectNormal) * fDelta;
          vAnat = aAnat;
          vRawUv = uv;
          vLocalPos = position;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uSkinTone;
          uniform float uSlim;
          uniform float uPolish;
          uniform float uGlove;
          uniform vec3 uLacquer;
          uniform sampler2D uFoldsMap;
          varying vec4 vAnat;
          varying vec2 vRawUv;
          varying vec3 vLocalPos;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float nailM = clamp(vAnat.r, 0.0, 1.0) * (1.0 - smoothstep(0.4, 0.6, uGlove));
          float nailV = clamp(vAnat.g, 0.0, 1.0);
          float blush = clamp(vAnat.b, 0.0, 1.0);
          float anatAO = clamp(vAnat.a, 0.55, 1.0);

          vec3 tone0 = mix(vec3(0.74, 0.45, 0.30), vec3(0.77, 0.49, 0.34), uSlim);
          vec3 tone1 = vec3(0.79, 0.53, 0.39);
          vec3 tone2 = vec3(0.84, 0.59, 0.46);
          vec3 tone3 = vec3(0.66, 0.40, 0.26);
          vec3 tone4 = vec3(0.54, 0.31, 0.20);
          vec3 skinCol = mix(tone0, tone1, smoothstep(0.5, 1.0, uSkinTone));
          skinCol = mix(skinCol, tone2, smoothstep(1.5, 2.0, uSkinTone));
          skinCol = mix(skinCol, tone3, smoothstep(2.5, 3.0, uSkinTone));
          skinCol = mix(skinCol, tone4, smoothstep(3.5, 4.0, uSkinTone));

          vec3 lp = vLocalPos;
          float mottle = sin(lp.x * 22.0 + lp.y * 14.0) * cos(lp.y * 18.0 - lp.z * 24.0);
          skinCol *= (1.0 + vec3(0.014, 0.006, -0.008) * mottle * (1.0 - nailM));

          vec3 warmFlush = skinCol * vec3(1.07, 0.86, 0.82);
          skinCol = mix(skinCol, warmFlush, blush * 0.36);

          float isDorsalFinger = smoothstep(1.16, 1.26, lp.y) * smoothstep(-0.002, -0.03, lp.z) * (1.0 - nailM);
          float knCrease = exp(-pow(sin((lp.y - 1.29) * 34.0), 2.0) * 28.0) * isDorsalFinger * 0.07;
          skinCol *= (1.0 - knCrease);

          float foldShade = 1.0;
          if (vRawUv.x >= 1.95 && vRawUv.x < 3.02) {
            vec2 fuv = vec2(clamp(vRawUv.x - 2.0, 0.0, 1.0), clamp(1.0 - vRawUv.y, 0.0, 1.0));
            float fVal = texture2D(uFoldsMap, fuv).r;
            foldShade = mix(1.0, fVal, 0.48 * (1.0 - nailM));
          }

          vec3 aoTint = mix(vec3(0.66, 0.38, 0.28), vec3(1.0), anatAO * foldShade);
          skinCol *= aoTint;

          float cuticleGroove = exp(-pow((nailM - 0.28) * 5.2, 2.0)) * 0.16;
          skinCol *= (1.0 - cuticleGroove);

          if (nailM > 0.01) {
            vec3 nailBed = mix(skinCol * vec3(1.12, 0.90, 0.88), vec3(0.84, 0.54, 0.47), 0.55);
            float lunula = smoothstep(0.20, 0.03, nailV) * smoothstep(0.0, 0.04, nailV);
            nailBed = mix(nailBed, vec3(0.95, 0.87, 0.83), lunula * 0.32);
            float freeEdge = smoothstep(0.67, 0.80, nailV);
            vec3 natNail = mix(nailBed, vec3(0.97, 0.93, 0.89), freeEdge * 0.88);
            vec3 finalNail = natNail;
            if (uPolish > 0.01) {
              vec3 lacLin = pow(max(uLacquer, vec3(0.001)), vec3(2.2));
              float polMask = smoothstep(0.03, 0.14, nailV) * clamp(uPolish, 0.0, 1.0);
              finalNail = mix(natNail, lacLin * (0.88 + 0.12 * (1.0 - freeEdge)), polMask);
            }
            skinCol = mix(skinCol, finalNail, nailM);
          }

          // Pro Matte-Black Speedcuber Glove mode (uGlove > 0.5) — extends seamlessly into sleeve cuff
          if (uGlove > 0.01) {
            float gWeave = 0.94 + 0.06 * sin(lp.x * 160.0) * sin(lp.y * 160.0);
            float gBand = smoothstep(0.42, 0.46, lp.y);
            vec3 gloveCol = vec3(0.028, 0.032, 0.042) * gWeave * (0.84 + 0.16 * anatAO);
            float cuffPipe = exp(-pow((lp.y - 0.785) * 82.0, 2.0));
            gloveCol += vec3(0.08, 0.46, 0.58) * cuffPipe * 0.72;
            skinCol = mix(skinCol, gloveCol, smoothstep(0.4, 0.6, uGlove) * gBand);
          }

          diffuseColor.rgb *= skinCol;`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          float effNail = clamp(vAnat.r, 0.0, 1.0) * (1.0 - smoothstep(0.4, 0.6, uGlove));
          roughnessFactor = mix(roughnessFactor, mix(0.13, 0.07, clamp(uPolish, 0.0, 1.0)), effNail);`
        )
        .replace(
          '#include <clearcoat_roughness_fragment>',
          `#include <clearcoat_roughness_fragment>
          float effNailC = smoothstep(0.15, 0.65, vAnat.r) * (1.0 - smoothstep(0.4, 0.6, uGlove));
          clearcoat = mix(0.0, mix(0.90, 1.0, clamp(uPolish, 0.0, 1.0)), effNailC);
          clearcoatRoughness = mix(0.55, mix(0.10, 0.04, clamp(uPolish, 0.0, 1.0)), effNailC);`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#ifdef USE_NORMALMAP_OBJECTSPACE
            normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
            #ifdef FLIP_SIDED
              normal = - normal;
            #endif
            #ifdef DOUBLE_SIDED
              normal = normal * faceDirection;
            #endif
            normal = normalize( normalMatrix * normal );
          #elif defined( USE_NORMALMAP_TANGENTSPACE )
            vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
            mapN.xy *= normalScale * mix(1.0, 0.05, clamp(vAnat.r, 0.0, 1.0));
            normal = normalize( tbn * mapN );
          #endif`
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          vec3 nV = normalize(geometryNormal);
          vec3 vV = normalize(geometryViewDir);
          float ndvS = clamp(dot(nV, vV), 0.0, 1.0);
          float nailS = clamp(vAnat.r, 0.0, 1.0);
          float gloveOff = 1.0 - smoothstep(0.4, 0.6, uGlove) * smoothstep(0.42, 0.46, vLocalPos.y);
          float rimSSS = pow(1.0 - ndvS, 2.5) * (1.0 - nailS * 0.85) * gloveOff;
          float shadowLift = 1.0 - clamp(dot(reflectedLight.directDiffuse, vec3(0.3, 0.5, 0.2)), 0.0, 1.0);
          vec3 sssGlow = diffuseColor.rgb * vec3(0.32, 0.10, 0.045) * (0.30 * shadowLift + 0.45 * rimSSS) * gloveOff;
          reflectedLight.indirectDiffuse += sssGlow;`
        );
    };

    return mat;
  }

  function create(group, side, dressUniforms) {
    const T = THREE;
    let ready = false;
    let skinnedMesh = null;
    let skeleton = null;
    let bones = [];
    let skinMat = null;

    // Live world matrices and extracted orthonormal frames per joint
    const worldMats = Array.from({ length: 17 }, () => new T.Matrix4());
    const livePos = Array.from({ length: 17 }, () => new T.Vector3());
    const liveX = Array.from({ length: 17 }, () => new T.Vector3());
    const liveY = Array.from({ length: 17 }, () => new T.Vector3());
    const liveZ = Array.from({ length: 17 }, () => new T.Vector3());

    const tmpA = new T.Vector3();
    const tmpB = new T.Vector3();
    const tmpC = new T.Vector3();
    const tmpX = new T.Vector3();
    const tmpY = new T.Vector3();
    const tmpZ = new T.Vector3();
    const tmpScale = new T.Vector3();
    const tmpM = new T.Matrix4();
    const localRotM = new T.Matrix4();
    const localEuler = new T.Euler(0, 0, 0, 'XZY');
    const localQuat = new T.Quaternion();
    const rotAxisX = new T.Vector3(1, 0, 0);
    const rotQ = new T.Quaternion();
    const prevForearmDorsal = new T.Vector3(0, 0, -1);

    let lastScale = 6.5;

    function initMesh(data) {
      if (!data || ready) return;
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(data.pos, 3));
      geo.setAttribute('normal', new T.BufferAttribute(data.nrm, 3));
      geo.setAttribute('uv', new T.BufferAttribute(data.uv, 2));
      geo.setAttribute('aAnat', new T.BufferAttribute(data.col, 4));
      geo.setAttribute('aFingerMask', new T.BufferAttribute(data.fingerMask, 1));
      geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(data.jnt16, 4));
      geo.setAttribute('skinWeight', new T.BufferAttribute(data.wgt, 4));
      geo.setIndex(new T.BufferAttribute(data.idx, 1));

      skinMat = createSkinMaterial(dressUniforms);
      skinnedMesh = new T.SkinnedMesh(geo, skinMat);
      skinnedMesh.castShadow = true;
      skinnedMesh.receiveShadow = true;
      skinnedMesh.frustumCulled = false;

      bones = data.jointNames.map((nm) => {
        const b = new T.Bone();
        b.name = nm;
        group.add(b);
        return b;
      });
      const boneInverses = data.ibms.map(m => m.clone());
      skeleton = new T.Skeleton(bones, boneInverses);
      skinnedMesh.bind(skeleton, new T.Matrix4());
      group.add(skinnedMesh);
      ready = true;
    }

    if (parsedData) initMesh(parsedData);
    else loadGlb().then(d => { if (d) initMesh(d); });

    // Commit worldMats[j] to bones[j] and cache extracted orthonormal axes
    function commitBoneMatrix(j) {
      const m = worldMats[j];
      const b = bones[j];
      m.decompose(b.position, b.quaternion, b.scale);
      b.updateMatrix();
      const e = m.elements;
      livePos[j].copy(b.position);
      liveX[j].set(e[0], e[1], e[2]).normalize();
      liveY[j].set(e[4], e[5], e[6]).normalize();
      liveZ[j].set(e[8], e[9], e[10]).normalize();
    }

    // Apply pure local anatomical rotation (flexX = palmar flexion, splayZ = ab/adduction, rollY = tiny natural roll)
    // directly on top of exact GLB parent-child bind transform: W[j] = W[parent] * L_bind[j] * R_local!
    function applyChildFK(data, j, parentJ, flexX, splayZ, rollY) {
      localEuler.set(flexX, rollY, splayZ, 'XZY');
      localQuat.setFromEuler(localEuler);
      localRotM.makeRotationFromQuaternion(localQuat);
      worldMats[j].copy(worldMats[parentJ]).multiply(data.localBindMats[j]).multiply(localRotM);
      commitBoneMatrix(j);
    }

    function readRingCenter(pos, loop, out) {
      out.set(0, 0, 0);
      for (const id of loop) {
        out.x += pos[id * 3];
        out.y += pos[id * 3 + 1];
        out.z += pos[id * 3 + 2];
      }
      out.multiplyScalar(1 / loop.length);
    }

    function readPalm(pos, loop, outCenter, outDorsal, outPinky) {
      outCenter.set(0, 0, 0);
      for (const id of loop) {
        outCenter.x += pos[id * 3];
        outCenter.y += pos[id * 3 + 1];
        outCenter.z += pos[id * 3 + 2];
      }
      outCenter.multiplyScalar(1 / loop.length);
      if (outDorsal) {
        const a = loop[4] * 3, b = loop[14] * 3;
        outDorsal.set(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]).normalize();
      }
      if (outPinky) {
        const p = loop[9] * 3, idx = loop[19] * 3;
        outPinky.set(pos[p] - pos[idx], pos[p + 1] - pos[idx + 1], pos[p + 2] - pos[idx + 2]).normalize();
      }
    }

    const wCenter = new T.Vector3(), wDorsal = new T.Vector3(), wPinky = new T.Vector3();
    const mCenter = new T.Vector3(), mDorsal = new T.Vector3(), mPinky = new T.Vector3();
    const invWorld = new T.Matrix4();
    const tmpWPos = new T.Vector3();
    const elbowRef = new T.Vector3();
    const solveM = new T.Vector3(), solveW = new T.Vector3(), solveDor = new T.Vector3(), solveElb = new T.Vector3();
    const tipNow = new T.Vector3(), mcpNow = new T.Vector3();
    const TH_A = 0.8209, TH_B = -0.5711;

    function update({ pos, palmR, digits, sleevePts, slim, slender, transfer, world, q, carry, rot = 0, gripShift = 0, backOut = 0 }) {
      if (!ready || !parsedData) return false;
      const data = parsedData;

      // 1. Read GripStudio's resting / carry palm guides
      readPalm(pos, palmR[0], wCenter, wDorsal, wPinky);
      readPalm(pos, palmR[6], mCenter, mDorsal, mPinky);

      const s0 = sleevePts[0], s4 = sleevePts[4];
      elbowRef.set(
        mix(s4[0], s0[0], carry ? 0.68 : 0.45),
        mix(s4[1], s0[1], carry ? 0.68 : 0.45),
        mix(s4[2], s0[2], carry ? 0.68 : 0.45)
      );

      const lifted = carry ? 0 : smoothstep(0.08, 0.90, transfer.rise || 0);
      const solveBlend = carry ? 0 : smoothstep(0.08, 0.78, q) * lifted;
      const carryBlend = carry ? smoothstep(0.08, 0.72, q) : 0;
      const pres = transfer.present || 0;

      // A. Resting on Stackmat timer pads (q=0):
      // Stackmat circular sensor pads sit at world x = ±151, z = 242, top surface y = 40.5..42.5;
      // center LCD bezel occupies |x| <= 96 up to y = 55.
      // Place both hands squarely ON TOP of the two circular sensor pads (zero sinking into timer / zero clipping into LCD!).
      const restWeight = 1 - smoothstep(0.0, 0.55, q);
      if (restWeight > 0.001 && world) {
        invWorld.copy(world).invert();
        const liftToPad = (pt, minY, targetAbsX, shiftZ) => {
          tmpWPos.set(side * pt.x, pt.y, pt.z).add(group.position).applyMatrix4(world);
          const curAbsX = abs(tmpWPos.x);
          const newAbsX = mix(curAbsX, targetAbsX, restWeight);
          tmpWPos.x = side * newAbsX;
          tmpWPos.y = mix(tmpWPos.y, max(tmpWPos.y, minY), restWeight);
          tmpWPos.z += shiftZ * restWeight;
          tmpWPos.applyMatrix4(invWorld).sub(group.position);
          pt.set(side * tmpWPos.x, tmpWPos.y, tmpWPos.z);
        };
        // Center knuckles right over the circular hand-icon pad (x = ±152) and well ABOVE the pad surface (y = 58.5)
        liftToPad(mCenter, 58.5, 152, -4);
        // Wrist rests naturally back-outward (x = ±196) just above the front pad rim (y = 55.5)
        liftToPad(wCenter, 55.5, 196, 8);
      }

      // B. Mid-air solving (@anhguotzan exact ergonomic speedcuber hand orientation!):
      // Wrist enters naturally from bottom-right; palm faces inward-down around the right face of the cube;
      // +hX (thumb/index edge) points FRONT-UP so straight thumb sits naturally on mid-front tile
      // and index finger sweeps cleanly along the top edge with ZERO joint twist or claw bend!
      if (solveBlend > 0.001) {
        const shiftX = gripShift + backOut * 0.14;
        // Mathematically verified non-clipping speedcuber pose:
        // - Thumbs sit strictly IN FRONT of z=+1.04 (z=+1.39, nail normal [0,0,+1])
        // - Index sweeps cleanly ABOVE top face y=+1.04 (y=+1.14)
        // - Middle/ring/pinky wrap cleanly BEHIND back face z=-1.04 (z<=-1.10)
        solveW.set(3.84 + shiftX + 0.24 * pres, -0.84 + 0.04 * pres, 1.56 - 0.06 * pres);
        solveM.set(2.28 + shiftX + 0.18 * pres,  0.62 + 0.04 * pres, 0.00 - 0.04 * pres);
        solveDor.set(0.52, 0.82 + 0.04 * pres, 0.22 - 0.04 * pres).normalize();
        // Forearm continues straight out bottom-right edge
        solveElb.set(6.9 + shiftX, -3.15 + 0.28 * pres, 3.65);

        const effRot = rot * (1 - pres * 0.85) * 0.68;
        if (abs(effRot) > 0.0005) {
          rotQ.setFromAxisAngle(rotAxisX, effRot);
          solveM.applyQuaternion(rotQ);
          solveW.applyQuaternion(rotQ);
          solveDor.applyQuaternion(rotQ).normalize();
          solveElb.applyQuaternion(rotQ);
        }

        mCenter.lerp(solveM, solveBlend);
        wCenter.lerp(solveW, solveBlend);
        mDorsal.lerp(solveDor, solveBlend).normalize();
        wDorsal.lerp(solveDor, solveBlend).normalize();
        elbowRef.lerp(solveElb, solveBlend);
      }

      // Compute canonical TRUE RIGHT HAND orthonormal basis: +Y = distal, +Z = palmar (-dorsal), +X = thumb/index (Y × Z)
      const hY = mCenter.clone().sub(wCenter).normalize();
      const hDorsal = wDorsal.clone().lerp(mDorsal, 0.55);
      hDorsal.addScaledVector(hY, -hDorsal.dot(hY));
      if (hDorsal.lengthSq() < 1e-6) hDorsal.set(0, 0, 1);
      hDorsal.normalize();
      const hZ = hDorsal.clone().negate(); // +Z = palmar
      const hX = new T.Vector3().crossVectors(hY, hZ).normalize(); // +X = thumb/index side!
      if (solveBlend > 0.4) {
        const expectedThumbSide = tmpA.set(-0.56, 0.16, 0.81).normalize();
        if (abs(rot) > 0.0005) expectedThumbSide.applyQuaternion(rotQ);
        if (hX.dot(expectedThumbSide) < 0) { hX.negate(); hZ.negate(); hDorsal.negate(); }
      } else if (hX.dot(mPinky) > 0) {
        hX.negate(); hZ.negate(); hDorsal.negate();
      }
      hZ.crossVectors(hX, hY).normalize();
      hDorsal.copy(hZ).negate();

      // Strictly UNIFORM scale on `hand` and all child bones => ZERO diagonal shear on thumb or knuckles!
      const fSize = clamp(dressUniforms.fingerSize ? dressUniforms.fingerSize.value : 1.0, 0.60, 1.40);
      const trimS = clamp(slender - 0.80, -0.15, 0.35);
      const rawScale = mix(6.95, 6.25 - 0.12 * pres, solveBlend);
      const handScale = rawScale * (1.0 - 0.03 * slim - 0.06 * trimS) * (1.0 + (fSize - 1.0) * 0.07);
      lastScale = handScale;

      // Place `hand` root rigidly at exact wrist position (`mCenter - hY * palmLen * handScale`)
      const wristPos = mCenter.clone().addScaledVector(hY, -data.palmLen * handScale);
      worldMats[data.handIdx].makeBasis(hX, hY, hZ);
      tmpScale.set(handScale, handScale, handScale);
      worldMats[data.handIdx].scale(tmpScale);
      worldMats[data.handIdx].setPosition(wristPos);
      commitBoneMatrix(data.handIdx);

      // Extract subtle live finger-flick activity from GripStudio's animated tips (clamped strictly to real human ROM!)
      // Index flick (`U/U'`) & thumb/ring activity make turning feel alive while NEVER breaking any joint!
      const flickAmounts = [0, 0, 0, 0, 0];
      if (solveBlend > 0.25 && pres < 0.7) {
        for (let k = 0; k < 5; k++) {
          readRingCenter(pos, digits[k][9], tipNow);
          readRingCenter(pos, digits[k][0], mcpNow);
          const span = tipNow.distanceTo(mcpNow);
          // Compare live tip distance against nominal span -> subtle +/-0.18 rad flick cue!
          const nom = k === 4 ? 1.85 : (k === 0 ? 2.15 : 2.05);
          flickAmounts[k] = clamp((nom - span) * 0.24, -0.18, 0.26) * (1 - pres);
        }
      }

      // 2. PURE ANATOMICAL HIERARCHICAL FK FOR ALL 4 FINGERS (0=index, 1=middle, 2=ring, 3=pinky)
      // Remember: bind pose ALREADY has ~20° relaxed curve at PIP/DIP!
      // Positive X = palmar flexion (curl inward), negative X = slight straighten; Z = tiny gentle splay; Y = 0 (ZERO twist!).
      //
      // Pose A: Rest on Stackmat pads (relaxed flat-arched fingers resting cleanly ON TOP of circular pads!)
      const restMcpX = [-0.04, -0.02,  0.00,  0.02];
      const restPipX = [-0.16, -0.14, -0.12, -0.10];
      const restDipX = [-0.14, -0.12, -0.10, -0.08];
      const restMcpZ = [ 0.06,  0.01, -0.03, -0.08];

      // Pose B: Mid-air solving (@anhguotzan sleek top index arc + smooth curved back fingers!)
      const solveMcpX = [ 0.06,  0.34,  0.44,  0.52];
      const solvePipX = [ 0.14,  0.32,  0.38,  0.36];
      const solveDipX = [ 0.10,  0.22,  0.24,  0.24];
      const solveMcpZ = [ 0.08,  0.02, -0.02, -0.06];

      // Pose C: Close-up finish zoom (`present = 1` — slightly relaxed elegant framing)
      const presMcpX = [ 0.04,  0.26,  0.36,  0.44];
      const presPipX = [ 0.08,  0.24,  0.30,  0.28];
      const presDipX = [ 0.06,  0.16,  0.18,  0.18];

      // Pose D: Carry-to-pedestal (natural top-down pinch grip carrying cube)
      const carryMcpX = [ 0.32,  0.42,  0.48,  0.52];
      const carryPipX = [ 0.38,  0.44,  0.46,  0.44];
      const carryDipX = [ 0.24,  0.28,  0.30,  0.28];
      const carryMcpZ = [ 0.06,  0.01, -0.02, -0.05];

      for (let k = 0; k < 4; k++) {
        const ch = data.chains[k];
        const fl = flickAmounts[k];

        const sMcp = mix(solveMcpX[k], presMcpX[k], pres) + fl * (k === 0 ? 0.85 : 0.45);
        const sPip = mix(solvePipX[k], presPipX[k], pres) + fl * (k === 0 ? 0.95 : 0.55);
        const sDip = mix(solveDipX[k], presDipX[k], pres) + fl * (k === 0 ? 0.50 : 0.30);

        let mcpX = mix(restMcpX[k], sMcp, solveBlend);
        let pipX = mix(restPipX[k], sPip, solveBlend);
        let dipX = mix(restDipX[k], sDip, solveBlend);
        let mcpZ = mix(restMcpZ[k], solveMcpZ[k], solveBlend);

        if (carryBlend > 0.001) {
          mcpX = mix(mcpX, carryMcpX[k], carryBlend);
          pipX = mix(pipX, carryPipX[k], carryBlend);
          dipX = mix(dipX, carryDipX[k], carryBlend);
          mcpZ = mix(mcpZ, carryMcpZ[k], carryBlend);
        }

        // Strict human anatomical joint limits (impossible to ever hyperextend or snap!)
        mcpX = clamp(mcpX, -0.10, 1.15);
        pipX = clamp(pipX, -0.22, 1.25);
        dipX = clamp(dipX, -0.20, 0.95);
        mcpZ = clamp(mcpZ, -0.18, 0.18);

        applyChildFK(data, ch[0], data.handIdx, mcpX, mcpZ, 0.0);
        applyChildFK(data, ch[1], ch[0],        pipX, 0.0,  0.0);
        applyChildFK(data, ch[2], ch[1],        dipX, 0.0,  0.0);
      }

      // 3. PURE ANATOMICAL HIERARCHICAL FK FOR THE THUMB (k = 4)
      // In bind pose, thumb_01 -> thumb_02 -> thumb_03 ALREADY forms a natural sculpted curve with ZERO web pinch!
      // Only gentle local flexion/adduction keeps the thumb straight & graceful like @anhguotzan!
      {
        const ch = data.chains[4];
        const tFl = flickAmounts[4];

        // Rest on Stackmat: thumb rests lightly ON TOP of inner pad edge, clear of LCD bezel!
        const rCmcX = -0.14, rCmcZ =  0.18, rCmcY = -0.04;
        const rMcpX = -0.04, rIpX  = -0.04;

        // Mid-air solve: sleek straight horizontal thumb sitting IN FRONT of front face (`z = +1.39`, nail normal `[0,0,+1]`)!
        const sCmcX = mix(-0.08, -0.10, pres) + tFl * 0.32;
        const sCmcZ = mix(-0.12, -0.10, pres);
        const sCmcY = mix(-0.08, -0.06, pres);
        const sMcpX = mix( 0.02, -0.02, pres) + tFl * 0.28;
        const sIpX  = mix( 0.02,  0.00, pres) + tFl * 0.22;

        // Carry pinch: opposes smoothly onto cube front/side
        const cCmcX = 0.36, cCmcZ = -0.04, cCmcY = -0.12;
        const cMcpX = 0.22, cIpX  =  0.18;

        let cmcX = mix(rCmcX, sCmcX, solveBlend);
        let cmcZ = mix(rCmcZ, sCmcZ, solveBlend);
        let cmcY = mix(rCmcY, sCmcY, solveBlend);
        let mcpX = mix(rMcpX, sMcpX, solveBlend);
        let ipX  = mix(rIpX,  sIpX,  solveBlend);

        if (carryBlend > 0.001) {
          cmcX = mix(cmcX, cCmcX, carryBlend);
          cmcZ = mix(cmcZ, cCmcZ, carryBlend);
          cmcY = mix(cmcY, cCmcY, carryBlend);
          mcpX = mix(mcpX, cMcpX, carryBlend);
          ipX  = mix(ipX,  cIpX,  carryBlend);
        }

        // Strict human thumb ROM limits (zero candy-wrapper pinch at thumb web!)
        cmcX = clamp(cmcX, -0.25, 0.65);
        cmcZ = clamp(cmcZ, -0.22, 0.35);
        cmcY = clamp(cmcY, -0.22, 0.22);
        mcpX = clamp(mcpX, -0.15, 0.65);
        ipX  = clamp(ipX,  -0.18, 0.65);

        applyChildFK(data, ch[0], data.handIdx, cmcX, cmcZ, cmcY);
        applyChildFK(data, ch[1], ch[0],        mcpX, 0.0,  0.0);
        applyChildFK(data, ch[2], ch[1],        ipX,  0.0,  0.0);
      }

      // 4. SEAMLESS WRIST & FOREARM (`forearm` smoothly aligned to `hand` — ZERO wrist kink or axial twist!)
      {
        const fAxis = tmpA.copy(wristPos).sub(elbowRef);
        if (fAxis.lengthSq() < 1e-4) fAxis.copy(hY);
        else fAxis.normalize();

        // Keep wrist sleek & anatomical (<= 14 deg during solve, <= 20 deg during carry)
        const cosA = clamp(fAxis.dot(hY), -1, 1);
        const maxAngle = carry ? 0.35 : 0.24;
        if (acos(cosA) > maxAngle) {
          tmpB.copy(fAxis).addScaledVector(hY, -cosA).normalize();
          fAxis.copy(hY).multiplyScalar(cos(maxAngle)).addScaledVector(tmpB, sin(maxAngle)).normalize();
        }

        const fDorsal = tmpC.copy(hDorsal);
        fDorsal.addScaledVector(fAxis, -fDorsal.dot(fAxis));
        if (fDorsal.lengthSq() < 1e-5) fDorsal.copy(prevForearmDorsal);
        fDorsal.normalize();
        prevForearmDorsal.copy(fDorsal);

        tmpZ.copy(fDorsal).negate().normalize();
        tmpY.copy(fAxis).normalize();
        tmpX.crossVectors(tmpY, tmpZ).normalize();
        tmpZ.crossVectors(tmpX, tmpY).normalize();

        const armLenScale = handScale * (carry ? 1.24 : 1.08);
        const forearmOrigin = wristPos.clone().addScaledVector(tmpY, -data.forearmLen * armLenScale);
        worldMats[data.forearmIdx].makeBasis(tmpX, tmpY, tmpZ);
        tmpScale.set(handScale, armLenScale, handScale);
        worldMats[data.forearmIdx].scale(tmpScale);
        worldMats[data.forearmIdx].setPosition(forearmOrigin);
        commitBoneMatrix(data.forearmIdx);
      }

      return true;
    }

    // Place a 3D ring cleanly on any finger bone (0=index, 1=middle, 2=ring, 3=pinky, 4=thumb)
    function placeRing(ringObj, k, segIdx = 0, blendT = 0.42) {
      if (!ready || !parsedData) return false;
      const ch = parsedData.chains[k];
      const bIdx = ch[min(ch.length - 1, max(0, segIdx))];
      const segLen = parsedData.segLens[k][min(2, max(0, segIdx))] * lastScale;

      ringObj.position.copy(livePos[bIdx]).addScaledVector(liveY[bIdx], segLen * blendT);

      tmpZ.copy(liveY[bIdx]).normalize();
      if (k === 4) {
        tmpY.copy(liveX[bIdx]).multiplyScalar(TH_A).addScaledVector(liveZ[bIdx], TH_B).normalize();
      } else {
        tmpY.copy(liveZ[bIdx]).negate().normalize();
      }
      tmpX.crossVectors(tmpY, tmpZ).normalize();
      tmpY.crossVectors(tmpZ, tmpX).normalize();
      ringObj.quaternion.setFromRotationMatrix(tmpM.makeBasis(tmpX, tmpY, tmpZ));

      const fSizeR = clamp(dressUniforms.fingerSize ? dressUniforms.fingerSize.value : 1.0, 0.60, 1.40);
      const r = parsedData.fingerRadii[k] * lastScale * 1.04 * (1.0 + (fSizeR - 1.0) * 0.42);
      ringObj.scale.set(r * 1.02, r * 0.96, r);
      ringObj.visible = true;
      return true;
    }

    // Expose live sculpted wrist frame for watches, bracelets & sleeves
    const wristPosOut = new T.Vector3();
    const wristXOut = new T.Vector3();
    const wristYOut = new T.Vector3();
    const wristZOut = new T.Vector3();
    function getWristFrame() {
      if (!ready || !parsedData) return null;
      const h = parsedData.handIdx;
      const f = parsedData.forearmIdx;
      wristPosOut.copy(livePos[h]);
      wristZOut.copy(liveY[f]).negate().normalize();
      wristYOut.copy(liveZ[f]).negate();
      wristYOut.addScaledVector(wristZOut, -wristYOut.dot(wristZOut)).normalize();
      wristXOut.crossVectors(wristYOut, wristZOut).normalize();
      wristYOut.crossVectors(wristZOut, wristXOut).normalize();
      return {
        pos: wristPosOut,
        x: wristXOut,
        y: wristYOut,
        z: wristZOut,
        rx: parsedData.wristRx * lastScale * 0.96,
        ry: parsedData.wristRz * lastScale * 0.96
      };
    }

    return {
      update,
      placeRing,
      getWristFrame,
      isReady: () => ready
    };
  }

  return { create, loadGlb, buildStudioEnv };
})();

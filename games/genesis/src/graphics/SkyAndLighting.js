import * as THREE from 'three';

const SKY_VERT = `
varying vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SKY_FRAG = `
uniform vec3 uTopColor;
uniform vec3 uHorizonColor;
uniform vec3 uGroundColor;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
varying vec3 vWorldPos;

void main() {
  vec3 dir = normalize(vWorldPos);
  float h = clamp(dir.y, -0.25, 1.0);
  vec3 sky = mix(uHorizonColor, uTopColor, pow(max(h, 0.0), 0.55));
  if (h < 0.0) {
    sky = mix(uHorizonColor, uGroundColor, clamp(-h * 4.0, 0.0, 1.0));
  }
  float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
  // Subtle Mie scattering halo + crisp sun disc
  sky += uSunColor * pow(sunAmt, 10.0) * 0.42 * uSunIntensity;
  sky += uSunColor * pow(sunAmt, 96.0) * 0.85 * uSunIntensity;
  sky += vec3(1.0, 0.98, 0.92) * smoothstep(0.9985, 0.9996, sunAmt) * 2.2 * uSunIntensity;
  gl_FragColor = vec4(sky, 1.0);
}
`;

export class SkyAndLighting {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.timeOfDay = 16.4; // Golden afternoon sunlight matching visual reference
    this.autoCycle = false;
    this.cycleSpeed = 0.28; // hours per real minute when enabled
    this.windTime = 0;
    this.windStrength = 0.65;
    this.windDir = new THREE.Vector2(0.82, 0.57).normalize();

    this._sunDir = new THREE.Vector3();
    this._topColor = new THREE.Color();
    this._horizonColor = new THREE.Color();
    this._sunColor = new THREE.Color();
    this._fogColor = new THREE.Color();

    this._buildSkyDome();
    this._buildLights();
    this._buildSunShafts();
    this._buildIBL();
    this.setTimeOfDay(this.timeOfDay);
  }

  _buildSkyDome() {
    const geo = new THREE.SphereGeometry(120, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x4c7ea8) },
        uHorizonColor: { value: new THREE.Color(0xf2d3a8) },
        uGroundColor: { value: new THREE.Color(0x283229) },
        uSunDir: { value: new THREE.Vector3(0.6, 0.35, -0.6).normalize() },
        uSunColor: { value: new THREE.Color(0xffd7a1) },
        uSunIntensity: { value: 1.0 },
      },
    });
    this.skyMesh = new THREE.Mesh(geo, this.skyMat);
    this.skyMesh.frustumCulled = false;
    this.scene.add(this.skyMesh);
    this.scene.fog = new THREE.FogExp2(0xdac5a8, 0.0155);
  }

  _buildLights() {
    this.hemiLight = new THREE.HemisphereLight(0xcbe2f5, 0x4b5642, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe1b8, 2.8);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 65;
    const d = 19;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Subtle cool sky bounce / fill light
    this.fillLight = new THREE.DirectionalLight(0x88b9dc, 0.45);
    this.fillLight.position.set(-14, 10, 12);
    this.scene.add(this.fillLight);

    // Warm laboratory interior glow (brightens at dusk/night)
    this.labLight = new THREE.PointLight(0xffcb8c, 2.4, 14, 1.5);
    this.labLight.position.set(-10.5, 2.8, -5.5);
    this.scene.add(this.labLight);

    this.gardenLights = [];
    const bollardCoords = [
      [-6.5, 1.1, 4.5],
      [0.0, 1.1, 4.5],
      [6.5, 1.1, 4.5],
      [-5.5, 1.1, -6.5],
      [5.5, 1.1, -6.5],
    ];
    for (const [x, y, z] of bollardCoords) {
      const pl = new THREE.PointLight(0x7beed8, 0.0, 7.5, 1.8);
      pl.position.set(x, y, z);
      this.scene.add(pl);
      this.gardenLights.push(pl);
    }
  }

  _buildSunShafts() {
    // Subtle translucent volumetric sunbeam planes filtering through the eastern trees
    this.sunShaftsGroup = new THREE.Group();
    const shaftGeo = new THREE.PlaneGeometry(4.5, 18);
    const shaftCanvas = document.createElement('canvas');
    shaftCanvas.width = 64; shaftCanvas.height = 128;
    const ctx = shaftCanvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(255, 224, 168, 0.0)');
    g.addColorStop(0.25, 'rgba(255, 224, 168, 0.16)');
    g.addColorStop(0.7, 'rgba(255, 212, 150, 0.08)');
    g.addColorStop(1, 'rgba(255, 212, 150, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 128);

    // Soft horizontal fade
    ctx.globalCompositeOperation = 'destination-in';
    const hg = ctx.createLinearGradient(0, 0, 64, 0);
    hg.addColorStop(0, 'rgba(0,0,0,0)');
    hg.addColorStop(0.5, 'rgba(0,0,0,1)');
    hg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, 64, 128);

    this.shaftTex = new THREE.CanvasTexture(shaftCanvas);
    this.shaftMat = new THREE.MeshBasicMaterial({
      map: this.shaftTex,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const positions = [
      [8.5, 7.0, -7.5],
      [10.2, 6.8, -3.5],
      [7.2, 7.2, -10.0],
    ];
    for (const [x, y, z] of positions) {
      const m = new THREE.Mesh(shaftGeo, this.shaftMat);
      m.position.set(x, y, z);
      m.rotation.set(0.2, -0.45, 0.42);
      this.sunShaftsGroup.add(m);
    }
    this.scene.add(this.sunShaftsGroup);
  }

  _buildIBL() {
    if(this.renderer.flat)return;
    // Procedural PMREM environment map for realistic reflections on ceramic, dark glass visor, metal, and water
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(20, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0x9ec0d8, side: THREE.BackSide })
    );
    envScene.add(sky);

    // Warm sun patch in IBL
    const sunPatch = new THREE.Mesh(
      new THREE.CircleGeometry(4.5, 24),
      new THREE.MeshBasicMaterial({ color: 0xffe4b5, side: THREE.DoubleSide })
    );
    sunPatch.position.set(10, 8, -10);
    sunPatch.lookAt(0, 0, 0);
    envScene.add(sunPatch);

    // Green garden canopy bounce ring
    const gardenBounce = new THREE.Mesh(
      new THREE.CylinderGeometry(18, 18, 8, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x4c6844, side: THREE.BackSide })
    );
    gardenBounce.position.y = -3.5;
    envScene.add(gardenBounce);

    // Concrete wall reflection card
    const wallCard = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 10),
      new THREE.MeshBasicMaterial({ color: 0xbcb6aa, side: THREE.DoubleSide })
    );
    wallCard.position.set(-12, 2, 0);
    wallCard.lookAt(0, 2, 0);
    envScene.add(wallCard);

    this.envRT = pmrem.fromScene(envScene, 0.035);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();
  }

  setShadowQuality(size) {
    if (this.sunLight.shadow.mapSize.x === size) return;
    this.sunLight.shadow.mapSize.set(size, size);
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  setTimeOfDay(hours) {
    this.timeOfDay = ((hours % 24) + 24) % 24;
    // Solar elevation angle: sunrise ~6:00, noon 12:00, sunset ~18:30
    const sunPhase = (this.timeOfDay - 6) / 12; // 0 at 6am, 0.5 at noon, 1 at 6pm
    const elev = Math.sin(sunPhase * Math.PI);
    const azim = 0.55 + sunPhase * Math.PI * 0.78;
    const clampedElev = Math.max(-0.25, elev);

    this._sunDir.set(
      Math.cos(azim) * Math.cos(Math.max(0.08, clampedElev)),
      Math.max(0.14, clampedElev * 0.88),
      -Math.sin(azim) * Math.cos(Math.max(0.08, clampedElev))
    ).normalize();

    const dayFactor = THREE.MathUtils.smoothstep(elev, -0.1, 0.25);
    const goldenFactor = Math.exp(-Math.pow((elev - 0.22) / 0.22, 2));
    const nightFactor = 1 - dayFactor;

    this.sunLight.position.copy(this._sunDir).multiplyScalar(28);
    this.sunLight.intensity = 0.32 + dayFactor * 2.55;

    if (nightFactor > 0.6) {
      // Moonlit blue-silver night
      this._sunColor.setHex(0x8fb3dc);
      this._topColor.setHex(0x0b1524);
      this._horizonColor.setHex(0x1a2838);
      this._fogColor.setHex(0x131e2a);
    } else {
      this._sunColor.setHex(0xfff4e0).lerp(new THREE.Color(0xffb463), goldenFactor * 0.78);
      this._topColor.setHex(0x3a6fa3).lerp(new THREE.Color(0x284366), goldenFactor * 0.45);
      this._horizonColor.setHex(0xcbe0ee).lerp(new THREE.Color(0xf2c58d), goldenFactor * 0.82);
      this._fogColor.setHex(0xc5d5dc).lerp(new THREE.Color(0xdcc29e), goldenFactor * 0.75);
    }

    this.sunLight.color.copy(this._sunColor);
    this.hemiLight.intensity = 0.24 + dayFactor * 0.54;
    this.hemiLight.color.copy(this._horizonColor);
    this.hemiLight.groundColor.setHex(0x3d4838).lerp(new THREE.Color(0x131b1a), nightFactor);

    this.skyMat.uniforms.uTopColor.value.copy(this._topColor);
    this.skyMat.uniforms.uHorizonColor.value.copy(this._horizonColor);
    this.skyMat.uniforms.uSunDir.value.copy(this._sunDir);
    this.skyMat.uniforms.uSunColor.value.copy(this._sunColor);
    this.skyMat.uniforms.uSunIntensity.value = dayFactor * 0.95 + 0.12;

    if (this.scene.fog) {
      this.scene.fog.color.copy(this._fogColor);
      this.scene.fog.density = 0.0135 + goldenFactor * 0.004 + nightFactor * 0.005;
    }

    // Sun shafts shine brightest during golden hour
    this.shaftMat.opacity = Math.max(0, goldenFactor * 0.44 * dayFactor);
    this.sunShaftsGroup.visible = this.shaftMat.opacity > 0.02;

    // Laboratory interior & garden bollards glow warmly at dusk/night
    this.labLight.intensity = 1.6 + nightFactor * 3.4;
    for (const pl of this.gardenLights) {
      pl.intensity = nightFactor * 2.1;
    }
  }

  update(dt) {
    this.windTime += dt;
    if (this.autoCycle) {
      this.setTimeOfDay(this.timeOfDay + (dt / 60) * this.cycleSpeed * 8);
    }
  }

  dispose() {
    this.skyMesh.geometry.dispose();
    this.skyMat.dispose();
    this.shaftTex.dispose();
    this.shaftMat.dispose();
    this.sunShaftsGroup.traverse((o) => {
      if (o.isMesh) o.geometry.dispose();
    });
    if (this.envRT) this.envRT.dispose();
  }
}

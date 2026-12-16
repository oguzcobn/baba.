import * as THREE from 'three';
import { ResourceTracker } from '../core/ResourceTracker';
import { LightingRigBundle } from '../rendering/LightingRig';
import { BallPhysicsEngine } from '../physics/BallPhysicsEngine';
import { WeatherConditionId, WeatherStateSnapshot } from './VFXTypes';

interface WeatherLightingProfile {
  backgroundHex: number;
  fogHex: number;
  fogDensity: number;
  sunHex: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  fillHex: number;
  fillIntensity: number;
  envIntensity: number;
  wetPitch: boolean;
  rainActive: boolean;
}

const WEATHER_PROFILES: Record<WeatherConditionId, WeatherLightingProfile> = {
  sunny: {
    backgroundHex: 0x2a4563,
    fogHex: 0x3b536b,
    fogDensity: 0.0032,
    sunHex: 0xfff5e0,
    sunIntensity: 2.8,
    sunPos: [28, 46, 22],
    hemiSkyHex: 0xdff1ff,
    hemiGroundHex: 0x2c5030,
    hemiIntensity: 0.85,
    fillHex: 0x9ec5f0,
    fillIntensity: 0.55,
    envIntensity: 0.78,
    wetPitch: false,
    rainActive: false,
  },
  sunset: {
    backgroundHex: 0x1b2530,
    fogHex: 0x2c343d,
    fogDensity: 0.0042,
    sunHex: 0xffe6bd,
    sunIntensity: 2.55,
    sunPos: [34, 38, 24],
    hemiSkyHex: 0xfde8c8,
    hemiGroundHex: 0x29482e,
    hemiIntensity: 0.78,
    fillHex: 0x9ec5f0,
    fillIntensity: 0.52,
    envIntensity: 0.72,
    wetPitch: false,
    rainActive: false,
  },
  night: {
    backgroundHex: 0x090d16,
    fogHex: 0x101724,
    fogDensity: 0.0052,
    sunHex: 0xdbeafe,
    sunIntensity: 2.15,
    sunPos: [22, 42, 26],
    hemiSkyHex: 0x6b8bb8,
    hemiGroundHex: 0x16291c,
    hemiIntensity: 0.62,
    fillHex: 0x93c5fd,
    fillIntensity: 0.88,
    envIntensity: 0.52,
    wetPitch: false,
    rainActive: false,
  },
  overcast: {
    backgroundHex: 0x2c3540,
    fogHex: 0x3a4450,
    fogDensity: 0.0058,
    sunHex: 0xd9e2ec,
    sunIntensity: 1.75,
    sunPos: [24, 44, 18],
    hemiSkyHex: 0xcbd5e1,
    hemiGroundHex: 0x263f2a,
    hemiIntensity: 0.95,
    fillHex: 0xb0c4d8,
    fillIntensity: 0.68,
    envIntensity: 0.68,
    wetPitch: false,
    rainActive: false,
  },
  rain: {
    backgroundHex: 0x1a222d,
    fogHex: 0x24303e,
    fogDensity: 0.0072,
    sunHex: 0xc2d4e8,
    sunIntensity: 1.48,
    sunPos: [20, 40, 22],
    hemiSkyHex: 0x9bb1c9,
    hemiGroundHex: 0x1c3422,
    hemiIntensity: 0.85,
    fillHex: 0x8fb3d4,
    fillIntensity: 0.72,
    envIntensity: 0.6,
    wetPitch: true,
    rainActive: true,
  },
};

/**
 * Environmental weather controller supporting Sunny, Sunset, Night, Overcast, and Rain:
 * - Updates lighting rig, atmospheric fog, wet-pitch physics friction, and instanced rain streaks
 * - Zero heap allocations per frame during rain animation
 */
export class WeatherController {
  public readonly rainMesh: THREE.InstancedMesh;
  private readonly scene: THREE.Scene;
  private readonly lighting: LightingRigBundle | null;
  private readonly ballPhysics: BallPhysicsEngine | null;

  private readonly dropCount: number;
  private readonly dropX: Float32Array;
  private readonly dropY: Float32Array;
  private readonly dropZ: Float32Array;
  private readonly dropSpeed: Float32Array;
  private readonly dummy = new THREE.Object3D();

  private condition: WeatherConditionId = 'sunset';
  private wetPitch = false;

  constructor(
    scene: THREE.Scene,
    lighting: LightingRigBundle | null,
    ballPhysics: BallPhysicsEngine | null,
    tracker: ResourceTracker,
    dropCount = 480
  ) {
    this.scene = scene;
    this.lighting = lighting;
    this.ballPhysics = ballPhysics;
    this.dropCount = Math.max(60, dropCount);

    this.dropX = new Float32Array(this.dropCount);
    this.dropY = new Float32Array(this.dropCount);
    this.dropZ = new Float32Array(this.dropCount);
    this.dropSpeed = new Float32Array(this.dropCount);

    let seed = 0x9e3779b9;
    const rand = () => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return (seed >>> 0) / 0xffffffff;
    };

    for (let i = 0; i < this.dropCount; i++) {
      this.dropX[i] = (rand() - 0.5) * 44;
      this.dropY[i] = rand() * 18;
      this.dropZ[i] = (rand() - 0.5) * 30;
      this.dropSpeed[i] = 16 + rand() * 7;
    }

    const geo = tracker.track(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 4, 1));
    const mat = tracker.track(
      new THREE.MeshBasicMaterial({
        color: 0xcbe4ff,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      })
    );
    this.rainMesh = new THREE.InstancedMesh(geo, mat, this.dropCount);
    this.rainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    this.scene.add(this.rainMesh);
  }

  public setWeather(condition: WeatherConditionId, forceWetPitch?: boolean): void {
    this.condition = condition;
    const p = WEATHER_PROFILES[condition];
    this.wetPitch = forceWetPitch ?? p.wetPitch;

    this.scene.background = new THREE.Color(p.backgroundHex);
    this.scene.fog = new THREE.FogExp2(p.fogHex, p.fogDensity);
    this.scene.environmentIntensity = p.envIntensity;

    if (this.lighting) {
      this.lighting.sunLight.color.setHex(p.sunHex);
      this.lighting.sunLight.intensity = p.sunIntensity;
      this.lighting.sunLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);
      this.lighting.hemiLight.color.setHex(p.hemiSkyHex);
      this.lighting.hemiLight.groundColor.setHex(p.hemiGroundHex);
      this.lighting.hemiLight.intensity = p.hemiIntensity;
      this.lighting.fillLight.color.setHex(p.fillHex);
      this.lighting.fillLight.intensity = p.fillIntensity;
    }

    if (this.ballPhysics) {
      this.ballPhysics.setSurface(this.wetPitch ? 'wet_pitch' : 'dry_turf');
    }

    this.rainMesh.visible = p.rainActive;
  }

  public update(dt: number, focusX = 0, focusZ = 0): void {
    if (!this.rainMesh.visible) return;
    const safeDt = Math.max(0, Math.min(0.05, dt));
    const windX = -2.2;

    for (let i = 0; i < this.dropCount; i++) {
      let y = this.dropY[i]! - this.dropSpeed[i]! * safeDt;
      let x = this.dropX[i]! + windX * safeDt;
      let z = this.dropZ[i]!;

      if (y < 0.1) {
        y = 16 + (i % 7) * 0.4;
        x = focusX + (((i * 37) % 100) / 100 - 0.5) * 42;
        z = focusZ + (((i * 73) % 100) / 100 - 0.5) * 28;
      }

      this.dropX[i] = x;
      this.dropY[i] = y;
      this.dropZ[i] = z;

      this.dummy.position.set(x, y, z);
      this.dummy.rotation.set(0, 0, -0.14);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.rainMesh.setMatrixAt(i, this.dummy.matrix);
    }

    this.rainMesh.instanceMatrix.needsUpdate = true;
  }

  public isRainActive(): boolean {
    return this.rainMesh.visible;
  }

  public isWetPitch(): boolean {
    return this.wetPitch;
  }

  public getCondition(): WeatherConditionId {
    return this.condition;
  }

  public getSnapshot(): WeatherStateSnapshot {
    const p = WEATHER_PROFILES[this.condition];
    return {
      condition: this.condition,
      wetPitch: this.wetPitch,
      rainActive: p.rainActive,
      rainDropCount: p.rainActive ? this.dropCount : 0,
      fogDensity: p.fogDensity,
      sunIntensity: p.sunIntensity,
    };
  }
}

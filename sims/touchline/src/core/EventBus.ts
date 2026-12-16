export type GameStateId = 'Boot' | 'Menu' | 'Loading' | 'Match' | 'Replay' | 'Pause';

export interface PerformanceSnapshot {
  fps: number;
  frameTimeMs: number;
  p95FrameTimeMs: number;
  logicStepsLastFrame: number;
  physicsStepsLastFrame: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  presetId?: string;
  dynamicScale?: number;
}

export interface AssetProgressPayload {
  stage: string;
  loaded: number;
  total: number;
  ratio: number;
}

export interface AnimationEventPayload {
  playerId: string;
  state: string;
  eventType: string;
  foot?: 'left' | 'right';
  normalizedTime: number;
}

export interface PhysicsCollisionPayload {
  kind: 'ground' | 'goalpost' | 'crossbar' | 'net' | 'player' | 'adboard';
  colliderId: string;
  position: { x: number; y: number; z: number };
  normal: { x: number; y: number; z: number };
  impactSpeed: number;
}

export interface PhysicsGoalPayload {
  goalSide: -1 | 1;
  position: { x: number; y: number; z: number };
  ballSpeedMps: number;
}

export interface GameplayTouchPayload {
  playerId: string;
  touchType: 'close_control' | 'sprint_knock_on' | 'first_touch_trap';
  ballSpeedMps: number;
  touchDistanceM: number;
}

export interface GameplayKickPayload {
  playerId: string;
  profile: string;
  launchSpeedMps: number;
  accuracyFactor: number;
  angularErrorDeg: number;
}

export interface GameplayDuelPayload {
  kind: 'shoulder_challenge' | 'standing_tackle' | 'sliding_tackle';
  initiatorId: string;
  targetId: string;
  winnerId: string;
  wonBallCleanly: boolean;
  isFoul: boolean;
  foulSeverity: 'none' | 'free_kick' | 'yellow_card';
  targetReaction: 'none' | 'stumble' | 'fall';
  initiatorReaction: 'none' | 'stumble';
}

export interface GameplayFoulPayload {
  offenderId: string;
  victimId: string;
  severity: 'none' | 'free_kick' | 'yellow_card';
  position: { x: number; y: number; z: number };
}

export interface AIGKSavePayload {
  gkId: string;
  teamId: 'home' | 'away';
  saveType: 'catch' | 'parry';
  ballSpeedMps: number;
}

export interface ControlActionPayload {
  action: 'pass' | 'shoot' | 'through' | 'cross' | 'finesse' | 'switch' | 'press' | 'tackle' | 'slide';
  power: number;
  device: 'touch' | 'keyboard' | 'gamepad';
  latencyMs: number;
}

export interface ControlSwitchPayload {
  fromPlayerId: string | null;
  toPlayerId: string;
  reason: 'manual' | 'auto_pass' | 'auto_loose_ball' | 'kickoff';
}

export interface GameEventMap {
  'state:changed': { from: GameStateId | null; to: GameStateId };
  'loop:visibility': { hidden: boolean };
  'assets:progress': AssetProgressPayload;
  'assets:stageComplete': { stage: string };
  'perf:sample': PerformanceSnapshot;
  'engine:ready': { webgl2: boolean; rapierVersion: string };
  'engine:error': { source: string; message: string };
  'anim:sync': AnimationEventPayload;
  'physics:collision': PhysicsCollisionPayload;
  'physics:goal': PhysicsGoalPayload;
  'gameplay:touch': GameplayTouchPayload;
  'gameplay:kick': GameplayKickPayload;
  'gameplay:duel': GameplayDuelPayload;
  'gameplay:foul': GameplayFoulPayload;
  'ai:gkSave': AIGKSavePayload;
  'controls:action': ControlActionPayload;
  'controls:switch': ControlSwitchPayload;
  'controls:modeChanged': { mode: 'attack' | 'defense' };
  'camera:elevationChanged': { elevationDeg: number };
  'match:phaseChanged': { from: string; to: string; half: number; clockDisplay: string };
  'match:goal': { scoringTeam: 'home' | 'away'; scorerId: string | null; scorerName: string; minute: number; homeScore: number; awayScore: number; isPenalty: boolean };
  'match:setPiece': { kind: string; teamId: 'home' | 'away'; spot: { x: number; y: number; z: number } };
  'match:whistle': { reason: 'kickoff' | 'foul' | 'goal' | 'halftime' | 'fulltime' | 'penalty' | 'out_of_bounds' };
  'weather:changed': { condition: string; wetPitch: boolean };
  'replay:started': { goalSide: -1 | 1; speed: number };
  'replay:ended': { completed: boolean };
  'match:fulltime': { homeScore: number; awayScore: number; winner: 'home' | 'away' | 'draw'; decidedByPenalties: boolean };
}

type Handler<T> = (payload: T) => void;

export class EventBus<Events extends object = GameEventMap> {
  private readonly listeners = new Map<keyof Events, Set<Handler<unknown>>>();

  public on<K extends keyof Events>(event: K, handler: Handler<Events[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set<Handler<unknown>>();
      this.listeners.set(event, set);
    }
    set.add(handler as Handler<unknown>);
    return () => this.off(event, handler);
  }

  public once<K extends keyof Events>(event: K, handler: Handler<Events[K]>): () => void {
    const wrapper: Handler<Events[K]> = (payload) => {
      this.off(event, wrapper);
      handler(payload);
    };
    return this.on(event, wrapper);
  }

  public off<K extends keyof Events>(event: K, handler: Handler<Events[K]>): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(handler as Handler<unknown>);
    if (set.size === 0) {
      this.listeners.delete(event);
    }
  }

  public emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return;
    for (const fn of Array.from(set)) {
      (fn as Handler<Events[K]>)(payload);
    }
  }

  public listenerCount<K extends keyof Events>(event?: K): number {
    if (event !== undefined) {
      return this.listeners.get(event)?.size ?? 0;
    }
    let total = 0;
    for (const set of this.listeners.values()) {
      total += set.size;
    }
    return total;
  }

  public clear(): void {
    this.listeners.clear();
  }
}

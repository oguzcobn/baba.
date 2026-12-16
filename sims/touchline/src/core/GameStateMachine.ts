import { EventBus, GameEventMap, GameStateId } from './EventBus';

export interface StateHooks {
  onEnter?: (from: GameStateId | null) => void;
  onExit?: (to: GameStateId) => void;
}

const ALLOWED_TRANSITIONS: Readonly<Record<GameStateId, readonly GameStateId[]>> = {
  Boot: ['Menu', 'Loading'],
  Menu: ['Loading'],
  Loading: ['Match', 'Menu'],
  Match: ['Pause', 'Replay', 'Menu', 'Loading'],
  Replay: ['Match', 'Pause', 'Menu'],
  Pause: ['Match', 'Replay', 'Menu', 'Loading'],
};

export class GameStateMachine {
  private current: GameStateId;
  private previous: GameStateId | null = null;
  private readonly hooks = new Map<GameStateId, StateHooks>();
  private readonly bus: EventBus<GameEventMap>;

  constructor(bus: EventBus<GameEventMap>, initial: GameStateId = 'Boot') {
    this.bus = bus;
    this.current = initial;
  }

  public get state(): GameStateId {
    return this.current;
  }

  public get previousState(): GameStateId | null {
    return this.previous;
  }

  public register(state: GameStateId, hooks: StateHooks): void {
    this.hooks.set(state, hooks);
  }

  public canTransition(to: GameStateId): boolean {
    if (to === this.current) return false;
    return ALLOWED_TRANSITIONS[this.current].includes(to);
  }

  public transition(to: GameStateId): boolean {
    if (!this.canTransition(to)) {
      return false;
    }
    const from = this.current;
    this.hooks.get(from)?.onExit?.(to);
    this.previous = from;
    this.current = to;
    this.hooks.get(to)?.onEnter?.(from);
    this.bus.emit('state:changed', { from, to });
    return true;
  }
}

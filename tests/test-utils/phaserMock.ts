import { vi } from "vitest";

type Listener = (...args: unknown[]) => void;

export class MockEventEmitter {
  private listeners = new Map<string, Set<Listener>>();

  on(event: string, fn: Listener): this {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(fn);
    return this;
  }

  once(event: string, fn: Listener): this {
    const wrapper: Listener = (...args) => {
      this.off(event, wrapper);
      fn(...args);
    };
    return this.on(event, wrapper);
  }

  off(event: string, fn?: Listener): this {
    if (!fn) {
      this.listeners.delete(event);
    } else {
      this.listeners.get(event)?.delete(fn);
    }
    return this;
  }

  emit(event: string, ...args: unknown[]): boolean {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return false;
    for (const fn of [...set]) fn(...args);
    return true;
  }

  removeAllListeners(event?: string): this {
    if (event) this.listeners.delete(event);
    else this.listeners.clear();
    return this;
  }

  listenerCount(event: string): number {
    return this.listeners.get(event)?.size ?? 0;
  }
}

export interface MockBody {
  velocity: { x: number; y: number };
  position: { x: number; y: number };
  width: number;
  height: number;
  enable: boolean;
  setVelocity: ReturnType<typeof vi.fn>;
  setVelocityX: ReturnType<typeof vi.fn>;
  setVelocityY: ReturnType<typeof vi.fn>;
  setSize: ReturnType<typeof vi.fn>;
  setOffset: ReturnType<typeof vi.fn>;
  setImmovable: ReturnType<typeof vi.fn>;
  setCollideWorldBounds: ReturnType<typeof vi.fn>;
}

export function createMockBody(): MockBody {
  const body: MockBody = {
    velocity: { x: 0, y: 0 },
    position: { x: 0, y: 0 },
    width: 32,
    height: 32,
    enable: true,
    setVelocity: vi.fn((x: number, y: number) => {
      body.velocity.x = x;
      body.velocity.y = y;
      return body;
    }),
    setVelocityX: vi.fn((x: number) => {
      body.velocity.x = x;
      return body;
    }),
    setVelocityY: vi.fn((y: number) => {
      body.velocity.y = y;
      return body;
    }),
    setSize: vi.fn((w: number, h: number) => {
      body.width = w;
      body.height = h;
      return body;
    }),
    setOffset: vi.fn(),
    setImmovable: vi.fn(),
    setCollideWorldBounds: vi.fn(),
  };
  return body;
}

export class MockSprite {
  x = 0;
  y = 0;
  width = 32;
  height = 32;
  visible = true;
  active = true;
  rotation = 0;
  angle = 0;
  alpha = 1;
  texture = { key: "default" };
  setPosition = vi.fn((x: number, y: number) => {
    this.x = x;
    this.y = y;
    return this;
  });
  setVisible = vi.fn((v: boolean) => {
    this.visible = v;
    return this;
  });
  setActive = vi.fn((v: boolean) => {
    this.active = v;
    return this;
  });
  setRotation = vi.fn((r: number) => {
    this.rotation = r;
    return this;
  });
  setAngle = vi.fn((a: number) => {
    this.angle = a;
    return this;
  });
  setOrigin = vi.fn().mockReturnThis();
  setScale = vi.fn().mockReturnThis();
  setDisplaySize = vi.fn().mockReturnThis();
  setTexture = vi.fn((key: string) => {
    this.texture.key = key;
    return this;
  });
  setFrame = vi.fn().mockReturnThis();
  setDepth = vi.fn().mockReturnThis();
  setTint = vi.fn().mockReturnThis();
  setAlpha = vi.fn((a: number) => {
    this.alpha = a;
    return this;
  });
  destroy = vi.fn(() => {
    this.active = false;
  });
}

export class MockArcadeSprite extends MockSprite {
  body: MockBody = createMockBody();
  setVelocity = vi.fn((x: number, y: number) => {
    this.body.setVelocity(x, y);
    return this;
  });
  setVelocityX = vi.fn((x: number) => {
    this.body.setVelocityX(x);
    return this;
  });
  setVelocityY = vi.fn((y: number) => {
    this.body.setVelocityY(y);
    return this;
  });
  setImmovable = vi.fn().mockReturnThis();
  setCollideWorldBounds = vi.fn().mockReturnThis();
  setSize = vi.fn((w: number, h: number) => {
    this.body.setSize(w, h);
    return this;
  });
}

interface FactoryRegistry {
  sprite: ReturnType<typeof vi.fn>;
  image: ReturnType<typeof vi.fn>;
  graphics: ReturnType<typeof vi.fn>;
  text: ReturnType<typeof vi.fn>;
  group: ReturnType<typeof vi.fn>;
  container: ReturnType<typeof vi.fn>;
  circle: ReturnType<typeof vi.fn>;
}

interface PhysicsRegistry {
  add: {
    sprite: ReturnType<typeof vi.fn>;
    group: ReturnType<typeof vi.fn>;
    staticGroup: ReturnType<typeof vi.fn>;
    overlap: ReturnType<typeof vi.fn>;
    collider: ReturnType<typeof vi.fn>;
  };
  world: {
    setBounds: ReturnType<typeof vi.fn>;
  };
}

export class MockScene {
  events = new MockEventEmitter();
  scale = { width: 832, height: 880 };
  cameras = { main: { setBackgroundColor: vi.fn(), setBounds: vi.fn(), shake: vi.fn() } };
  input = {
    keyboard: {
      createCursorKeys: vi.fn(() => ({
        up: { isDown: false },
        down: { isDown: false },
        left: { isDown: false },
        right: { isDown: false },
        space: { isDown: false },
      })),
      addKey: vi.fn(() => ({ isDown: false, on: vi.fn(), off: vi.fn() })),
    },
    on: vi.fn(),
    off: vi.fn(),
  };
  time = {
    now: 0,
    delayedCall: vi.fn((_delay: number, cb: () => void) => {
      cb();
      return { remove: vi.fn() };
    }),
    addEvent: vi.fn(() => ({ remove: vi.fn(), destroy: vi.fn() })),
  };
  tweens = {
    add: vi.fn(() => ({ stop: vi.fn(), remove: vi.fn() })),
  };
  sound = {
    play: vi.fn(),
    add: vi.fn(() => ({ play: vi.fn(), stop: vi.fn(), destroy: vi.fn() })),
  };
  load = {
    image: vi.fn(),
    spritesheet: vi.fn(),
    audio: vi.fn(),
    json: vi.fn(),
  };
  scene = {
    start: vi.fn(),
    stop: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    launch: vi.fn(),
    restart: vi.fn(),
  };
  add: FactoryRegistry = {
    sprite: vi.fn(() => new MockSprite()),
    image: vi.fn(() => new MockSprite()),
    graphics: vi.fn(() => ({
      fillStyle: vi.fn().mockReturnThis(),
      fillRect: vi.fn().mockReturnThis(),
      fillCircle: vi.fn().mockReturnThis(),
      lineStyle: vi.fn().mockReturnThis(),
      strokeRect: vi.fn().mockReturnThis(),
      clear: vi.fn().mockReturnThis(),
      destroy: vi.fn(),
      setDepth: vi.fn().mockReturnThis(),
      setScale: vi.fn().mockReturnThis(),
      setAlpha: vi.fn().mockReturnThis(),
    })),
    text: vi.fn(() => ({
      setOrigin: vi.fn().mockReturnThis(),
      setText: vi.fn().mockReturnThis(),
      setStyle: vi.fn().mockReturnThis(),
      destroy: vi.fn(),
    })),
    group: vi.fn(() => ({
      add: vi.fn(),
      remove: vi.fn(),
      getChildren: vi.fn(() => []),
      clear: vi.fn(),
    })),
    container: vi.fn(() => ({ add: vi.fn(), destroy: vi.fn() })),
    circle: vi.fn(() => {
      const data = new Map<string, unknown>();
      const c: Record<string, unknown> = {
        x: 0,
        y: 0,
        radius: 6,
        alpha: 1,
        setPosition: vi.fn((x: number, y: number) => {
          c.x = x;
          c.y = y;
          return c;
        }),
        setRadius: vi.fn(() => c),
        setAlpha: vi.fn(() => c),
        setDepth: vi.fn(() => c),
        destroy: vi.fn(),
        setData: vi.fn((k: string, v: unknown) => {
          data.set(k, v);
          return c;
        }),
        getData: vi.fn((k: string) => data.get(k)),
      };
      return c;
    }),
  };
  physics: PhysicsRegistry = {
    add: {
      sprite: vi.fn(() => new MockArcadeSprite()),
      group: vi.fn(() => ({
        add: vi.fn(),
        getChildren: vi.fn(() => []),
        clear: vi.fn(),
      })),
      staticGroup: vi.fn(() => ({
        add: vi.fn(),
        getChildren: vi.fn(() => []),
        clear: vi.fn(),
      })),
      overlap: vi.fn(),
      collider: vi.fn(),
    },
    world: { setBounds: vi.fn() },
  };
  registry = {
    get: vi.fn(),
    set: vi.fn(),
  };
}

export function createMockScene(): MockScene {
  return new MockScene();
}

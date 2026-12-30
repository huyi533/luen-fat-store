/**
 * Mobile-First Floating Virtual Joystick & Right-Drag Camera Controller
 *
 * STRICTLY OBEYS LOCKED CONSTRAINT #1:
 * - Left 46% of screen: 140px dynamic floating circular virtual joystick (spawns on press, resets on release)
 * - Right side: drag to rotate camera (Drag Camera Look)
 * - Short tap (< 14px drag & < 320ms): raycast tap interaction in 3D world
 * - ZERO WASD, ZERO arrow keys, ZERO turn buttons, ZERO camera preset buttons
 */
export interface ControlCallbacks {
  onTapInteract: (clientX: number, clientY: number) => void;
  onUnlockAudio: () => void;
  isUiBlocking: () => boolean;
}

export class MobileFirstControls {
  private canvasEl: HTMLElement;
  private joyZone: HTMLElement;
  private joyKnob: HTMLElement;
  private cb: ControlCallbacks;

  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyDownTime = 0;
  private joyMoved = false;

  private lookPointerId: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;
  private lookStartX = 0;
  private lookStartY = 0;
  private lookDownTime = 0;

  public moveX = 0; // -1..1
  public moveY = 0; // -1..1 (positive = forward)
  public yaw = 0; // 0 looks toward -Z (shopfront)
  public pitch = -0.06;

  public joySize = 140;
  public lookSens = 1.0;
  public invertX = false;
  public invertY = false;

  constructor(
    canvasEl: HTMLElement,
    joyZone: HTMLElement,
    joyKnob: HTMLElement,
    cb: ControlCallbacks,
  ) {
    this.canvasEl = canvasEl;
    this.joyZone = joyZone;
    this.joyKnob = joyKnob;
    this.cb = cb;
    this.bindEvents();
    this.resetJoystickVisual();
  }

  public applySettings(joySize: number, lookSens: number, invertX: boolean, invertY: boolean): void {
    this.joySize = joySize;
    this.lookSens = lookSens;
    this.invertX = invertX;
    this.invertY = invertY;
    this.joyZone.style.width = `${joySize}px`;
    this.joyZone.style.height = `${joySize}px`;
    this.joyZone.style.marginLeft = `${-joySize / 2}px`;
    this.joyZone.style.marginTop = `${-joySize / 2}px`;
    const knobSize = Math.round(joySize * 0.42);
    this.joyKnob.style.width = `${knobSize}px`;
    this.joyKnob.style.height = `${knobSize}px`;
  }

  public releaseAll(): void {
    this.joyPointerId = null;
    this.lookPointerId = null;
    this.moveX = 0;
    this.moveY = 0;
    this.canvasEl.classList.remove('dragging');
    this.resetJoystickVisual();
  }

  private placeJoystickAt(px: number, py: number): void {
    const pad = this.joySize * 0.55;
    const clampedX = Math.max(pad, Math.min(window.innerWidth * 0.46, px));
    const clampedY = Math.max(pad + 56, Math.min(window.innerHeight - pad - 52, py));
    this.joyZone.style.left = `${clampedX}px`;
    this.joyZone.style.top = `${clampedY}px`;
    this.joyOriginX = clampedX;
    this.joyOriginY = clampedY;
  }

  private resetJoystickVisual(): void {
    this.joyZone.classList.remove('active');
    this.joyZone.style.left = `${Math.max(82, this.joySize * 0.64)}px`;
    this.joyZone.style.top = `${Math.max(200, window.innerHeight - Math.max(138, this.joySize))}px`;
    this.joyKnob.style.transform = 'translate(0px, 0px)';
  }

  private bindEvents(): void {
    this.canvasEl.addEventListener('pointerdown', (e: PointerEvent) => {
      this.cb.onUnlockAudio();
      if (this.cb.isUiBlocking()) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      const isLeftHalf = e.clientX <= window.innerWidth * 0.46;

      if (isLeftHalf && this.joyPointerId === null) {
        this.joyPointerId = e.pointerId;
        this.joyDownTime = performance.now();
        this.joyMoved = false;
        this.placeJoystickAt(e.clientX, e.clientY);
        this.joyZone.classList.add('active');
        this.joyKnob.style.transform = 'translate(0px, 0px)';
        try {
          this.canvasEl.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      } else if (this.lookPointerId === null) {
        this.lookPointerId = e.pointerId;
        this.lookStartX = e.clientX;
        this.lookStartY = e.clientY;
        this.lookLastX = e.clientX;
        this.lookLastY = e.clientY;
        this.lookDownTime = performance.now();
        this.canvasEl.classList.add('dragging');
        try {
          this.canvasEl.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
    });

    this.canvasEl.addEventListener('pointermove', (e: PointerEvent) => {
      if (e.pointerId === this.joyPointerId) {
        const dx = e.clientX - this.joyOriginX;
        const dy = e.clientY - this.joyOriginY;
        const maxR = this.joySize * 0.38;
        const dist = Math.hypot(dx, dy);
        if (dist > 8) this.joyMoved = true;
        const clamped = Math.min(dist, maxR);
        const angle = Math.atan2(dy, dx);
        const kx = Math.cos(angle) * clamped;
        const ky = Math.sin(angle) * clamped;
        this.joyKnob.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;
        const norm = clamped / maxR;
        if (norm < 0.12) {
          this.moveX = 0;
          this.moveY = 0;
        } else {
          this.moveX = (kx / maxR);
          this.moveY = -(ky / maxR); // up on joystick = forward
        }
      } else if (e.pointerId === this.lookPointerId) {
        const dx = e.clientX - this.lookLastX;
        const dy = e.clientY - this.lookLastY;
        this.lookLastX = e.clientX;
        this.lookLastY = e.clientY;
        const mult = 0.0046 * this.lookSens;
        const sx = this.invertX ? 1 : -1;
        const sy = this.invertY ? 1 : -1;
        this.yaw += dx * mult * sx;
        this.pitch = Math.max(-0.72, Math.min(0.68, this.pitch + dy * mult * sy));
      }
    });

    const onEnd = (e: PointerEvent) => {
      if (e.pointerId === this.joyPointerId) {
        const dt = performance.now() - this.joyDownTime;
        const wasTap = !this.joyMoved && dt < 280;
        this.joyPointerId = null;
        this.moveX = 0;
        this.moveY = 0;
        this.resetJoystickVisual();
        if (wasTap && !this.cb.isUiBlocking()) {
          this.cb.onTapInteract(e.clientX, e.clientY);
        }
      } else if (e.pointerId === this.lookPointerId) {
        const dist = Math.hypot(e.clientX - this.lookStartX, e.clientY - this.lookStartY);
        const dt = performance.now() - this.lookDownTime;
        this.lookPointerId = null;
        this.canvasEl.classList.remove('dragging');
        if (dist < 14 && dt < 340 && !this.cb.isUiBlocking()) {
          this.cb.onTapInteract(e.clientX, e.clientY);
        }
      }
    };

    this.canvasEl.addEventListener('pointerup', onEnd);
    this.canvasEl.addEventListener('pointercancel', onEnd);
    window.addEventListener('blur', () => this.releaseAll());
    window.addEventListener('resize', () => {
      if (this.joyPointerId === null) this.resetJoystickVisual();
    });
  }
}

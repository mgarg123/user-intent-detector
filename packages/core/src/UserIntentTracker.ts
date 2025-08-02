/**
 * Types of user intent.
 */
export type UserIntent =
  | 'browsing'
  | 'idle'
  | 'exiting'
  | 'confused'
  | 'hesitation'
  | 'engaged';

/**
 * Structure of intent data emitted by the tracker.
 */
export interface IntentData {
  intent: UserIntent;
  confidence: number; // 0–1, how sure the tracker is about the intent
  idleTime: number;   // ms, time since last interaction
  timestamp: number;  // ms since epoch, when this intent was recorded
  metadata?: Record<string, any>; // Extensible field for future scores or data
}

type IntentCallback = (data: IntentData) => void;

/**
 * Tracks user behavior to infer intent like idleness, engagement, hesitation, confusion, etc.
 */
export class UserIntentTracker {
  private idleTimeout = 10000;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private lastInteraction = Date.now();
  private callbacks: Set<IntentCallback> = new Set();
  private currentIntent: UserIntent = 'browsing';
  private currentConfidence = 0.9;
  private lastEmittedIdleTime = 0;
  private lastIntentEmittedAt = 0;

  private recentMouseMoves: { x: number; y: number; time: number }[] = [];
  private inputFocusTimestamps = new Map<Element, number>();
  private recentScrollPositions: number[] = [];
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  private activityCount = 0;
  private activityWindowDuration = 5000;
  private engagementThreshold = 5;
  private activityWindowTimer: ReturnType<typeof setTimeout> | null = null;

  private lastScrollTime = 0;
  private scrollDebounceDelay = 100; // ms
  private debug: boolean;
  private isDestroyed = false;

  constructor(private options: { idleTimeout?: number; debug?: boolean } = {}) {
    this.idleTimeout = options.idleTimeout ?? 10000;
    this.debug = options.debug ?? false;

    // Bind all methods to ensure correct `this` context
    this.handleActivity = this.handleActivity.bind(this);
    this.handleMouseLeave = this.handleMouseLeave.bind(this);
    this.handleBeforeUnload = this.handleBeforeUnload.bind(this);
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleScroll = this.handleScroll.bind(this);
    this.handleInputFocus = this.handleInputFocus.bind(this);
    this.handleInputBlur = this.handleInputBlur.bind(this);
  }

  /**
   * Starts tracking user activity and monitoring intent.
   */
  start() {
    if (this.isDestroyed) {
      throw new Error('Cannot start a destroyed UserIntentTracker instance');
    }

    window.addEventListener('mousemove', this.handleActivity);
    window.addEventListener('scroll', this.handleScroll);
    window.addEventListener('keydown', this.handleActivity);
    window.addEventListener('mouseleave', this.handleMouseLeave);
    window.addEventListener('beforeunload', this.handleBeforeUnload);
    window.addEventListener('mousemove', this.handleMouseMove);
    document.addEventListener('focusin', this.handleInputFocus);
    document.addEventListener('focusout', this.handleInputBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.heartbeatTimer = setInterval(() => {
      const idleTime = Date.now() - this.lastInteraction;
      const now = Date.now();

      // Emit passive 'browsing' if page is visible and no recent intent
      if (
        document.visibilityState === 'visible' &&
        now - this.lastIntentEmittedAt > 5000 &&
        this.currentIntent !== 'browsing'
      ) {
        this.updateIntent('browsing', 0.5);
      } else {
        // Emit current intent
        const data: IntentData = {
          intent: this.currentIntent,
          confidence: this.currentConfidence,
          idleTime,
          timestamp: now,
        };
        this.emitIntent(data);
      }
    }, 5000);

    this.resetIdleTimer();
  }

  /**
   * Stops all listeners and tracking.
   */
  stop() {
    if (this.isDestroyed) return;

    window.removeEventListener('mousemove', this.handleActivity);
    window.removeEventListener('scroll', this.handleScroll);
    window.removeEventListener('keydown', this.handleActivity);
    window.removeEventListener('mouseleave', this.handleMouseLeave);
    window.removeEventListener('beforeunload', this.handleBeforeUnload);
    window.removeEventListener('mousemove', this.handleMouseMove);
    document.removeEventListener('focusin', this.handleInputFocus);
    document.removeEventListener('focusout', this.handleInputBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    if (this.idleTimer) clearTimeout(this.idleTimer);
    if (this.activityWindowTimer) clearTimeout(this.activityWindowTimer);

    // Clear stored data
    this.recentMouseMoves = [];
    this.recentScrollPositions = [];
    this.inputFocusTimestamps.clear();
    this.activityCount = 0;
    this.currentIntent = 'browsing';
    this.currentConfidence = 0.9;
    this.lastInteraction = Date.now();
    this.lastEmittedIdleTime = 0;
    this.lastIntentEmittedAt = 0;
  }

  /**
   * Completely destroys the tracker, clearing all state and preventing reuse.
   */
  destroy() {
    this.stop();
    this.callbacks.clear();
    this.isDestroyed = true;
  }

  /**
   * Registers a callback to receive intent updates.
   */
  onChange(callback: IntentCallback) {
    if (this.isDestroyed) {
      throw new Error('Cannot register callback on a destroyed UserIntentTracker instance');
    }
    this.callbacks.add(callback);
  }

  /**
   * Removes a registered callback.
   */
  removeCallback(callback: IntentCallback) {
    this.callbacks.delete(callback);
  }

  /**
   * Internal: Called on generic user activity like scroll/keypress.
   */
  private handleActivity(_e: Event) {
    if (this.isDestroyed) return;

    this.lastInteraction = Date.now();
    this.activityCount++;

    if (!this.activityWindowTimer) {
      this.activityWindowTimer = setTimeout(() => {
        if (this.activityCount >= this.engagementThreshold) {
          this.updateIntent('engaged', Math.min(0.95, 0.7 + this.activityCount * 0.05));
        } else if (this.currentIntent !== 'browsing') {
          this.updateIntent('browsing', 0.9);
        }

        this.activityCount = 0;
        this.activityWindowTimer = null;
      }, this.activityWindowDuration);
    }

    if (this.currentIntent !== 'browsing' && this.currentIntent !== 'engaged') {
      this.updateIntent('browsing', 0.9);
    }

    this.resetIdleTimer();
  }

  /**
   * Internal: Tracks mouse leaving the viewport (possible exit intent).
   */
  private handleMouseLeave(e: MouseEvent) {
    if (this.isDestroyed) return;

    if (!e.relatedTarget && e.clientY <= 0) {
      this.updateIntent('exiting', 0.95);
    }
  }

  /**
   * Internal: Detects unload to trigger exit intent.
   */
  private handleBeforeUnload() {
    if (this.isDestroyed) return;

    this.updateIntent('exiting', 1);
  }

  /**
   * Internal: Detects browser tab becoming hidden.
   */
  private handleVisibilityChange() {
    if (this.isDestroyed) return;

    if (document.visibilityState === 'hidden') {
      this.updateIntent('exiting', 0.85);
    }
  }

  /**
   * Internal: Detects focus on input fields.
   */
  private handleInputFocus(e: FocusEvent) {
    if (this.isDestroyed) return;

    this.inputFocusTimestamps.set(e.target as Element, Date.now());
  }

  /**
   * Internal: Detects short focus durations to infer hesitation.
   */
  private handleInputBlur(e: FocusEvent) {
    if (this.isDestroyed) return;

    const now = Date.now();
    const start = this.inputFocusTimestamps.get(e.target as Element);
    if (start && now - start < 2000) {
      this.updateIntent('hesitation', 0.6, { hesitationScore: (2000 - (now - start)) / 2000 });
    }
    this.inputFocusTimestamps.delete(e.target as Element);
  }

  /**
   * Internal: Detects frequent scroll direction changes (confusion).
   */
  private handleScroll() {
    if (this.isDestroyed) return;

    const now = Date.now();
    if (now - this.lastScrollTime < this.scrollDebounceDelay) return;
    this.lastScrollTime = now;

    const y = window.scrollY;
    this.recentScrollPositions.push(y);
    if (this.recentScrollPositions.length > 6)
      this.recentScrollPositions.shift();

    const upsAndDowns = this.recentScrollPositions
      .slice(1)
      .map((val, i) => val - this.recentScrollPositions[i])
      .filter(delta => Math.abs(delta) > 50)
      .map(delta => delta > 0 ? 'down' : 'up');

    if (upsAndDowns.length >= 4 && new Set(upsAndDowns.slice(-4)).size > 1) {
      this.updateIntent('confused', 0.75, { confusedScore: upsAndDowns.length / 6 });
    }

    this.handleActivity(new Event('scroll'));
  }

  /**
   * Internal: Tracks jittery or minimal mouse movement to infer confusion.
   */
  private handleMouseMove(e: MouseEvent) {
    if (this.isDestroyed) return;

    const now = Date.now();
    this.recentMouseMoves.push({ x: e.clientX, y: e.clientY, time: now });
    this.recentMouseMoves = this.recentMouseMoves.filter(m => now - m.time < 5000);

    if (this.recentMouseMoves.length > 10) {
      const movement = this.recentMouseMoves.reduce((acc, curr, i, arr) => {
        if (i === 0) return acc;
        const prev = arr[i - 1];
        return acc + Math.hypot(curr.x - prev.x, curr.y - prev.y);
      }, 0);

      if (movement < 100) {
        this.updateIntent('confused', 0.7, { confusedScore: 100 / (movement + 1) });
      }
    }

    this.handleActivity(e);
  }

  /**
   * Internal: Resets idle detection timer.
   */
  private resetIdleTimer() {
    if (this.isDestroyed) return;

    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      const idleDuration = Date.now() - this.lastInteraction;
      this.updateIntent('idle', Math.min(0.9, 0.8 + idleDuration / 100000));
    }, this.idleTimeout);
  }

  /**
   * Internal: Emits intent data to callbacks and logs if debug is enabled.
   */
  private emitIntent(data: IntentData) {
    if (this.isDestroyed) return;

    if (this.debug) {
      console.debug('Intent Update:', data);
    }
    this.callbacks.forEach(cb => cb(data));
    this.lastIntentEmittedAt = data.timestamp;
  }

  /**
   * Internal: Updates intent and emits if changed or if confidence/idleTime differs significantly.
   */
  private updateIntent(intent: UserIntent, confidence: number, metadata: Record<string, any> = {}) {
    if (this.isDestroyed) return;

    const idleTime = Date.now() - this.lastInteraction;
    const confidenceDiff = Math.abs(this.currentConfidence - confidence);
    const idleTimeDiff = Math.abs(this.lastEmittedIdleTime - idleTime);

    // Emit if intent changed, confidence changed significantly, or idleTime changed significantly
    if (
      this.currentIntent !== intent ||
      confidenceDiff > 0.05 ||
      idleTimeDiff > 1000 // Emit if idleTime changes by more than 1 second
    ) {
      this.currentIntent = intent;
      this.currentConfidence = confidence;
      this.lastEmittedIdleTime = idleTime;

      const data: IntentData = {
        intent,
        confidence,
        idleTime,
        timestamp: Date.now(),
        metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
      };

      this.emitIntent(data);
    }
  }
}
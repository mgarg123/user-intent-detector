# 🧠 user-intent-detector

> Detect user intent like idling, exiting, hesitation, confusion, and engagement using simple hooks and event tracking.

This monorepo contains:

- **`@user-intent-detector/core`** – Framework-agnostic logic to detect user behavior.
- **`@user-intent-detector/react`** – React Hook that makes it easy to track user intent in React apps.

---

## 🔧 Features

- 🖱️ Exit intent detection (cursor leaves top viewport)
- 💤 Idle detection after inactivity
- 🤔 Hesitation and confusion tracking (based on mouse & input behavior)
- ⚛️ React-friendly API via `useUserIntent`
- 🌐 Framework-agnostic `core` package
- 📊 Confidence scoring with metadata insights
- 🪶 Lightweight & extensible

---

## 📦 Packages

| Package | Description | Version |
|--------|-------------|---------|
| [`@user-intent-detector/core`](#-user-intent-detectorcore) | Vanilla JS tracker logic | ![npm](https://img.shields.io/npm/v/@user-intent-detector/core) |
| [`@user-intent-detector/react`](#-user-intent-detectorreact) | React Hook for user intent | ![npm](https://img.shields.io/npm/v/@user-intent-detector/react) |

---

## 📥 Installation

### React (includes core)
```bash
npm install @user-intent-detector/react
```

### Core only (framework-agnostic)
```bash
npm install @user-intent-detector/core
```

---

## ⚡ Quick Start

### React Example

```tsx
import { useUserIntent } from '@user-intent-detector/react';

function App() {
  const intent = useUserIntent();

  return (
    <div>
      <p>Intent: {intent.intent}</p>
      <p>Confidence: {intent.confidence.toFixed(2)}</p>
      <p>Idle Time: {intent.idleTime} ms</p>
      <pre>{JSON.stringify(intent.metadata, null, 2)}</pre>
    </div>
  );
}
```

---

### Core JS Example

```ts
import { UserIntentTracker } from '@user-intent-detector/core';

const tracker = new UserIntentTracker({
  idleTimeout: 15000,
  debug: true,
});

tracker.onChange((data) => {
  console.log('Intent:', data.intent, 'Confidence:', data.confidence);
  console.log('Metadata:', data.metadata);
});

tracker.start();
```

---

## 🧠 Intent Types

```ts
type UserIntent =
  | 'browsing'
  | 'idle'
  | 'exiting'
  | 'confused'
  | 'hesitation'
  | 'engaged';
```

---

## 📊 Intent Data Structure

```ts
interface IntentData {
  intent: UserIntent;
  confidence: number;     // 0–1
  idleTime: number;       // ms since last user activity
  timestamp: number;      // epoch ms
  metadata?: Record<string, any>; // Optional insights (e.g., scores)
}
```

### Example Metadata Values

- `{ hesitationScore: 0.8 }` – how hesitant the user seemed when blurring an input
- `{ confusedScore: 1.5 }` – based on erratic scrolling or jittery mouse
- `{}` – optional, not always populated

---

## 🧰 API: `UserIntentTracker` (Core)

```ts
new UserIntentTracker(options?: {
  idleTimeout?: number;  // Default: 10000 ms
  debug?: boolean;       // Logs to console
});
```

### Methods

| Method | Description |
|--------|-------------|
| `start()` | Start listening to user behavior |
| `stop()` | Pause tracking and remove listeners |
| `destroy()` | Clean up all state, unreusable |
| `onChange(callback)` | Register listener for intent changes |
| `removeCallback(callback)` | Deregister listener |

---

## 🪝 `useUserIntent()` Hook (React)

```tsx
const {
  intent,
  confidence,
  idleTime,
  timestamp,
  metadata,
} = useUserIntent();
```

---

## 🧪 Local Dev

```bash
pnpm install
pnpm build
```

To test locally or contribute.

---

## 📤 Publishing

Each package is versioned independently.

```bash
# Core
cd packages/core
npm version patch
npm publish --access public

# React
cd ../react
npm version patch
npm publish --access public
```

---

## 🪪 License

MIT © 2025 Manish Garg

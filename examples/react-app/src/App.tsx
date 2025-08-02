import React, { useCallback } from 'react';
import { useUserIntent } from '@user-intent-detector/react';
import type {IntentData, UseUserIntentOptions} from '@user-intent-detector/react'

function App() {
  // Memoize callbacks to prevent unnecessary re-renders
  const onExit = useCallback((data: IntentData) => {
    console.log('User is exiting:', data);
    alert('Are you sure you want to leave?');
  }, []);

  const onIdle = useCallback((data: IntentData) => {
    console.log('User is idle:', data);
  }, []);

  const onBrowsing = useCallback((data: IntentData) => {
    console.log('User is browsing:', data);
  }, []);

  const onConfused = useCallback((data: IntentData) => {
    console.log('User is confused:', data);
  }, []);

  const onHesitation = useCallback((data: IntentData) => {
    console.log('User is hesitating:', data);
  }, []);

  const onEngaged = useCallback((data: IntentData) => {
    console.log('User is engaged:', data);
  }, []);

  const options: UseUserIntentOptions = {
    idleTimeout: 15000, // 15 seconds
    debug: true, // Enable debug logging
    onExit,
    onIdle,
    onBrowsing,
    onConfused,
    onHesitation,
    onEngaged,
  };

  const intentData = useUserIntent(options);

  return (
    <div style={{ padding: '2rem', fontFamily: 'Arial, sans-serif' }}>
      <h1>🧠 User Intent Detector</h1>
      <div style={{ marginBottom: '1rem' }}>
        <h2>Current Intent</h2>
        <p>
          <strong>Intent:</strong> {intentData.intent}<br />
          <strong>Confidence:</strong> {(intentData.confidence * 100).toFixed(1)}%<br />
          <strong>Idle Time:</strong> {(intentData.idleTime / 1000).toFixed(1)} seconds<br />
          <strong>Timestamp:</strong> {new Date(intentData.timestamp).toLocaleTimeString()}
        </p>
        {intentData.metadata && (
          <div>
            <h3>Metadata</h3>
            <pre style={{ background: '#f0f0f0', padding: '1rem', borderRadius: '4px' }}>
              {JSON.stringify(intentData.metadata, null, 2)}
            </pre>
          </div>
        )}
      </div>
      <div style={{ marginBottom: '1rem' }}>
        <h2>Test Interactions</h2>
        <p>Try these to trigger different intents:</p>
        <ul>
          <li>Move mouse rapidly or scroll up/down repeatedly to trigger <strong>confused</strong>.</li>
          <li>Focus and blur an input quickly to trigger <strong>hesitation</strong>.</li>
          <li>Perform multiple actions (click, scroll) to trigger <strong>engaged</strong>.</li>
          <li>Leave the page or move the mouse to the top to trigger <strong>exiting</strong>.</li>
          <li>Stay inactive for 15 seconds to trigger <strong>idle</strong>.</li>
        </ul>
        <input
          type="text"
          placeholder="Focus and blur quickly to test hesitation"
          style={{ padding: '0.5rem', marginTop: '0.5rem' }}
        />
      </div>
    </div>
  );
}

export default App;
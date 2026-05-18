import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { RealtimeClient, type ConnectionState, type RealtimeEvent } from '../lib/websocket-client';
import { useAuth } from '../auth/auth-context';

// --- Context ---

interface RealtimeContextValue {
  client: RealtimeClient;
  state: ConnectionState;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

/** Provider that creates and manages the WebSocket connection. */
export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  // useState's lazy initializer creates the client exactly once and survives
  // for the lifetime of the provider. useRef + lazy-init-during-render works
  // too, but trips eslint-plugin-react-hooks' "no refs during render" rule.
  // useMemo is unsafe — React may discard memoized values, which would drop
  // the live WebSocket connection.
  const [client] = useState(() => new RealtimeClient());
  const [state, setState] = useState<ConnectionState>('disconnected');
  const { token } = useAuth();

  // Mirror the client's state into React. onStateChange fires immediately
  // with the current state, so subscription order vs. connect doesn't matter.
  useEffect(() => client.onStateChange(setState), [client]);

  // Connect when a token is present; disconnect on logout, token change, or
  // unmount. RealtimeClient.connect() does not close an existing socket
  // before opening a new one, so the cleanup is what prevents stacked
  // WebSockets across a login → logout → login sequence.
  useEffect(() => {
    if (!token) return;
    client.connect(token);
    return () => {
      client.disconnect();
    };
  }, [client, token]);

  return (
    <RealtimeContext.Provider value={{ client, state }}>
      {children}
    </RealtimeContext.Provider>
  );
}

// --- Hooks ---

/** Access the realtime client and connection state. */
export function useRealtime(): RealtimeContextValue {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    // Return a dummy when no provider (e.g., during SSR or tests)
    return { client: new RealtimeClient(), state: 'disconnected' };
  }
  return ctx;
}

/** Whether the WebSocket is currently connected. */
export function useRealtimeConnected(): boolean {
  const { state } = useRealtime();
  return state === 'connected';
}

/**
 * Subscribe to a channel and listen for specific event types.
 * Automatically subscribes on mount and unsubscribes on unmount.
 * Re-subscribes when channel or event types change.
 */
export function useRealtimeSubscription(
  channel: string | null,
  eventTypes: string[],
  callback: (event: RealtimeEvent) => void,
): void {
  const { client } = useRealtime();
  // Keep latest callback in a ref so the stable wrapper below doesn't have to
  // change identity (which would re-subscribe). Assign in an effect rather
  // than during render to avoid mutating a ref while React is rendering.
  // Safe because stableCallback is only invoked by async WebSocket events,
  // not synchronously during render.
  const callbackRef = useRef(callback);
  useEffect(() => {
    callbackRef.current = callback;
  });

  const stableCallback = useCallback((event: RealtimeEvent) => {
    callbackRef.current(event);
  }, []);

  useEffect(() => {
    if (!channel) return;

    client.subscribe(channel);

    const unsubscribers = eventTypes.map((type) => client.on(type, (event) => {
      // Only fire if the event is for our channel
      if (event.channel === channel) {
        stableCallback(event);
      }
    }));

    return () => {
      for (const unsub of unsubscribers) {
        unsub();
      }
      client.unsubscribe(channel);
    };
  }, [client, channel, eventTypes.join(','), stableCallback]);
}

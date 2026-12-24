import { PROTOCOL_VERSION } from '@phonebridge/protocol';

export function App() {
  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: 24 }}>
      <h1>PhoneBridge</h1>
      <p>Pairing screen coming next. Protocol version: {PROTOCOL_VERSION}</p>
    </main>
  );
}

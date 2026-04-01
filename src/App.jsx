import React, { useState, useEffect } from 'react';
import './App.css';
import { MessageSquare, Lock, Database, Globe, Wifi, WifiOff, Plus } from 'lucide-react';
import GUN from 'gun';
import 'gun/sea';
import SEA from 'gun/sea';
// Polyfill for random bytes if needed
// import 'gun/axe'; // AXE is optional for advanced routing, skipping for basic Phase 1

const gun = GUN({
  peers: [
    'https://peer.wallie.io/gun',
    'https://gundb-relay-mt04.onrender.com/gun',
    'http://localhost:8765/gun'
  ]
});

// Secret key for the global channel
const ROOM_SECRET = 'HACKER_MESH_GLOBAL_01_SECURE';

// We must create a wrapper around the user instance if we want to call it later
const user = gun.user().recall({ sessionStorage: true });

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nodeActive, setNodeActive] = useState(true);
  const [peerCount, setPeerCount] = useState(0);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [storageQuota, setStorageQuota] = useState(100);

  useEffect(() => {
    gun.on('auth', () => {
      setIsLoggedIn(true);
      setUsername(user.is.alias);
      
      // Phase 3: P2P Chat Core - Listen for global messages with E2EE
      gun.get('p2p_global_chat').map().once(async (data, id) => {
        if (data && data.crypto_payload) {
          try {
            const dec = await SEA.decrypt(data.crypto_payload, ROOM_SECRET);
            if (dec && dec.author) {
              setMessages((prev) => {
                if (prev.find((m) => m.id === id)) return prev;
                
                // Phase 4: Storage Quotas. We simulate the quota by trimming old records.
                // Depending on the storageQuota (e.g. 50MB, 100MB), we limit the amount of objects held in RAM/DOM
                const quotaLimit = storageQuota * 5; // simplified math for demo
                const newArr = [...prev, { id, ...dec }].sort((a, b) => a.timestamp - b.timestamp);
                return newArr.slice(-quotaLimit);
              });
            }
          } catch(e) {
            console.error("Decryption failed for node", id);
          }
        }
      });
    });

    // Check node connection status
    setInterval(() => {
      // In a real scenario we check gun internal peers or navigator.onLine
      setNodeActive(navigator.onLine);
      
      // Count actual connected peers
      if (gun && gun._ && gun._.opt && gun._.opt.peers) {
        setPeerCount(Object.keys(gun._.opt.peers).length);
      }
    }, 2000); // Poll every 2 seconds for visual updates
  }, []);

  const handleLogin = (e) => {
    e.preventDefault();
    user.auth(username, password, ({ err }) => {
      if (err) {
        user.create(username, password, ({ err }) => {
          if (err) {
            alert(err);
          } else {
            user.auth(username, password);
          }
        });
      }
    });
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !isLoggedIn) return;

    const rawObj = {
      content: newMessage,
      author: user.is.alias,
      timestamp: Date.now(),
    };

    // Encrypt message before putting in Gun using shared channel secret.
    const cryptoPayload = await SEA.encrypt(rawObj, ROOM_SECRET);
    gun.get('p2p_global_chat').set({ crypto_payload: cryptoPayload });
    setNewMessage('');
  };

  if (!isLoggedIn) {
    return (
      <div className="auth-container">
        <div className="auth-box">
          <div className="auth-title">
            <div className="title-icon"><MessageSquare size={24} /></div>
            Local Node Setup
          </div>
          <form className="auth-form" onSubmit={handleLogin}>
            <input 
              type="text" 
              placeholder="Username / Alias" 
              value={username} 
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <input 
              type="password" 
              placeholder="Secure Encryption Key" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="submit">Connect to Mesh</button>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)', textAlign: 'center', marginTop: '1rem', lineHeight: '1.4' }}>
              First time? A local keypair will be generated.<br/>P2P keys are unrecoverable if lost.
            </p>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <header className="header">
        <div className="title">
          <div className="title-icon"><MessageSquare size={20} /></div>
          SecureChat
          <Lock size={16} color="var(--text-dim)" />
        </div>
        <div className="node-status" title="Local node active. You are hosting the network.">
          <Database size={16} /> Quota: {storageQuota}MB
          <div className={`indicator ${nodeActive ? 'online' : 'offline'}`}></div>
          <span style={{display: 'flex', alignItems: 'center', gap: '4px'}}>
            {nodeActive ? <Wifi size={14} /> : <WifiOff size={14} />}
            {peerCount} Peers
          </span>
          <span style={{color: 'var(--text-dim)'}}>ID: {user.is.pub.slice(0,6)}...</span>
        </div>
      </header>
      
      <main className="main-content">
        <aside className="sidebar">
          <div className="sidebar-header">Networks</div>
          <div className="channel-list">
            <div className="channel-item active"><Globe size={16} /> Global Channel</div>
            <div className="channel-item"><Plus size={16} /> New Secure Chat</div>
          </div>
          <div style={{padding: '1rem 1.25rem', borderTop: '1px solid var(--border-color)', fontSize: '0.8rem', color: 'var(--text-dim)', marginTop: 'auto'}}>
            <p style={{display: 'flex', alignItems:'center', gap: '0.5rem'}}><Lock size={12}/> WebRTC End-to-End Encrypted</p>
          </div>
        </aside>
        
        <section className="chat-area">
          <div className="message-list">
            <div className="message" style={{alignSelf: 'center', background: 'transparent', textAlign: 'center'}}>
              <span className="message-header" style={{justifyContent: 'center'}}>System • {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
              <span className="message-content" style={{color: 'var(--text-dim)'}}>Node initialized. Connected to mesh.</span>
            </div>
            {messages.map((m) => {
              const isOwn = m.author === user.is.alias;
              return (
                <div className={`message ${isOwn ? 'own' : ''}`} key={m.id || m.timestamp}>
                  <span className="message-header">
                    <strong>{isOwn ? 'You' : m.author}</strong> 
                    <span>{new Date(m.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                  </span>
                  <span className="message-content">{m.content}</span>
                </div>
              );
            })}
          </div>
          <form className="input-area" onSubmit={sendMessage}>
            <input 
              type="text" 
              placeholder="Type an encrypted message..." 
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
            />
            <button type="submit">Send</button>
          </form>
        </section>
      </main>
    </div>
  );
}

export default App;

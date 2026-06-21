import React, { useState, useEffect, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Share2, Code2, Wifi, WifiOff, Users, ChevronDown, Play, X, Loader2, Edit3, Terminal as TerminalIcon } from 'lucide-react';
import CollaborativeEditor from './components/CollaborativeEditor';
import Terminal from './components/Terminal';

const LANGUAGES = [
  { id: 'javascript', label: 'JavaScript', compiler: 'nodejs-20.17.0' },
  { id: 'typescript', label: 'TypeScript', compiler: 'typescript-5.6.2' },
  { id: 'python', label: 'Python', compiler: 'cpython-3.14.0' },
  { id: 'java', label: 'Java', compiler: 'openjdk-jdk-22+36' },
  { id: 'cpp', label: 'C++', compiler: 'gcc-13.2.0' },
  { id: 'c', label: 'C', compiler: 'gcc-13.2.0-c' },
  { id: 'csharp', label: 'C#', compiler: 'mono-6.12.0.199' },
  { id: 'go', label: 'Go', compiler: 'go-1.23.2' },
  { id: 'rust', label: 'Rust', compiler: 'rust-1.82.0' },
  { id: 'ruby', label: 'Ruby', compiler: 'ruby-4.0.2' },
  { id: 'php', label: 'PHP', compiler: 'php-8.3.12' },
  { id: 'swift', label: 'Swift', compiler: 'swift-6.0.1' },
  { id: 'kotlin', label: 'Kotlin', compiler: null },
  { id: 'html', label: 'HTML', compiler: null },
  { id: 'css', label: 'CSS', compiler: null },
  { id: 'json', label: 'JSON', compiler: null },
  { id: 'markdown', label: 'Markdown', compiler: null },
  { id: 'sql', label: 'SQL', compiler: null },
  { id: 'shell', label: 'Shell', compiler: 'bash' },
  { id: 'yaml', label: 'YAML', compiler: null },
];

function App() {
  const [roomId, setRoomId] = useState('');
  const [status, setStatus] = useState('disconnected');
  const [copied, setCopied] = useState(false);
  const [language, setLanguage] = useState('javascript');
  const [connectedUsers, setConnectedUsers] = useState([]);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [output, setOutput] = useState(null);
  const [showOutput, setShowOutput] = useState(false);
  const [showTerminal, setShowTerminal] = useState(false);
  const [userName, setUserName] = useState(() => {
    return localStorage.getItem('crdt_username') || 'User ' + Math.floor(Math.random() * 100);
  });
  const editorGetCode = useRef(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');

    if (roomParam) {
      setRoomId(roomParam);
    } else {
      const newRoomId = uuidv4();
      setRoomId(newRoomId);
      const newUrl = `${window.location.protocol}//${window.location.host}${window.location.pathname}?room=${newRoomId}`;
      window.history.pushState({ path: newUrl }, '', newUrl);
    }
  }, []);

  const handleShare = async () => {
    try {
      const shareUrl = `${window.location.protocol}//${window.location.host}${window.location.pathname}?room=${roomId}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy link', err);
    }
  };

  const handleEditName = () => {
    const newName = prompt('Enter your name:', userName);
    if (newName && newName.trim()) {
      setUserName(newName.trim());
      localStorage.setItem('crdt_username', newName.trim());
    }
  };

  const handleRun = async () => {
    const langConfig = LANGUAGES.find(l => l.id === language);
    if (!langConfig || !langConfig.compiler) {
      setOutput({ stdout: '', stderr: `Language "${langConfig?.label || language}" does not support execution.`, code: 1, signal: null });
      setShowOutput(true);
      return;
    }

    const code = editorGetCode.current?.();
    if (!code || code.trim() === '') {
      setOutput({ stdout: '', stderr: 'No code to run.', code: 1, signal: null });
      setShowOutput(true);
      return;
    }

    setIsRunning(true);
    setShowOutput(true);
    setOutput(null);

    try {
      const response = await fetch('https://wandbox.org/api/compile.json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compiler: langConfig.compiler,
          code: code,
        }),
      });

      if (!response.ok) {
        throw new Error(`API returned ${response.status}`);
      }

      const data = await response.json();
      setOutput({
        stdout: data.program_output || '',
        stderr: data.program_error || (data.status !== '0' ? data.compiler_error : ''),
        code: parseInt(data.status || '0', 10),
        signal: data.signal || null,
        compileOutput: data.compiler_error || data.compiler_message || '',
      });
    } catch (err) {
      setOutput({ stdout: '', stderr: `Execution error: ${err.message}`, code: 1, signal: null });
    } finally {
      setIsRunning(false);
    }
  };

  if (!roomId) {
    return <div className="landing-page"><p>Loading workspace...</p></div>;
  }

  const currentLang = LANGUAGES.find(l => l.id === language);
  const canRun = currentLang?.compiler != null;

  return (
    <div className="app-wrapper">
      <header className="app-header">
        <div className="header-left">
          <Code2 size={20} className="logo-icon" />
          <span>CodeFlow</span>
        </div>

        <div className="header-center">
          <div className="lang-selector" onClick={() => setShowLangMenu(!showLangMenu)}>
            <div className="lang-btn">
              <span>{currentLang?.label || 'JavaScript'}</span>
              <ChevronDown size={14} />
            </div>
            {showLangMenu && (
              <div className="lang-menu">
                {LANGUAGES.map(lang => (
                  <div
                    key={lang.id}
                    className={`lang-option ${lang.id === language ? 'active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setLanguage(lang.id);
                      setShowLangMenu(false);
                    }}
                  >
                    {lang.label}
                    {lang.compiler && <span className="lang-runnable">▶</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            className="btn"
            onClick={() => { setShowTerminal(true); setShowOutput(false); }}
            title="Open Interactive Terminal"
            style={{ marginLeft: '8px' }}
          >
            <TerminalIcon size={14} />
            Terminal
          </button>

          <button
            className={`btn btn-run ${!canRun ? 'btn-disabled' : ''}`}
            onClick={handleRun}
            disabled={isRunning || !canRun}
            title={canRun ? 'Run code (Ctrl+Enter)' : 'This language cannot be executed'}
          >
            {isRunning ? <Loader2 size={16} className="spin" /> : <Play size={16} />}
            {isRunning ? 'Running...' : 'Run'}
          </button>
        </div>

        <div className="header-actions">
          {connectedUsers.length > 0 && (
            <div className="users-indicator" title="Connected Users">
              <Users size={14} />
              <div className="user-avatars">
                {connectedUsers.map(u => (
                  <div
                    key={u.clientID}
                    className="user-dot"
                    style={{ backgroundColor: u.color }}
                    title={u.name + (u.isLocal ? ' (You)' : '')}
                  />
                ))}
              </div>
              <span>{connectedUsers.length}</span>
              <button 
                onClick={handleEditName} 
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', marginLeft: '4px', display: 'flex' }}
                title="Edit your name"
              >
                <Edit3 size={12} />
              </button>
            </div>
          )}

          <div className="status-indicator">
            <div className={`status-dot ${status === 'connected' ? 'connected' : ''}`}></div>
            {status === 'connected' ? (
              <><Wifi size={14} /> Connected</>
            ) : (
              <><WifiOff size={14} /> Offline</>
            )}
          </div>

          <button className="btn" onClick={handleShare} id="share-button">
            <Share2 size={16} />
            {copied ? 'Copied!' : 'Share'}
          </button>
        </div>
      </header>

      <div className="main-content">
        <div className="editor-container" style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, height: '100%' }}>
          <CollaborativeEditor
            key={roomId}
            roomName={roomId}
            language={language}
            userName={userName}
            onStatusChange={(newStatus) => setStatus(newStatus)}
            onUsersChange={(users) => setConnectedUsers(users)}
            getCodeRef={editorGetCode}
            onRunRequest={handleRun}
          />

          {(showOutput || showTerminal) && (
            <div className="bottom-panel">
              <div className="bottom-panel-header">
                <div className="panel-tabs">
                  <div 
                    className={`panel-tab ${showTerminal ? 'active' : ''}`}
                    onClick={() => { setShowTerminal(true); setShowOutput(false); }}
                  >
                    Terminal
                  </div>
                  <div 
                    className={`panel-tab ${showOutput ? 'active' : ''}`}
                    onClick={() => { setShowOutput(true); setShowTerminal(false); }}
                  >
                    {isRunning ? '⏳ Running...' : output?.code === 0 ? '✅ Output' : '❌ Output'}
                  </div>
                </div>
                <button onClick={() => { setShowOutput(false); setShowTerminal(false); }} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex' }}>
                  <X size={14} />
                </button>
              </div>
              
              <div className="panel-content" style={{ padding: showTerminal ? '0' : '12px' }}>
                {showTerminal && <Terminal />}
                
                {showOutput && (
                  <>
                    {isRunning && <div className="output-loading">Executing code via Wandbox...</div>}
                    {output && (
                      <>
                        {output.compileOutput && (
                          <div className="output-section">
                            <div className="output-label">Compile:</div>
                            <pre className="output-text output-stderr">{output.compileOutput}</pre>
                          </div>
                        )}
                        {output.stdout && (
                          <pre className="output-text output-stdout">{output.stdout}</pre>
                        )}
                        {output.stderr && (
                          <pre className="output-text output-stderr">{output.stderr}</pre>
                        )}
                        {!output.stdout && !output.stderr && !output.compileOutput && !isRunning && (
                          <pre className="output-text output-empty">(No output)</pre>
                        )}
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;

import React, { useEffect, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { WebrtcProvider } from 'y-webrtc';
import { IndexeddbPersistence } from 'y-indexeddb';
import { MonacoBinding } from 'y-monaco';

// Vibrant cursor colors for different users
const usercolors = [
  { color: '#30bced', light: 'rgba(48, 188, 237, 0.4)' },
  { color: '#6eeb83', light: 'rgba(110, 235, 131, 0.4)' },
  { color: '#ffbc42', light: 'rgba(255, 188, 66, 0.4)' },
  { color: '#ee6352', light: 'rgba(238, 99, 82, 0.4)' },
  { color: '#9ac2c9', light: 'rgba(154, 194, 201, 0.4)' },
  { color: '#1be7ff', light: 'rgba(27, 231, 255, 0.4)' },
  { color: '#db7cff', light: 'rgba(219, 124, 255, 0.4)' },
  { color: '#ff6b6b', light: 'rgba(255, 107, 107, 0.4)' },
];
const myColorIndex = Math.floor(Math.random() * usercolors.length);
const myColor = usercolors[myColorIndex];

/**
 * Injects dynamic CSS rules for each remote user's cursor color
 */
function injectCursorStyles(awareness, localClientID) {
  const styleId = 'yjs-remote-cursors';
  let styleEl = document.getElementById(styleId);
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }

  let css = '';
  awareness.getStates().forEach((state, clientID) => {
    if (clientID === localClientID) return;
    const user = state.user || {};
    const color = user.color || '#ff0000';
    const name = user.name || 'Anonymous';
    
    css += `
      .yRemoteSelection-${clientID} {
        background-color: ${color}33;
      }
      .yRemoteSelectionHead-${clientID} {
        position: absolute;
        border-left: ${color} solid 2px;
        border-top: ${color} solid 2px;
        border-bottom: ${color} solid 2px;
        height: 100% !important;
        box-sizing: border-box;
      }
      .yRemoteSelectionHead-${clientID}::after {
        position: absolute;
        content: '${name}';
        color: #fff;
        background-color: ${color};
        border: 0;
        border-radius: 3px;
        padding: 1px 6px;
        font-size: 11px;
        font-family: 'Inter', sans-serif;
        font-weight: 600;
        left: -2px;
        top: -18px;
        white-space: nowrap;
        line-height: 15px;
        pointer-events: none;
        z-index: 1000;
      }
    `;
  });
  styleEl.textContent = css;
}

export default function CollaborativeEditor({ roomName, language, userName, onStatusChange, onUsersChange, getCodeRef, onRunRequest }) {
  const editorRef = useRef(null);
  const providerRef = useRef(null);
  const bindingRef = useRef(null);
  const docRef = useRef(null);
  const awarenessRef = useRef(null);

  useEffect(() => {
    const ydoc = new Y.Doc();
    docRef.current = ydoc;

    const indexeddbProvider = new IndexeddbPersistence(roomName, ydoc);
    indexeddbProvider.on('synced', () => {
      console.log('Content loaded from IndexedDB');
    });

    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.host}`;

    const wsProvider = new WebsocketProvider(wsUrl, roomName, ydoc);
    providerRef.current = wsProvider;

    const webrtcProvider = new WebrtcProvider(roomName, ydoc, {
      signaling: [
        'wss://signaling.yjs.dev',
        'wss://y-webrtc-signaling-eu.herokuapp.com'
      ]
    });

    wsProvider.on('status', event => {
      onStatusChange(event.status); // Fallback to P2P if this shows disconnected
    });

    const awareness = wsProvider.awareness;
    awarenessRef.current = awareness;

    awareness.setLocalStateField('user', {
      name: userName,
      color: myColor.color,
      colorLight: myColor.light
    });

    const onAwarenessChange = () => {
      const states = awareness.getStates();
      const users = [];
      states.forEach((state, clientID) => {
        if (state.user) {
          users.push({
            clientID,
            name: state.user.name,
            color: state.user.color,
            isLocal: clientID === ydoc.clientID
          });
        }
      });
      if (onUsersChange) onUsersChange(users);
      injectCursorStyles(awareness, ydoc.clientID);
    };

    awareness.on('change', onAwarenessChange);
    awareness.on('update', onAwarenessChange);

    return () => {
      awareness.off('change', onAwarenessChange);
      awareness.off('update', onAwarenessChange);
      if (bindingRef.current) bindingRef.current.destroy();
      wsProvider.disconnect();
      webrtcProvider.disconnect();
      wsProvider.destroy();
      webrtcProvider.destroy();
      ydoc.destroy();
    };
  }, [roomName]); // Note: We intentionally don't put userName here to avoid reconnecting

  // Update awareness when userName changes without reconnecting
  useEffect(() => {
    if (awarenessRef.current) {
      awarenessRef.current.setLocalStateField('user', {
        name: userName,
        color: myColor.color,
        colorLight: myColor.light
      });
    }
  }, [userName]);

  const handleEditorDidMount = (editor, monaco) => {
    editorRef.current = editor;

    // Expose getCode function to parent via ref
    if (getCodeRef) {
      getCodeRef.current = () => editor.getValue();
    }

    // Add Ctrl+Enter / Cmd+Enter keybinding to run code
    editor.addAction({
      id: 'run-code',
      label: 'Run Code',
      keybindings: [
        monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter
      ],
      run: () => {
        if (onRunRequest) onRunRequest();
      }
    });

    // Create binding now that editor is fully initialized
    if (docRef.current && providerRef.current) {
      const ytext = docRef.current.getText('monaco');
      bindingRef.current = new MonacoBinding(
        ytext,
        editor.getModel(),
        new Set([editor]),
        providerRef.current.awareness
      );
    }
  };

  return (
    <div className="editor-container">
      <Editor
        height="100%"
        language={language || 'javascript'}
        theme="vs-dark"
        options={{
          minimap: { enabled: false },
          fontSize: 14,
          fontFamily: "'Fira Code', monospace",
          fontLigatures: true,
          scrollBeyondLastLine: false,
          smoothScrolling: true,
          cursorBlinking: "smooth",
          cursorSmoothCaretAnimation: "on",
          formatOnPaste: true,
          padding: { top: 16 },
        }}
        onMount={handleEditorDidMount}
      />
    </div>
  );
}

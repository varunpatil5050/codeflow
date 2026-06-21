import React, { useState, useEffect, useRef } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { FileCode, FileJson, FileText, Plus, Trash2 } from 'lucide-react';

export default function FileExplorer({ roomName, activeFile, onFileSelect }) {
  const [files, setFiles] = useState([]);
  const [newFileName, setNewFileName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const docRef = useRef(null);
  const providerRef = useRef(null);

  useEffect(() => {
    const ydoc = new Y.Doc();
    docRef.current = ydoc;

    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.host}`;
    
    const wsProvider = new WebsocketProvider(wsUrl, `${roomName}-files`, ydoc);
    providerRef.current = wsProvider;

    const ymap = ydoc.getMap('files');
    
    // Ensure activeFile exists in the map
    if (!ymap.has(activeFile)) {
      ymap.set(activeFile, '');
    }

    const updateFilesList = () => {
      const currentFiles = Array.from(ymap.keys());
      if (currentFiles.length === 0) {
        ymap.set('main.js', '');
        currentFiles.push('main.js');
      }
      setFiles(currentFiles.sort());
    };

    ymap.observe(() => {
      updateFilesList();
    });

    wsProvider.on('synced', () => {
      updateFilesList();
    });

    return () => {
      wsProvider.disconnect();
      ydoc.destroy();
    };
  }, [roomName]); // Note: only re-run on roomName change, not activeFile

  const handleCreateFile = (e) => {
    e.preventDefault();
    if (!newFileName.trim()) return;
    
    const ymap = docRef.current.getMap('files');
    if (!ymap.has(newFileName)) {
      ymap.set(newFileName, '');
      onFileSelect(newFileName);
    }
    setNewFileName('');
    setIsCreating(false);
  };

  const handleDeleteFile = (e, filename) => {
    e.stopPropagation();
    const ymap = docRef.current.getMap('files');
    ymap.delete(filename);
    
    if (activeFile === filename) {
      const remaining = Array.from(ymap.keys());
      if (remaining.length > 0) {
        onFileSelect(remaining[0]);
      }
    }
  };

  const getFileIcon = (filename) => {
    if (filename.endsWith('.js') || filename.endsWith('.jsx') || filename.endsWith('.ts')) return <FileCode size={14} color="#f7df1e" />;
    if (filename.endsWith('.json')) return <FileJson size={14} color="#42b883" />;
    return <FileText size={14} color="#d4d4d4" />;
  };

  return (
    <div className="file-explorer">
      <div className="file-explorer-header">
        <span>Explorer</span>
        <button onClick={() => setIsCreating(true)} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', display: 'flex' }} title="New File">
          <Plus size={14} />
        </button>
      </div>

      <div className="file-list">
        {isCreating && (
          <form onSubmit={handleCreateFile} style={{ padding: '4px 0' }}>
            <input
              autoFocus
              type="text"
              className="add-file-input"
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              onBlur={() => setIsCreating(false)}
              placeholder="Filename"
            />
          </form>
        )}
        
        {files.map(file => (
          <div
            key={file}
            onClick={() => onFileSelect(file)}
            className={`file-item ${activeFile === file ? 'active' : ''}`}
            onMouseEnter={(e) => e.currentTarget.querySelector('.delete-btn').style.opacity = 1}
            onMouseLeave={(e) => e.currentTarget.querySelector('.delete-btn').style.opacity = 0}
          >
            {getFileIcon(file)}
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file}</span>
            <button
              className="delete-btn"
              onClick={(e) => handleDeleteFile(e, file)}
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', opacity: 0, padding: 0, display: 'flex' }}
            >
              <Trash2 size={12} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

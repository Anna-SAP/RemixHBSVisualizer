import React, { useState, useMemo, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { PreviewFrame } from './components/PreviewFrame';
import { HbsFile, RenderResult, ViewMode } from './types';
import { compileAndRender } from './services/handlebarsService';
import { v4 as uuidv4 } from 'uuid'; // Since we cannot use external packages not on CDNs easily, we'll implement a simple ID gen below
// Note: We'll implement a simple ID generator to avoid 'uuid' dependency issues in some envs, 
// though 'uuid' is standard. For safety in a generated output:
const generateId = () => Math.random().toString(36).substring(2, 9);

const DEFAULT_JSON = `{
  "title": "Welcome to HBS Visualizer",
  "user": {
    "name": "Developer",
    "email": "dev@example.com"
  },
  "items": [
    { "id": 1, "name": "Feature A", "active": true },
    { "id": 2, "name": "Feature B", "active": false },
    { "id": 3, "name": "Feature C", "active": true }
  ]
}`;

export default function App() {
  const [files, setFiles] = useState<HbsFile[]>([]);
  const [jsonData, setJsonData] = useState<string>(DEFAULT_JSON);
  const [parsedData, setParsedData] = useState<any>(JSON.parse(DEFAULT_JSON));
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('single');
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // File Upload Handler
  const handleFileUpload = async (fileList: FileList) => {
    const newFiles: HbsFile[] = [];
    
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const text = await file.text();
      newFiles.push({
        id: generateId(),
        name: file.name,
        content: text,
        isPartial: file.name.startsWith('_') // simple heuristic
      });
    }

    setFiles(prev => [...prev, ...newFiles]);
    if (!activeFileId && newFiles.length > 0) {
      setActiveFileId(newFiles[0].id);
    }
    // Switch to grid automatically if multiple files uploaded and previously empty
    if (files.length === 0 && newFiles.length > 1) {
      setViewMode('grid');
    }
  };

  const handleAddPastedFile = (content: string) => {
    const newFile: HbsFile = {
      id: generateId(),
      name: `pasted_${files.length + 1}.hbs`,
      content: content,
      isPartial: false
    };

    setFiles(prev => [...prev, newFile]);
    if (!activeFileId) {
      setActiveFileId(newFile.id);
    }
  };

  const handleRemoveFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
    if (activeFileId === id) {
      setActiveFileId(null);
    }
  };

  // JSON Handling
  const handleJsonChange = (val: string) => {
    setJsonData(val);
    try {
      const parsed = JSON.parse(val);
      setParsedData(parsed);
      setJsonError(null);
    } catch (e) {
      setJsonError("Invalid JSON");
    }
  };

  // Compile Logic
  const renderedResults: RenderResult[] = useMemo(() => {
    if (jsonError) return [];
    
    return files.map(file => {
      return compileAndRender(file, files, parsedData);
    });
  }, [files, parsedData, jsonError, refreshTrigger]);

  // Aggregate missing partials for sidebar notification
  const allMissingPartials = useMemo(() => {
    const set = new Set<string>();
    renderedResults.forEach(r => r.missingPartials.forEach(mp => set.add(mp)));
    return Array.from(set);
  }, [renderedResults]);

  // Filter results based on view mode
  const visibleResults = useMemo(() => {
    if (viewMode === 'single') {
      return renderedResults.filter(r => r.fileId === activeFileId);
    }
    return renderedResults;
  }, [viewMode, activeFileId, renderedResults]);


  return (
    <div className="flex h-screen w-full bg-gray-100 overflow-hidden font-sans">
      
      {/* Sidebar Controls */}
      <Sidebar 
        files={files}
        jsonData={jsonData}
        onJsonChange={handleJsonChange}
        onFileUpload={handleFileUpload}
        onRemoveFile={handleRemoveFile}
        onAddPastedFile={handleAddPastedFile}
        jsonError={jsonError}
        missingPartials={allMissingPartials}
      />

      {/* Main Preview Area */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        
        {/* Toolbar */}
        <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-6 shadow-sm z-0">
          <div className="flex items-center gap-4">
             {/* Mode Toggles */}
            <div className="bg-gray-100 p-1 rounded-lg flex text-sm font-medium">
              <button
                onClick={() => setViewMode('single')}
                className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-2 ${viewMode === 'single' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                title="Single file view"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/></svg>
                Focus
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-2 ${viewMode === 'grid' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                title="Grid view to compare files"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                Grid / Compare
              </button>
            </div>
            
             {/* Refresh Button */}
             <button 
               onClick={() => setRefreshTrigger(p => p + 1)}
               className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-md shadow-sm transition-colors active:transform active:scale-95"
               title="Reload all templates with latest files"
             >
               <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
               Refresh
             </button>

            {viewMode === 'single' && files.length > 0 && (
               <select 
                className="text-sm border-gray-300 rounded-md border px-2 py-1.5 bg-gray-50 focus:ring-2 focus:ring-blue-100 outline-none max-w-[200px]"
                value={activeFileId || ''}
                onChange={(e) => setActiveFileId(e.target.value)}
               >
                 {files.map(f => (
                   <option key={f.id} value={f.id}>{f.name}</option>
                 ))}
               </select>
            )}
          </div>

          <div className="text-sm text-gray-500">
             {files.length} template{files.length !== 1 ? 's' : ''} loaded
          </div>
        </header>

        {/* Canvas */}
        <div className="flex-1 overflow-auto bg-slate-100 p-6">
          {files.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400">
              <svg className="w-16 h-16 mb-4 text-gray-300" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>
              <h2 className="text-xl font-semibold text-gray-600 mb-2">Ready to Visualize</h2>
              <p className="max-w-md text-center">Upload your <code>.hbs</code> files via the sidebar to start rendering. Missing partials will be automatically detected.</p>
            </div>
          ) : (
            <div className={`grid gap-6 h-full ${viewMode === 'single' ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2 xl:grid-cols-3'}`}>
              {visibleResults.map(result => {
                const file = files.find(f => f.id === result.fileId);
                return (
                  <div key={result.fileId} className="min-h-[400px] h-full">
                    <PreviewFrame 
                      html={result.html}
                      rawContent={file?.content || ''}
                      error={result.error}
                      title={file?.name || 'Unknown'}
                      missingPartials={result.missingPartials}
                      active={viewMode === 'single'}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
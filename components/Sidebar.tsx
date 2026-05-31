import React, { useState, DragEvent } from 'react';
import { HbsFile } from '../types';

interface SidebarProps {
  files: HbsFile[];
  jsonData: string;
  onJsonChange: (val: string) => void;
  onFileUpload: (files: FileList) => void;
  onRemoveFile: (id: string) => void;
  onAddPastedFile: (content: string) => void;
  jsonError: string | null;
  missingPartials: string[];
}

export const Sidebar: React.FC<SidebarProps> = ({ 
  files, 
  jsonData, 
  onJsonChange, 
  onFileUpload,
  onRemoveFile,
  onAddPastedFile,
  jsonError,
  missingPartials
}) => {
  const [activeTab, setActiveTab] = useState<'files' | 'data'>('files');
  const [isDragging, setIsDragging] = useState(false);
  const [showPasteArea, setShowPasteArea] = useState(false);
  const [pastedText, setPastedText] = useState('');

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFileUpload(e.dataTransfer.files);
    }
  };

  return (
    <div className="w-80 h-full bg-white border-r border-gray-200 flex flex-col shadow-lg z-10">
      {/* Brand */}
      <div className="p-4 border-b border-gray-200 bg-gray-50">
        <h1 className="text-lg font-bold text-gray-800 flex items-center gap-2">
          <svg className="text-blue-600" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13v-1h6v1"/><path d="M12 18v-6"/><path d="M9 18h6"/></svg>
          HBS Visualizer
        </h1>
        <p className="text-xs text-gray-500 mt-1">Real-time template previewer</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 text-sm font-medium">
        <button 
          onClick={() => setActiveTab('files')}
          className={`flex-1 py-3 text-center transition-colors ${activeTab === 'files' ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50/50' : 'text-gray-500 hover:text-gray-700'}`}
        >
          Files ({files.length})
        </button>
        <button 
          onClick={() => setActiveTab('data')}
          className={`flex-1 py-3 text-center transition-colors ${activeTab === 'data' ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50/50' : 'text-gray-500 hover:text-gray-700'}`}
        >
          Data (JSON)
        </button>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-4">
        
        {activeTab === 'files' && (
          <div className="space-y-6">
            {/* Upload Area */}
            <div className="space-y-4">
              <div 
                className="relative w-full"
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <input 
                  type="file" 
                  multiple 
                  accept=".hbs,.handlebars" 
                  className="hidden" 
                  id="file-upload"
                  onChange={(e) => e.target.files && onFileUpload(e.target.files)}
                />
                <label 
                  htmlFor="file-upload"
                  className={`
                    block border-2 border-dashed rounded-lg p-6 flex flex-col items-center justify-center text-center transition-colors cursor-pointer
                    ${isDragging 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'border-gray-300 hover:border-blue-400 hover:bg-blue-50'
                    }
                  `}
                >
                  <svg className={`w-8 h-8 mb-2 ${isDragging ? 'text-blue-500' : 'text-gray-400'}`} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                  <p className={`text-sm font-medium ${isDragging ? 'text-blue-600' : 'text-gray-600'}`}>Click to upload .hbs</p>
                  <p className="text-xs text-gray-400 mt-1">or drag and drop here</p>
                </label>
              </div>

              {/* Paste Area Toggle & Content */}
              {!showPasteArea ? (
                <button
                  onClick={() => setShowPasteArea(true)}
                  className="w-full py-2 border border-blue-200 rounded-lg text-sm text-blue-600 hover:bg-blue-50 flex items-center justify-center gap-2 transition-colors bg-white font-medium"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/></svg>
                  Or paste code directly
                </button>
              ) : (
                <div className="border border-blue-200 rounded-lg flex flex-col bg-white overflow-hidden shadow-sm">
                  <div className="flex items-center justify-between px-3 py-2 bg-blue-50 border-b border-blue-100">
                    <span className="text-xs font-semibold text-blue-800">Paste Handlebars Code</span>
                    <button onClick={() => setShowPasteArea(false)} className="text-blue-500 hover:text-blue-800">
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </button>
                  </div>
                  <div className="p-3 bg-white">
                    <textarea 
                      className="w-full h-32 p-2 text-xs font-mono border border-blue-100 rounded focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent resize-none bg-slate-50 text-slate-800"
                      placeholder="Paste your {{hbs}} code here..."
                      value={pastedText}
                      onChange={e => setPastedText(e.target.value)}
                      spellCheck={false}
                    />
                    <div className="flex justify-end mt-3">
                      <button
                        onClick={() => {
                          if (pastedText.trim()) {
                            onAddPastedFile(pastedText);
                            setPastedText('');
                            setShowPasteArea(false);
                          }
                        }}
                        disabled={!pastedText.trim()}
                        className="px-4 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-md shadow-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 transition"
                      >
                        Add to Preview
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* File List */}
            {files.length > 0 ? (
              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Uploaded Templates</h3>
                <ul className="space-y-2">
                  {files.map(file => (
                    <li key={file.id} className="flex items-center justify-between p-2 bg-gray-50 rounded border border-gray-200 group hover:border-blue-300">
                      <div className="flex items-center gap-2 overflow-hidden">
                        <svg className="w-4 h-4 text-gray-400 flex-shrink-0" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>
                        <span className="text-sm text-gray-700 truncate">{file.name}</span>
                      </div>
                      <button 
                        onClick={() => onRemoveFile(file.id)}
                        className="p-1 text-gray-400 hover:text-red-500 rounded transition-colors"
                        title="Remove file"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="text-center text-gray-400 text-sm py-4">
                No files loaded yet.
              </div>
            )}

            {/* Missing Partials Alert */}
            {missingPartials.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-md p-3">
                <h3 className="text-xs font-bold text-amber-800 flex items-center gap-1 mb-2">
                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                  Missing Partials
                </h3>
                <p className="text-xs text-amber-700 mb-2">
                  The following partials are referenced but not found. We've added placeholders.
                </p>
                <div className="flex flex-wrap gap-1">
                  {Array.from(new Set(missingPartials)).map(mp => (
                    <span key={mp} className="text-[10px] bg-white border border-amber-300 text-amber-700 px-1.5 py-0.5 rounded font-mono">
                      {mp}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'data' && (
          <div className="h-full flex flex-col">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Simulation Data</h3>
            <div className="flex-1 relative">
              <textarea
                value={jsonData}
                onChange={(e) => onJsonChange(e.target.value)}
                className={`w-full h-64 md:h-full p-3 font-mono text-xs border rounded-md focus:outline-none focus:ring-2 resize-none ${jsonError ? 'border-red-500 focus:ring-red-200' : 'border-gray-300 focus:ring-blue-200'}`}
                placeholder='{ "title": "Hello World" }'
                spellCheck={false}
              />
            </div>
            {jsonError ? (
              <p className="text-xs text-red-500 mt-2 flex items-center gap-1">
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                Invalid JSON
              </p>
            ) : (
               <p className="text-xs text-green-600 mt-2 flex items-center gap-1">
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                Valid JSON
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
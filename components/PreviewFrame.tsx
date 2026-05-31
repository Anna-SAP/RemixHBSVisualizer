import React, { useEffect, useRef, useState, useLayoutEffect } from 'react';

interface PreviewFrameProps {
  html: string;
  rawContent: string;
  error?: string;
  title: string;
  active?: boolean;
  onClick?: () => void;
  missingPartials?: string[];
}

export const PreviewFrame: React.FC<PreviewFrameProps> = ({ 
  html, 
  rawContent,
  error, 
  title, 
  active, 
  onClick,
  missingPartials = []
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const scrollTargetRef = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<'preview' | 'code'>('preview');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Update iframe content when HTML changes
  useEffect(() => {
    if (mode === 'preview' && iframeRef.current) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        doc.open();
        
        // CSS to visualize the <title> tag for debugging purposes
        // and ensure default styling for the preview
        const debugStyles = `
          <style>
            body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
            ::selection { background: #bfdbfe; color: #1e3a8a; }
            
            /* Visualize Title Tag for Email Templates */
            head { display: block; }
            head > * { display: none; } /* Hide other head elements */
            title { 
              display: block; 
              padding: 12px 16px;
              background: #f1f5f9;
              border-bottom: 1px solid #e2e8f0;
              color: #475569;
              font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
              font-size: 13px;
              margin-bottom: 16px;
            }
            title::before {
              content: "📄 Subject/Title: ";
              font-weight: 700;
              color: #64748b;
            }
          </style>
        `;

        // Check if the content is a full HTML document
        const trimmedHtml = html.trim();
        const isFullDocument = /^<!DOCTYPE|<html/i.test(trimmedHtml);

        if (isFullDocument) {
          // If it's a full document, inject our debug styles into the <head>
          // We try to find the closing </head> tag
          if (trimmedHtml.includes('</head>')) {
            const finalHtml = trimmedHtml.replace('</head>', `${debugStyles}</head>`);
            doc.write(finalHtml);
          } else {
            // If no head tag (weird for full doc but possible), just prepend
            doc.write(debugStyles + trimmedHtml);
          }
        } else {
          // If it's just a fragment, wrap it
          const baseContent = `
            <!DOCTYPE html>
            <html>
              <head>
                ${debugStyles}
              </head>
              <body>${html}</body>
            </html>
          `;
          doc.write(baseContent);
        }
        
        doc.close();
      }
    }
  }, [html, mode]);

  // Auto-scroll to highlighted code when switching to code view
  useLayoutEffect(() => {
    if (mode === 'code' && scrollTargetRef.current) {
      scrollTargetRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [mode, searchQuery]);

  const handleSwitchToCode = (e: React.MouseEvent) => {
    e.stopPropagation();
    
    // Attempt to capture selection from iframe
    let selectedText = '';
    if (iframeRef.current && iframeRef.current.contentWindow) {
      const selection = iframeRef.current.contentWindow.getSelection();
      if (selection) {
        selectedText = selection.toString().trim();
      }
    }

    setSearchQuery(selectedText);
    setMode('code');
  };

  const handleSwitchToPreview = (e: React.MouseEvent) => {
    e.stopPropagation();
    setMode('preview');
    setSearchQuery('');
  };

  // Helper to escape regex special characters
  const escapeRegExp = (string: string) => {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  };

  // Helper to render code with highlight
  const renderCodeWithHighlight = () => {
    if (!searchQuery || searchQuery.length < 2) { // Allow slightly shorter selections
      return rawContent;
    }

    let index = -1;
    let matchLength = 0;

    // 1. Try exact string match first
    index = rawContent.indexOf(searchQuery);
    if (index !== -1) {
      matchLength = searchQuery.length;
    } else {
      // 2. Try flexible whitespace match (ignore newlines/indentation differences)
      try {
        const escaped = escapeRegExp(searchQuery);
        // Replace user visible spaces with regex for any whitespace char sequence
        const patternString = escaped.replace(/\s+/g, '[\\s\\r\\n]+');
        const regex = new RegExp(patternString);
        const match = regex.exec(rawContent);
        if (match) {
          index = match.index;
          matchLength = match[0].length;
        }
      } catch (e) {
        // Fallback
      }
    }

    if (index === -1) return rawContent;

    const before = rawContent.substring(0, index);
    const match = rawContent.substring(index, index + matchLength);
    const after = rawContent.substring(index + matchLength);

    return (
      <>
        {before}
        <mark 
          ref={scrollTargetRef} 
          className="bg-yellow-200 text-yellow-900 rounded-sm px-0.5 border border-yellow-300 shadow-sm animate-pulse"
        >
          {match}
        </mark>
        {after}
      </>
    );
  };

  return (
    <div 
      onClick={onClick}
      className={`
        flex flex-col h-full bg-white rounded-lg border-2 overflow-hidden transition-all duration-200 shadow-sm
        ${active ? 'border-blue-500 ring-2 ring-blue-100' : 'border-gray-200 hover:border-gray-300'}
      `}
    >
      {/* Header */}
      <div className="bg-gray-50 px-3 py-2 border-b border-gray-200 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-hidden">
          <span className="font-semibold text-gray-700 truncate text-xs" title={title}>
            {title}
          </span>
          {missingPartials.length > 0 && (
            <span className="flex-shrink-0 text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 text-[10px] font-medium flex items-center gap-1">
              <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              {missingPartials.length} Missing
            </span>
          )}
        </div>
        
        {/* View Toggle */}
        <div className="flex bg-gray-200 rounded p-0.5 flex-shrink-0">
          <button 
            onClick={handleSwitchToPreview}
            className={`px-2 py-0.5 text-xs font-medium rounded-sm transition-all ${mode === 'preview' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            Preview
          </button>
          <button 
            onClick={handleSwitchToCode}
            className={`px-2 py-0.5 text-xs font-medium rounded-sm transition-all ${mode === 'code' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            Code
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 relative bg-white overflow-hidden">
        {mode === 'preview' ? (
          <>
            {error ? (
              <div className="absolute inset-0 p-4 bg-red-50 text-red-800 overflow-auto">
                <h3 className="font-bold mb-2 flex items-center gap-2 text-sm">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                  Render Error
                </h3>
                <pre className="text-xs font-mono whitespace-pre-wrap">{error}</pre>
              </div>
            ) : (
              <iframe 
                ref={iframeRef}
                title={`Preview of ${title}`}
                className="w-full h-full block"
                sandbox="allow-scripts allow-popups allow-same-origin" 
              />
            )}
          </>
        ) : (
          <div className="w-full h-full overflow-auto bg-slate-50 p-4">
            <pre className="text-xs font-mono text-slate-700 whitespace-pre-wrap break-all">{renderCodeWithHighlight()}</pre>
          </div>
        )}
      </div>
    </div>
  );
};
import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Square, Minus, Maximize2, GripHorizontal, History, Trash2, ExternalLink, ChevronDown, ChevronUp } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { TimerSession, HistoryItem, TimerStatus } from './types';
import { storage } from './lib/storage';
import { cn, formatDuration, formatTime, formatDate } from './lib/utils';

// --- Components ---

const FloatingTimer = ({ session, onUpdate }: { session: TimerSession, onUpdate: (s: TimerSession | null) => void }) => {
  const [elapsed, setElapsed] = useState(session.elapsedMs);
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState(session.widgetPosition);
  const dragRef = useRef<{ startX: number; startY: number; initialX: number; initialY: number } | null>(null);

  useEffect(() => {
    let interval: number;
    if (session.status === 'running') {
      interval = window.setInterval(() => {
        const now = Date.now();
        let currentElapsed = session.elapsedMs;
        
        // Calculate time since last resume
        const lastResume = session.pauseEvents.length > 0 
          ? session.pauseEvents[session.pauseEvents.length - 1].resumedAt 
          : session.startTime;
        
        if (lastResume) {
          currentElapsed += (now - lastResume);
        }
        
        setElapsed(currentElapsed);
      }, 100);
    } else {
      setElapsed(session.elapsedMs);
    }
    return () => clearInterval(interval);
  }, [session]);

  const handleStart = () => {
    const newSession: TimerSession = {
      ...session,
      status: 'running',
      startTime: session.startTime || Date.now(),
      pauseEvents: session.status === 'paused' 
        ? session.pauseEvents.map((e, i) => i === session.pauseEvents.length - 1 ? { ...e, resumedAt: Date.now() } : e)
        : session.pauseEvents
    };
    onUpdate(newSession);
  };

  const handlePause = () => {
    const now = Date.now();
    const lastResume = session.pauseEvents.length > 0 
      ? session.pauseEvents[session.pauseEvents.length - 1].resumedAt 
      : session.startTime;
    
    const addedElapsed = now - (lastResume || now);
    
    const newSession: TimerSession = {
      ...session,
      status: 'paused',
      elapsedMs: session.elapsedMs + addedElapsed,
      pauseEvents: [...session.pauseEvents, { pausedAt: now, resumedAt: null }]
    };
    onUpdate(newSession);
  };

  const handleStop = async () => {
    const now = Date.now();
    let finalElapsed = session.elapsedMs;
    if (session.status === 'running') {
      const lastResume = session.pauseEvents.length > 0 
        ? session.pauseEvents[session.pauseEvents.length - 1].resumedAt 
        : session.startTime;
      finalElapsed += (now - (lastResume || now));
    }

    const historyItem: HistoryItem = {
      id: session.id,
      url: session.url,
      title: session.title,
      startTime: session.startTime,
      endTime: now,
      totalElapsedMs: finalElapsed,
      pauseCount: session.pauseEvents.length,
      pauseEvents: session.pauseEvents
    };

    await storage.addToHistory(historyItem);
    onUpdate(null);
  };

  const toggleMinimize = () => {
    onUpdate({ ...session, isMinimized: !session.isMinimized });
  };

  // Drag logic
  const onMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialX: position.x,
      initialY: position.y
    };
  };

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging || !dragRef.current) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      const newPos = {
        x: dragRef.current.initialX + dx,
        y: dragRef.current.initialY + dy
      };
      setPosition(newPos);
    };

    const onMouseUp = () => {
      if (isDragging) {
        setIsDragging(false);
        onUpdate({ ...session, widgetPosition: position });
      }
    };

    if (isDragging) {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isDragging, position, session, onUpdate]);

  return (
    <motion.div
      layout
      initial={false}
      style={{
        position: 'fixed',
        left: position.x,
        top: position.y,
        zIndex: 9999,
      }}
      className={cn(
        "bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col",
        session.isMinimized ? "w-48" : "w-64"
      )}
    >
      {/* Header */}
      <div 
        onMouseDown={onMouseDown}
        className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex items-center justify-between cursor-move select-none"
      >
        <div className="flex items-center gap-2">
          <GripHorizontal className="w-4 h-4 text-slate-400" />
          <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Timer</span>
        </div>
        <div className="flex items-center gap-1">
          <button 
            onClick={toggleMinimize}
            className="p-1 hover:bg-slate-200 rounded transition-colors"
          >
            {session.isMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 flex flex-col items-center gap-3">
        <div className="flex flex-col items-center">
          <span className={cn(
            "font-mono font-bold text-slate-800 tabular-nums",
            session.isMinimized ? "text-2xl" : "text-4xl"
          )}>
            {formatDuration(elapsed)}
          </span>
          {!session.isMinimized && (
            <span className={cn(
              "text-[10px] font-medium px-2 py-0.5 rounded-full mt-1",
              session.status === 'running' ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
            )}>
              {session.status.toUpperCase()}
            </span>
          )}
        </div>

        {!session.isMinimized && (
          <div className="w-full flex flex-col gap-3">
            <div className="flex justify-center gap-2">
              {session.status === 'running' ? (
                <button 
                  onClick={handlePause}
                  className="flex-1 flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-white py-2 rounded-lg transition-all active:scale-95"
                >
                  <Pause className="w-4 h-4 fill-current" />
                  <span className="text-sm font-medium">Pause</span>
                </button>
              ) : (
                <button 
                  onClick={handleStart}
                  className="flex-1 flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white py-2 rounded-lg transition-all active:scale-95"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span className="text-sm font-medium">{session.status === 'paused' ? 'Resume' : 'Start'}</span>
                </button>
              )}
              <button 
                onClick={handleStop}
                className="px-4 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-600 py-2 rounded-lg transition-all active:scale-95"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            </div>
            
            <div className="text-[10px] text-slate-400 border-t border-slate-100 pt-2 flex flex-col gap-1">
              <div className="flex justify-between">
                <span>Started:</span>
                <span className="text-slate-600">{formatTime(session.startTime)}</span>
              </div>
              <div className="truncate" title={session.title}>
                {session.title}
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};

const HistoryPage = ({ history, onDelete, onClear }: { history: HistoryItem[], onDelete: (id: string) => void, onClear: () => void }) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="flex flex-col h-full bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-indigo-600" />
          <h1 className="text-lg font-bold text-slate-800">Time History</h1>
        </div>
        {history.length > 0 && (
          <button 
            onClick={onClear}
            className="text-xs font-medium text-red-500 hover:text-red-600 flex items-center gap-1 px-2 py-1 rounded hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All
          </button>
        )}
      </header>

      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-slate-400">
            <History className="w-12 h-12 mb-3 opacity-20" />
            <p>No history records yet.</p>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-4">
            {history.map((item) => (
              <div 
                key={item.id} 
                className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden transition-all hover:shadow-md"
              >
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-slate-800 truncate mb-1" title={item.title}>
                      {item.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-indigo-400" />
                        {formatDate(item.startTime)}
                      </span>
                      <span>{formatTime(item.startTime)} - {formatTime(item.endTime)}</span>
                      <a 
                        href={item.url} 
                        target="_blank" 
                        rel="noreferrer"
                        className="flex items-center gap-1 text-indigo-600 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Source
                      </a>
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <div className="text-right">
                      <div className="text-xl font-bold text-slate-900 font-mono">
                        {formatDuration(item.totalElapsedMs)}
                      </div>
                      <div className="text-[10px] text-slate-400 uppercase font-medium">
                        Total Duration
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button 
                        onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                        className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 transition-colors"
                      >
                        {expandedId === item.id ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                      </button>
                      <button 
                        onClick={() => onDelete(item.id)}
                        className="p-2 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>

                <AnimatePresence>
                  {expandedId === item.id && (
                    <motion.div 
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="border-t border-slate-100 bg-slate-50/50 px-4 py-3"
                    >
                      <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Timeline Details</div>
                      <div className="space-y-2">
                        <div className="flex items-center gap-3">
                          <div className="w-2 h-2 rounded-full bg-green-500" />
                          <span className="text-xs text-slate-600">Started at {formatTime(item.startTime)}</span>
                        </div>
                        {item.pauseEvents.map((event, idx) => (
                          <React.Fragment key={idx}>
                            <div className="flex items-center gap-3">
                              <div className="w-2 h-2 rounded-full bg-amber-500" />
                              <span className="text-xs text-slate-600">Paused at {formatTime(event.pausedAt)}</span>
                            </div>
                            {event.resumedAt && (
                              <div className="flex items-center gap-3">
                                <div className="w-2 h-2 rounded-full bg-indigo-500" />
                                <span className="text-xs text-slate-600">Resumed at {formatTime(event.resumedAt)}</span>
                              </div>
                            )}
                          </React.Fragment>
                        ))}
                        <div className="flex items-center gap-3">
                          <div className="w-2 h-2 rounded-full bg-red-500" />
                          <span className="text-xs text-slate-600">Ended at {formatTime(item.endTime)}</span>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-200/50 flex justify-between text-[10px] text-slate-400">
                        <span>Pause Count: {item.pauseCount}</span>
                        <span>Session ID: {item.id}</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default function App() {
  const [session, setSession] = useState<TimerSession | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [view, setView] = useState<'timer' | 'history'>('timer');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      const state = await storage.getState();
      setSession(state.currentSession);
      setHistory(state.history);
      setIsLoading(false);
    };
    loadData();
  }, []);

  const handleUpdateSession = async (newSession: TimerSession | null) => {
    setSession(newSession);
    await storage.updateCurrentSession(newSession);
    if (newSession === null) {
      // Refresh history if session ended
      const state = await storage.getState();
      setHistory(state.history);
    }
  };

  const startNewSession = () => {
    const newSession: TimerSession = {
      id: `session_${Date.now()}`,
      url: window.location.href,
      title: document.title || 'Unknown Page',
      status: 'running',
      startTime: Date.now(),
      endTime: null,
      elapsedMs: 0,
      pauseEvents: [],
      widgetPosition: { x: window.innerWidth - 300, y: window.innerHeight - 200 },
      widgetSize: { width: 260, height: 140 },
      isMinimized: false
    };
    handleUpdateSession(newSession);
  };

  const handleDeleteHistoryItem = async (id: string) => {
    await storage.deleteHistoryItem(id);
    setHistory(prev => prev.filter(item => item.id !== id));
  };

  const handleClearHistory = async () => {
    if (confirm('Are you sure you want to clear all history?')) {
      await storage.clearHistory();
      setHistory([]);
    }
  };

  if (isLoading) return null;

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      {/* Navigation for Preview */}
      <nav className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-white/80 backdrop-blur-md border border-slate-200 rounded-full px-2 py-1.5 shadow-lg z-[10000] flex gap-1">
        <button 
          onClick={() => setView('timer')}
          className={cn(
            "px-4 py-2 rounded-full text-sm font-medium transition-all",
            view === 'timer' ? "bg-indigo-600 text-white shadow-md" : "text-slate-600 hover:bg-slate-100"
          )}
        >
          Timer Demo
        </button>
        <button 
          onClick={() => setView('history')}
          className={cn(
            "px-4 py-2 rounded-full text-sm font-medium transition-all",
            view === 'history' ? "bg-indigo-600 text-white shadow-md" : "text-slate-600 hover:bg-slate-100"
          )}
        >
          History Page
        </button>
      </nav>

      {view === 'timer' ? (
        <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center">
          <div className="max-w-md">
            <h2 className="text-3xl font-bold text-slate-800 mb-4">Web Timer Extension</h2>
            <p className="text-slate-600 mb-8">
              This is a preview of the floating timer. In the actual extension, 
              this timer would appear as an overlay on any website you visit.
            </p>
            {!session && (
              <button 
                onClick={startNewSession}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-indigo-200 transition-all active:scale-95 flex items-center gap-2 mx-auto"
              >
                <Play className="w-5 h-5 fill-current" />
                Start New Timer
              </button>
            )}
          </div>
          {session && (
            <FloatingTimer 
              session={session} 
              onUpdate={handleUpdateSession} 
            />
          )}
        </div>
      ) : (
        <HistoryPage 
          history={history} 
          onDelete={handleDeleteHistoryItem} 
          onClear={handleClearHistory} 
        />
      )}
    </div>
  );
}

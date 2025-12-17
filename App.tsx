import React, { useState, useEffect, useRef } from 'react';
import { LiveInterviewService } from './services/geminiLive';
import AudioVisualizer from './components/AudioVisualizer';
import Controls from './components/Controls';
import FeedbackModal from './components/FeedbackModal';
import { Terminal, Code, Cpu, BookOpen, AlertTriangle } from 'lucide-react';
import { ChatTurn } from './types';

const App: React.FC = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [history, setHistory] = useState<ChatTurn[]>([]);
  const [analysers, setAnalysers] = useState<{ input: AnalyserNode | null, output: AnalyserNode | null }>({ input: null, output: null });

  const serviceRef = useRef<LiveInterviewService | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const apiKey = process.env.API_KEY;

  useEffect(() => {
    return () => {
      serviceRef.current?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (transcriptEndRef.current) {
        transcriptEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [history]);

  const handleConnect = async () => {
    if (!apiKey) return;

    setIsConnecting(true);
    
    try {
      const service = new LiveInterviewService(apiKey);
      serviceRef.current = service;

      await service.connect(
        () => {
            // Disconnect callback
            setIsConnected(false);
            setIsConnecting(false);
            setIsMuted(false);
            
            if (serviceRef.current) {
                setHistory(serviceRef.current.getHistory());
                setIsModalOpen(true);
            }
        },
        (updatedHistory) => {
            // Chat Update callback
            setHistory(updatedHistory);
        }
      );

      setIsConnected(true);
      setIsMuted(false);
      setAnalysers(service.getAnalysers());
    } catch (error) {
      console.error("Failed to connect:", error);
      setIsConnecting(false);
      alert("Could not connect to the interview service. Please try again.");
    }
  };

  const handleDisconnect = async () => {
    if (serviceRef.current) {
      await serviceRef.current.disconnect();
    }
  };

  const handleToggleMute = () => {
    if (serviceRef.current) {
      const nextMuteState = !isMuted;
      serviceRef.current.setMute(nextMuteState);
      setIsMuted(nextMuteState);
    }
  };

  if (!apiKey) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 text-center">
        <div className="max-w-md w-full bg-slate-900 p-8 rounded-3xl border border-red-900/50 shadow-2xl">
          <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertTriangle className="text-red-500" size={32} />
          </div>
          <h1 className="text-2xl font-bold text-white mb-3">Configuration Missing</h1>
          <p className="text-slate-400 mb-6">
            The API Key is not configured in this environment.
          </p>
          <div className="bg-slate-950 p-4 rounded-lg text-left text-sm font-mono text-slate-500 border border-slate-800">
            <p>Please add <span className="text-indigo-400">API_KEY</span> to your environment variables.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 md:p-6 relative overflow-hidden font-sans text-slate-200">
      {/* Background Gradients */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] bg-indigo-900/10 rounded-full blur-[150px]" />
        <div className="absolute -bottom-[20%] -right-[10%] w-[50%] h-[50%] bg-purple-900/10 rounded-full blur-[150px]" />
      </div>

      <div className="z-10 w-full max-w-6xl flex flex-col h-[90vh] gap-6">
        {/* Header */}
        <header className="flex items-center justify-between pb-4 border-b border-slate-800/50 shrink-0">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-gradient-to-br from-indigo-600 to-violet-700 rounded-2xl shadow-lg shadow-indigo-500/20 ring-1 ring-white/10">
              <Terminal className="text-white" size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">Mock SDE Interviewer</h1>
              <p className="text-slate-400 text-xs font-medium uppercase tracking-widest mt-1">Interactive AI Assessment</p>
            </div>
          </div>
          
          <div className="hidden md:flex gap-3">
            {[
              { icon: Code, label: 'Algorithms' },
              { icon: Cpu, label: 'System Design' },
              { icon: BookOpen, label: 'Behavioral' }
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2 px-4 py-2 rounded-full border border-slate-800 bg-slate-900/60 text-xs font-bold uppercase tracking-wider text-slate-400 shadow-sm">
                <item.icon size={14} />
                {item.label}
              </div>
            ))}
          </div>
        </header>

        {/* Main Content - Split between Visualizer and Transcript */}
        <main className="flex-1 flex flex-col gap-4 min-h-0">
            {/* Visualizer Container */}
            <div className="relative flex-1 min-h-0 rounded-3xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-900/40 backdrop-blur-md">
              <AudioVisualizer 
                inputAnalyser={analysers.input} 
                outputAnalyser={analysers.output} 
                isActive={isConnected}
              />
              
              {!isConnected && !isConnecting && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-8 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-700">
                  <div className="max-w-xl space-y-8">
                    <div className="relative">
                      <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full blur opacity-20"></div>
                      <h2 className="relative text-4xl md:text-5xl font-extrabold text-white tracking-tight">
                        Master Your Interview
                      </h2>
                    </div>
                    <p className="text-slate-400 text-lg leading-relaxed font-light">
                      Connect to start a real-time voice simulation covering <span className="text-indigo-400 font-medium">DSA</span>, <span className="text-purple-400 font-medium">System Design</span>, and <span className="text-sky-400 font-medium">Behavioral</span> topics.
                    </p>
                  </div>
                </div>
              )}
            </div>
            
            {/* Live Transcript Section */}
            <div className="h-1/3 min-h-[200px] rounded-3xl border border-slate-800 bg-slate-900/60 backdrop-blur-md overflow-hidden flex flex-col shadow-inner">
                <div className="px-6 py-3 border-b border-slate-800/50 bg-slate-900/50 flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-slate-600'}`}></div>
                    <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Live Transcript</h3>
                </div>
                <div className="flex-1 overflow-y-auto p-6 space-y-4 scroll-smooth">
                    {history.length === 0 && isConnected && (
                         <div className="flex h-full items-center justify-center text-slate-500 text-sm italic">
                             Listening...
                         </div>
                    )}
                    {history.length === 0 && !isConnected && (
                         <div className="flex h-full items-center justify-center text-slate-500 text-sm">
                             Transcript will appear here when the interview starts.
                         </div>
                    )}
                    {history.map((turn, i) => (
                        <div key={i} className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div 
                                className={`max-w-[85%] px-5 py-3 rounded-2xl text-sm leading-relaxed shadow-sm ${
                                    turn.role === 'user' 
                                        ? 'bg-indigo-600/20 text-indigo-100 rounded-br-sm border border-indigo-500/20' 
                                        : 'bg-slate-800 text-slate-200 rounded-bl-sm border border-slate-700'
                                }`}
                            >
                                <span className={`text-[10px] font-bold uppercase tracking-wider block mb-1 ${turn.role === 'user' ? 'text-indigo-400' : 'text-purple-400'}`}>
                                    {turn.role === 'ai' ? 'Interviewer' : 'You'}
                                </span>
                                {turn.text}
                            </div>
                        </div>
                    ))}
                    <div ref={transcriptEndRef} />
                </div>
            </div>
        </main>

        {/* Controls Footer */}
        <footer className="flex justify-center items-center py-6 shrink-0">
          <Controls 
            isConnected={isConnected} 
            isConnecting={isConnecting} 
            onConnect={handleConnect} 
            onDisconnect={handleDisconnect}
            isMuted={isMuted}
            onToggleMute={handleToggleMute}
          />
        </footer>
      </div>

      {/* Modal */}
      <FeedbackModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        history={history}
      />
    </div>
  );
};

export default App;
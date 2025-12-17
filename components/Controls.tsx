import React from 'react';
import { Mic, MicOff, PhoneOff, Play, Loader2 } from 'lucide-react';

interface ControlsProps {
  isConnected: boolean;
  isConnecting: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

const Controls: React.FC<ControlsProps> = ({ 
  isConnected, 
  isConnecting, 
  onConnect, 
  onDisconnect,
  isMuted,
  onToggleMute
}) => {
  if (isConnected) {
    return (
      <div className="flex items-center gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <button
          onClick={onToggleMute}
          className={`relative p-5 rounded-full transition-all duration-300 hover:scale-105 active:scale-95 shadow-lg ${
            isMuted 
              ? 'bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20 shadow-red-900/20' 
              : 'bg-slate-800 text-white border border-slate-700 hover:bg-slate-700 hover:border-slate-600 shadow-xl shadow-slate-900/50'
          }`}
          title={isMuted ? "Unmute Microphone" : "Mute Microphone"}
        >
          {isMuted ? <MicOff size={28} strokeWidth={2} /> : <Mic size={28} strokeWidth={2} />}
          {/* Status Indicator */}
          <span className={`absolute top-0 right-0 w-3 h-3 rounded-full border-2 border-slate-900 ${isMuted ? 'bg-red-500' : 'bg-green-500'}`} />
        </button>

        <button
          onClick={onDisconnect}
          className="group relative flex items-center justify-center gap-3 px-8 py-4 bg-slate-800 hover:bg-red-950/30 text-red-400 hover:text-red-300 border border-slate-700 hover:border-red-900/50 rounded-full transition-all duration-300 shadow-xl hover:shadow-red-900/10"
        >
          <div className="p-1.5 bg-red-500/10 rounded-full group-hover:bg-red-500/20 transition-colors">
            <PhoneOff size={20} />
          </div>
          <span className="font-semibold tracking-wide">End Session</span>
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={onConnect}
        disabled={isConnecting}
        className={`group relative flex items-center gap-4 px-10 py-5 bg-gradient-to-r from-indigo-600 via-purple-600 to-violet-600 hover:from-indigo-500 hover:via-purple-500 hover:to-violet-500 text-white rounded-full shadow-2xl shadow-indigo-900/40 transition-all duration-300 transform hover:-translate-y-1 hover:shadow-indigo-900/60 disabled:opacity-80 disabled:cursor-not-allowed disabled:transform-none`}
      >
        {isConnecting ? (
          <>
            <Loader2 className="animate-spin" size={24} />
            <span className="font-bold text-lg tracking-wide">Connecting...</span>
          </>
        ) : (
          <>
              <div className="absolute inset-0 rounded-full border border-white/10 group-hover:border-white/20" />
              <div className="p-1 bg-white/20 rounded-full backdrop-blur-sm">
                <Play size={20} fill="currentColor" className="ml-0.5" />
              </div>
              <span className="font-bold text-lg tracking-wide">Start Interview</span>
          </>
        )}
      </button>
      
      {/* Decorative Glow behind button */}
      {!isConnecting && (
        <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full blur opacity-20 group-hover:opacity-40 transition duration-200 -z-10" />
      )}
    </div>
  );
};

export default Controls;

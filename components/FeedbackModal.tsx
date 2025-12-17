import React from 'react';
import { X, MessageSquare, Download, CheckCircle } from 'lucide-react';
import { ChatTurn } from '../types';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  history: ChatTurn[];
}

const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose, history }) => {
  if (!isOpen) return null;

  const downloadTranscript = () => {
    const text = history.map(turn => `${turn.role.toUpperCase()}: ${turn.text}`).join('\n\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'interview-transcript.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-300">
        
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <CheckCircle className="text-green-500" size={24} />
              Interview Completed
            </h2>
            <p className="text-slate-400 text-sm mt-1">Review your session transcript below</p>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {history.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <MessageSquare size={48} className="mx-auto mb-4 opacity-20" />
              <p>No conversation recorded.</p>
            </div>
          ) : (
            history.map((turn, index) => (
              <div key={index} className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div 
                  className={`max-w-[80%] p-4 rounded-2xl ${
                    turn.role === 'user' 
                      ? 'bg-indigo-600/20 text-indigo-100 rounded-tr-none border border-indigo-500/30' 
                      : 'bg-slate-800/50 text-slate-200 rounded-tl-none border border-slate-700'
                  }`}
                >
                  <p className="text-xs font-bold mb-1 opacity-50 uppercase tracking-wider">
                    {turn.role === 'ai' ? 'Interviewer' : 'You'}
                  </p>
                  <p className="leading-relaxed whitespace-pre-wrap">{turn.text}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-800 bg-slate-900/50 rounded-b-2xl flex justify-between items-center">
            <div className="text-xs text-slate-500">
                {history.length} turns recorded
            </div>
          <button
            onClick={downloadTranscript}
            disabled={history.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download size={16} />
            Download Transcript
          </button>
        </div>
      </div>
    </div>
  );
};

export default FeedbackModal;
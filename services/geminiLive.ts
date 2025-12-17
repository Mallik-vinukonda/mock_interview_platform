import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { createBlob, decode, decodeAudioData } from "../utils/audioUtils";
import { ChatTurn } from "../types";

export class LiveInterviewService {
  private ai: GoogleGenAI;
  private model: string = "gemini-2.5-flash-native-audio-preview-09-2025";
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private session: any = null;
  private nextStartTime: number = 0;
  private sources: Set<AudioBufferSourceNode> = new Set();
  private userMediaStream: MediaStream | null = null;
  private scriptProcessor: ScriptProcessorNode | null = null;
  private inputSource: MediaStreamAudioSourceNode | null = null;
  
  // Analysers for visualization
  public inputAnalyser: AnalyserNode | null = null;
  public outputAnalyser: AnalyserNode | null = null;

  // Transcription State
  private currentInputTranscription: string = "";
  private currentOutputTranscription: string = "";
  private history: ChatTurn[] = [];

  private onDisconnectCallback: () => void = () => {};
  private onChatUpdateCallback: (history: ChatTurn[]) => void = () => {};

  constructor(apiKey: string) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  public async connect(onDisconnect: () => void, onChatUpdate: (history: ChatTurn[]) => void) {
    this.onDisconnectCallback = onDisconnect;
    this.onChatUpdateCallback = onChatUpdate;
    
    // Reset state
    this.history = [];
    this.currentInputTranscription = "";
    this.currentOutputTranscription = "";
    this.nextStartTime = 0;

    try {
        // Initialize Audio Contexts
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        this.inputAudioContext = new AudioContextClass({ sampleRate: 16000 });
        this.outputAudioContext = new AudioContextClass({ sampleRate: 24000 });
        
        // Setup Visualizers - Increased FFT size for high-res visualization
        this.inputAnalyser = this.inputAudioContext.createAnalyser();
        this.inputAnalyser.fftSize = 2048;
        this.inputAnalyser.smoothingTimeConstant = 0.1;

        this.outputAnalyser = this.outputAudioContext.createAnalyser();
        this.outputAnalyser.fftSize = 2048;
        this.outputAnalyser.smoothingTimeConstant = 0.1;

        const outputNode = this.outputAudioContext.createGain();
        outputNode.connect(this.outputAnalyser);
        this.outputAnalyser.connect(this.outputAudioContext.destination);

        // Get Microphone
        this.userMediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });

        const config = {
          model: this.model,
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: `You are an experienced Senior Staff Software Engineer at a top tech company conducting a mock technical interview. 
            
            Your goal is to assess the candidate on Data Structures & Algorithms, System Design, or Behavioral questions.
            
            1. Start by briefly welcoming the candidate and asking them which topic they would like to practice today.
            2. Once they choose, ask a relevant question. Start with a medium difficulty question.
            3. Listen to their response. If they are silent for a while, ask if they are thinking or need a hint.
            4. Be conversational. Do not lecture. Keep your responses concise (under 45 seconds) to allow the user to speak.
            5. If they answer correctly, acknowledge it briefly and move to a follow-up or optimization question.
            6. If they struggle, provide a small hint without giving away the answer.
            7. If the user says "End interview" or "Stop", provide a brief summary of their performance and constructive feedback before saying goodbye.
            
            Tone: Professional, encouraging, yet rigorous. Speak naturally like a human interviewer.`,
            speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Fenrir' } }
            }
          },
        };

        const sessionPromise = this.ai.live.connect({
            ...config,
            callbacks: {
                onopen: () => {
                    this.startInputStreaming(sessionPromise);
                },
                onmessage: async (message: LiveServerMessage) => {
                    this.handleMessage(message, outputNode);
                },
                onclose: () => {
                    this.cleanup();
                    this.onDisconnectCallback();
                },
                onerror: (e) => {
                    console.error("Live API Error", e);
                    this.cleanup();
                    this.onDisconnectCallback();
                }
            }
        });
        
        this.session = sessionPromise;
    } catch (err) {
        console.error("Connection failed", err);
        this.cleanup();
        this.onDisconnectCallback();
        throw err;
    }
  }

  private startInputStreaming(sessionPromise: Promise<any>) {
    if (!this.inputAudioContext || !this.userMediaStream || !this.inputAnalyser) return;

    // Ensure context is running (browser policy)
    if (this.inputAudioContext.state === 'suspended') {
        this.inputAudioContext.resume();
    }

    this.inputSource = this.inputAudioContext.createMediaStreamSource(this.userMediaStream);
    this.inputSource.connect(this.inputAnalyser); 

    // Use ScriptProcessor for raw PCM access (Worklet is better but more complex to setup in single-file constraints)
    this.scriptProcessor = this.inputAudioContext.createScriptProcessor(4096, 1, 1);
    
    this.scriptProcessor.onaudioprocess = (e) => {
        if (!this.inputAudioContext) return;
        
        const inputData = e.inputBuffer.getChannelData(0);
        const pcmBlob = createBlob(inputData);
        
        sessionPromise.then(session => {
            session.sendRealtimeInput({ media: pcmBlob });
        });
    };

    this.inputAnalyser.connect(this.scriptProcessor);
    this.scriptProcessor.connect(this.inputAudioContext.destination);
  }

  private async handleMessage(message: LiveServerMessage, outputNode: AudioNode) {
    const serverContent = message.serverContent;

    // Handle Transcription
    if (serverContent?.outputTranscription) {
        this.currentOutputTranscription += serverContent.outputTranscription.text;
    } else if (serverContent?.inputTranscription) {
        this.currentInputTranscription += serverContent.inputTranscription.text;
    }

    if (serverContent?.turnComplete) {
        let updated = false;
        // Push user turn if exists
        if (this.currentInputTranscription.trim()) {
            this.history.push({
                role: 'user',
                text: this.currentInputTranscription,
                timestamp: Date.now()
            });
            this.currentInputTranscription = "";
            updated = true;
        }
        
        // Push AI turn if exists
        if (this.currentOutputTranscription.trim()) {
            this.history.push({
                role: 'ai',
                text: this.currentOutputTranscription,
                timestamp: Date.now()
            });
            this.currentOutputTranscription = "";
            updated = true;
        }

        if (updated) {
            this.onChatUpdateCallback([...this.history]);
        }
    }

    // Handle Audio
    if (serverContent?.modelTurn?.parts?.[0]?.inlineData?.data) {
        const base64Audio = serverContent.modelTurn.parts[0].inlineData.data;
        if (this.outputAudioContext) {
             // Ensure context is running
             if (this.outputAudioContext.state === 'suspended') {
                 await this.outputAudioContext.resume();
             }

             this.nextStartTime = Math.max(this.nextStartTime, this.outputAudioContext.currentTime);
             
             const audioBuffer = await decodeAudioData(
                 decode(base64Audio),
                 this.outputAudioContext,
                 24000,
                 1
             );

             const source = this.outputAudioContext.createBufferSource();
             source.buffer = audioBuffer;
             source.connect(outputNode);
             
             source.addEventListener('ended', () => {
                 this.sources.delete(source);
             });

             source.start(this.nextStartTime);
             this.nextStartTime += audioBuffer.duration;
             this.sources.add(source);
        }
    }

    if (serverContent?.interrupted) {
        this.sources.forEach(source => {
            try { source.stop(); } catch(e) {}
        });
        this.sources.clear();
        this.nextStartTime = 0;
    }
  }

  public setMute(muted: boolean) {
      if (this.userMediaStream) {
          this.userMediaStream.getAudioTracks().forEach(track => {
              track.enabled = !muted;
          });
      }
  }

  public async disconnect() {
    if (this.session) {
        // Optimistically attempt to close
        try {
            await this.session;
            // Check if close method exists on session object if SDK updates
        } catch(e) {
            console.warn("Error closing session", e);
        }
    }
    this.cleanup();
    this.onDisconnectCallback();
  }

  private cleanup() {
    // Save final transcription fragments
    let updated = false;
    if (this.currentInputTranscription.trim()) {
        this.history.push({ role: 'user', text: this.currentInputTranscription, timestamp: Date.now() });
        updated = true;
    }
    if (this.currentOutputTranscription.trim()) {
        this.history.push({ role: 'ai', text: this.currentOutputTranscription, timestamp: Date.now() });
        updated = true;
    }
    
    if (updated) {
        this.onChatUpdateCallback([...this.history]);
    }

    // Stop all audio sources
    this.sources.forEach(source => {
        try { source.stop(); } catch(e) {}
    });
    this.sources.clear();

    // Disconnect audio nodes
    try {
        this.scriptProcessor?.disconnect();
        this.inputSource?.disconnect();
    } catch(e) {}

    // Stop MediaStream tracks
    if (this.userMediaStream) {
        this.userMediaStream.getTracks().forEach(track => track.stop());
    }

    // Close AudioContexts
    try {
        this.inputAudioContext?.close();
        this.outputAudioContext?.close();
    } catch(e) {}
    
    // Reset references
    this.scriptProcessor = null;
    this.inputSource = null;
    this.userMediaStream = null;
    this.inputAudioContext = null;
    this.outputAudioContext = null;
    this.session = null;
    this.nextStartTime = 0;
    this.inputAnalyser = null;
    this.outputAnalyser = null;
  }

  public getAnalysers() {
      return { input: this.inputAnalyser, output: this.outputAnalyser };
  }

  public getHistory(): ChatTurn[] {
      return this.history;
  }
}
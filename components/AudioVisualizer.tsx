import React, { useEffect, useRef } from 'react';

interface AudioVisualizerProps {
  inputAnalyser: AnalyserNode | null;
  outputAnalyser: AnalyserNode | null;
  isActive: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  color: string;
}

const AudioVisualizer: React.FC<AudioVisualizerProps> = ({ inputAnalyser, outputAnalyser, isActive }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // State for smoothing animations
  const state = useRef({
    inputVolume: 0,
    outputVolume: 0,
    rotation: 0,
    particles: [] as Particle[]
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let animationId: number;

    const resizeCanvas = () => {
      const { width, height } = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    // Configuration
    const FFT_SIZE = 512; // Optimal balance for visuals
    const SMOOTHING = 0.15; // Lower = smoother, Higher = more responsive
    
    const inputData = new Uint8Array(FFT_SIZE);
    const outputData = new Uint8Array(FFT_SIZE);

    // Helper: Linear Interpolation
    const lerp = (start: number, end: number, t: number) => start * (1 - t) + end * t;

    // Helper: Create Particles
    const spawnParticle = (x: number, y: number, intensity: number, isOutput: boolean) => {
      if (state.current.particles.length > 100) return; // Limit count
      
      // Violet for AI, Sky Blue for User
      const color = isOutput ? '167, 139, 250' : '56, 189, 248';
      
      state.current.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 2 * intensity,
        vy: (Math.random() - 0.5) * 2 * intensity,
        size: Math.random() * 3 + 1,
        alpha: 1,
        life: 1.0,
        color
      });
    };

    const draw = (timestamp: number) => {
      const width = canvas.width / (window.devicePixelRatio || 1);
      const height = canvas.height / (window.devicePixelRatio || 1);
      const centerX = width / 2;
      const centerY = height / 2;

      // Clear canvas
      ctx.clearRect(0, 0, width, height);

      if (!isActive) {
        // Idle Animation
        const idlePulse = Math.sin(timestamp / 1000) * 0.1 + 0.9;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 30 * idlePulse, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(99, 102, 241, 0.2)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(99, 102, 241, 0.4)';
        ctx.stroke();
        animationId = requestAnimationFrame(draw);
        return;
      }

      // --- 1. DATA ACQUISITION & SMOOTHING ---
      let currentInputVol = 0;
      let currentOutputVol = 0;

      if (inputAnalyser) {
        inputAnalyser.getByteFrequencyData(inputData);
        const sum = inputData.reduce((a, b) => a + b, 0);
        const avg = sum / inputData.length;
        // Normalize 0-1
        currentInputVol = Math.min(1, avg / 100); 
      }

      if (outputAnalyser) {
        outputAnalyser.getByteFrequencyData(outputData);
        const sum = outputData.reduce((a, b) => a + b, 0);
        const avg = sum / outputData.length;
        currentOutputVol = Math.min(1, avg / 100);
      }

      // Lerp for smoothness
      state.current.inputVolume = lerp(state.current.inputVolume, currentInputVol, SMOOTHING);
      state.current.outputVolume = lerp(state.current.outputVolume, currentOutputVol, SMOOTHING);
      
      // Continuous rotation
      state.current.rotation += 0.005 + (state.current.outputVolume * 0.05);

      const iVol = state.current.inputVolume;
      const oVol = state.current.outputVolume;

      // --- 2. PARTICLES BACKGROUND ---
      // Spawn particles based on activity
      if (oVol > 0.1 && Math.random() > 0.5) spawnParticle(centerX, centerY, oVol, true);
      if (iVol > 0.1 && Math.random() > 0.5) spawnParticle(centerX, centerY, iVol, false);

      state.current.particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.01;
        p.alpha = p.life;
        
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`; 
        ctx.fill();
      });
      // Cleanup dead particles
      state.current.particles = state.current.particles.filter(p => p.life > 0);


      // --- 3. USER VISUALIZATION (Outer Ring) ---
      // Multiple expanding rings for user voice
      if (iVol > 0.01) {
        const ringCount = 3;
        for (let i = 0; i < ringCount; i++) {
            const ringSize = 60 + (i * 30) + (iVol * 100);
            const opacity = (1 - (i / ringCount)) * iVol;
            
            ctx.beginPath();
            ctx.arc(centerX, centerY, ringSize, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(56, 189, 248, ${opacity})`; // Sky Blue
            ctx.lineWidth = 2;
            ctx.stroke();
        }
      }

      // --- 4. AI VISUALIZATION (Core) ---
      // Complex geometric shape for AI
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(state.current.rotation);

      // Glow
      const glowRadius = 40 + (oVol * 100);
      const gradient = ctx.createRadialGradient(0, 0, 10, 0, 0, glowRadius);
      gradient.addColorStop(0, 'rgba(139, 92, 246, 0.8)'); // Violet
      gradient.addColorStop(0.5, `rgba(139, 92, 246, ${0.3 + oVol * 0.4})`);
      gradient.addColorStop(1, 'rgba(139, 92, 246, 0)');
      
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(0, 0, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Inner Core Hexagon/Circle
      const coreSize = 30 + (oVol * 40);
      ctx.beginPath();
      ctx.arc(0, 0, coreSize, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.8 + oVol * 0.2})`;
      ctx.fill();

      // Rotating Dashed Ring
      ctx.beginPath();
      ctx.arc(0, 0, coreSize + 15, 0, Math.PI * 2);
      ctx.setLineDash([10, 15]);
      ctx.strokeStyle = `rgba(192, 132, 252, ${0.6 + oVol * 0.4})`; // Light Purple
      ctx.lineWidth = 3;
      ctx.stroke();
      
      ctx.restore();

      // --- 5. WAVEFORM OVERLAY ---
      // Draw a subtle line graph of the frequencies
      if (outputAnalyser) {
        const barWidth = width / outputData.length;
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        for (let i = 0; i < outputData.length; i += 5) { // Skip some for performance
             const v = outputData[i] / 255;
             const y = height - (v * height * 0.2);
             const x = i * barWidth * 5; // Adjust for skip
             if(i===0) ctx.moveTo(x, y);
             else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      animationId = requestAnimationFrame(draw);
    };

    animationId = requestAnimationFrame(draw);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      cancelAnimationFrame(animationId);
    };
  }, [inputAnalyser, outputAnalyser, isActive]);

  return (
    <div ref={containerRef} className="relative w-full h-full rounded-3xl overflow-hidden bg-slate-900 border border-slate-800 shadow-2xl">
      {/* Optional Grid Background */}
      <div className="absolute inset-0 opacity-10 pointer-events-none" 
           style={{ backgroundImage: 'radial-gradient(circle at center, #475569 1px, transparent 1px)', backgroundSize: '30px 30px' }}>
      </div>
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};

export default AudioVisualizer;
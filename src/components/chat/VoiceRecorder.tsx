import React, { useState, useEffect, useRef } from 'react';
import { Trash2, Send, Pause, Play } from 'lucide-react';
import { formatDuration } from '../../utils/formatters';

interface VoiceRecorderProps {
  onSendVoice: (audioBlob: Blob, durationSec: number) => void;
  onCancel: () => void;
}

const BAR_COUNT = 22;

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({ onSendVoice, onCancel }) => {
  const [duration, setDuration] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [levels, setLevels] = useState<number[]>(() => new Array(BAR_COUNT).fill(18));

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const isPausedRef = useRef<boolean>(false);
  isPausedRef.current = isPaused;

  useEffect(() => {
    let isMounted = true;

    const startRecording = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        audioChunksRef.current = [];

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) {
            audioChunksRef.current.push(e.data);
          }
        };

        recorder.start(100);

        timerRef.current = setInterval(() => {
          if (!isPausedRef.current) {
            setDuration((d) => d + 1);
          }
        }, 1000);

        // Live Web Audio API Waveform Visualizer
        try {
          const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
          if (AudioCtx) {
            const ctx = new AudioCtx();
            audioCtxRef.current = ctx;
            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 64;
            source.connect(analyser);
            const dataArray = new Uint8Array(analyser.frequencyBinCount);

            const tick = () => {
              if (!isMounted) return;
              if (!isPausedRef.current) {
                analyser.getByteFrequencyData(dataArray);
                const nextLevels: number[] = [];
                for (let i = 0; i < BAR_COUNT; i++) {
                  const val = dataArray[i % dataArray.length] || 0;
                  const height = Math.max(15, Math.min(100, Math.round((val / 255) * 100)));
                  nextLevels.push(height);
                }
                setLevels(nextLevels);
              }
              rafRef.current = requestAnimationFrame(tick);
            };
            rafRef.current = requestAnimationFrame(tick);
          }
        } catch {}
      } catch (err) {
        console.error('Microphone access error:', err);
        onCancel();
      }
    };

    startRecording();

    return () => {
      isMounted = false;
      if (timerRef.current) clearInterval(timerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleTogglePause = () => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    try {
      if (isPaused && rec.state === 'paused') {
        rec.resume();
        setIsPaused(false);
      } else if (!isPaused && rec.state === 'recording') {
        rec.pause();
        setIsPaused(true);
      }
    } catch {}
  };

  const handleFinish = () => {
    if (!mediaRecorderRef.current) return;
    if (timerRef.current) clearInterval(timerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    mediaRecorderRef.current.onstop = () => {
      const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      onSendVoice(audioBlob, Math.max(1, duration));
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };

    mediaRecorderRef.current.stop();
  };

  const handleCancel = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
    }
    onCancel();
  };

  return (
    <div className="flex items-center justify-between gap-3 w-full bg-[#202c33] px-3.5 py-2 rounded-full border border-[#00a884]/30 animate-slide-up shadow-lg">
      {/* Left: Delete + Live Timer */}
      <div className="flex items-center gap-2.5 flex-shrink-0">
        <button
          type="button"
          onClick={handleCancel}
          className="p-2 rounded-full text-[#8696a0] hover:text-red-400 hover:bg-red-500/15 active:scale-90 transition cursor-pointer"
          title="Discard voice note"
        >
          <Trash2 className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        <span className="relative flex h-2.5 w-2.5">
          {!isPaused && (
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
          )}
          <span
            className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
              isPaused ? 'bg-amber-400' : 'bg-red-500'
            }`}
          />
        </span>

        <span className="text-xs sm:text-sm font-mono text-white font-semibold tabular-nums min-w-[40px]">
          {formatDuration(duration)}
        </span>
      </div>

      {/* Center: Live Audio Waveform Visualizer */}
      <div className="flex-1 flex items-center justify-center gap-[3px] h-8 px-2 overflow-hidden">
        {levels.map((lvl, idx) => (
          <span
            key={idx}
            className={`w-[3px] rounded-full transition-all duration-75 ${
              isPaused ? 'bg-amber-400/50' : 'bg-[#00a884]'
            }`}
            style={{
              height: `${Math.max(4, Math.round((lvl / 100) * 26))}px`,
              opacity: isPaused ? 0.55 : 0.65 + (lvl / 100) * 0.35,
            }}
          />
        ))}
      </div>

      {/* Right: Pause/Resume & Send */}
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <button
          type="button"
          onClick={handleTogglePause}
          className="p-2 rounded-full bg-[#182229] hover:bg-[#2a3942] text-white active:scale-90 transition cursor-pointer border border-white/10"
          title={isPaused ? 'Resume recording' : 'Pause recording'}
        >
          {isPaused ? <Play className="w-4 h-4 text-[#00a884] ml-0.5" /> : <Pause className="w-4 h-4 text-red-400" />}
        </button>

        <button
          type="button"
          onClick={handleFinish}
          className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#00a884] to-[#14e2b0] hover:brightness-110 active:scale-90 text-white transition shadow-lg shadow-[#00a884]/35 flex items-center justify-center cursor-pointer"
          title="Send voice note"
        >
          <Send className="w-4 h-4 ml-0.5" />
        </button>
      </div>
    </div>
  );
};

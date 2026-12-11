/**
 * Bidirectional 16kHz input / 24kHz output PCM audio engine for real-time voice conversations.
 * Handles arbitrary browser hardware sample rates via linear downsampling and gapless playback
 * scheduling with instant barge-in interruption flush.
 */

function downsampleFloat32ToInt16(
  input: Float32Array,
  inputSampleRate: number,
  targetSampleRate: number
): Int16Array {
  if (inputSampleRate === targetSampleRate) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  const ratio = inputSampleRate / targetSampleRate;
  const outLength = Math.max(1, Math.floor(input.length / ratio));
  const out = new Int16Array(outLength);

  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(idx + 1, input.length - 1)] ?? s0;
    const sample = Math.max(-1, Math.min(1, s0 + (s1 - s0) * frac));
    out[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  return out;
}

function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64Pcm24kToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

export class LiveAudioEngine {
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private outputAnalyser: AnalyserNode | null = null;
  private outputGain: GainNode | null = null;
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micProcessor: ScriptProcessorNode | null = null;
  private activeSources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;
  private isMuted = false;
  private isDisposed = false;
  private onPcmChunk: ((base64: string) => void) | null = null;
  private onInputLevel: ((level: number) => void) | null = null;
  private onPlaybackChange: ((playing: boolean) => void) | null = null;

  async start(options: {
    onPcmChunk: (base64: string) => void;
    onInputLevel?: (level: number) => void;
    onPlaybackChange?: (playing: boolean) => void;
  }): Promise<void> {
    this.isDisposed = false;
    this.onPcmChunk = options.onPcmChunk;
    this.onInputLevel = options.onInputLevel || null;
    this.onPlaybackChange = options.onPlaybackChange || null;

    // Request microphone IMMEDIATELY in the user click gesture (before any AudioContext await!)
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone access is not available in this browser.');
    }

    try {
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (constraintErr: any) {
      // Fall back to plain { audio: true } whenever hardware/driver rejects constraints
      if (constraintErr?.name !== 'NotAllowedError' && constraintErr?.name !== 'PermissionDeniedError') {
        this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } else {
        throw constraintErr;
      }
    }

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;

    // Always use native hardware sample rate:
    // - outputCtx.createBuffer(1, len, 24000) resamples 24kHz Gemini PCM natively
    // - inputCtx matches micStream hardware rate (avoids Firefox/Chrome/Android NotSupportedError on createMediaStreamSource)
    //   and downsampleFloat32ToInt16() downsamples cleanly to 16kHz PCM
    this.outputCtx = new AudioCtx();
    if (this.outputCtx.state === 'suspended') {
      void this.outputCtx.resume().catch(() => {});
    }
    this.outputGain = this.outputCtx.createGain();
    this.outputGain.gain.value = 1;
    this.outputAnalyser = this.outputCtx.createAnalyser();
    this.outputAnalyser.fftSize = 256;
    this.outputGain.connect(this.outputAnalyser);
    this.outputAnalyser.connect(this.outputCtx.destination);

    this.inputCtx = new AudioCtx();
    if (this.inputCtx.state === 'suspended') {
      void this.inputCtx.resume().catch(() => {});
    }

    this.micSource = this.inputCtx.createMediaStreamSource(this.micStream);
    this.micProcessor = this.inputCtx.createScriptProcessor(4096, 1, 1);

    // Silent sink prevents feedback loop while keeping onaudioprocess active across browsers
    const silentGain = this.inputCtx.createGain();
    silentGain.gain.value = 0;

    this.micSource.connect(this.micProcessor);
    this.micProcessor.connect(silentGain);
    silentGain.connect(this.inputCtx.destination);

    const actualInputRate = this.inputCtx.sampleRate;

    this.micProcessor.onaudioprocess = (event) => {
      if (this.isDisposed) return;
      const channelData = event.inputBuffer.getChannelData(0);

      if (this.isMuted) {
        this.onInputLevel?.(0);
        return;
      }

      // Compute smoothed RMS level for visual feedback
      let sumSq = 0;
      for (let i = 0; i < channelData.length; i++) {
        sumSq += channelData[i] * channelData[i];
      }
      const rms = Math.sqrt(sumSq / channelData.length);
      this.onInputLevel?.(Math.min(1, rms * 5.5));

      const pcm16 = downsampleFloat32ToInt16(channelData, actualInputRate, 16000);
      const base64 = int16ToBase64(pcm16);
      this.onPcmChunk?.(base64);
    };
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (muted) {
      this.onInputLevel?.(0);
    }
  }

  enqueueAudioChunk(base64Pcm24k: string): void {
    if (this.isDisposed || !this.outputCtx || !this.outputGain) return;
    if (this.outputCtx.state === 'suspended') {
      void this.outputCtx.resume();
    }

    const float32 = base64Pcm24kToFloat32(base64Pcm24k);
    if (float32.length === 0) return;

    const buffer = this.outputCtx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(float32, 0);

    const source = this.outputCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.outputGain);

    const now = this.outputCtx.currentTime;
    if (this.nextStartTime < now + 0.02) {
      this.nextStartTime = now + 0.04;
    }

    const startAt = this.nextStartTime;
    this.nextStartTime += buffer.duration;

    this.activeSources.add(source);
    if (this.activeSources.size === 1) {
      this.onPlaybackChange?.(true);
    }

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0) {
        this.onPlaybackChange?.(false);
      }
    };

    try {
      source.start(startAt);
    } catch {
      this.activeSources.delete(source);
    }
  }

  interruptPlayback(): void {
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch {
        // already stopped
      }
    }
    this.activeSources.clear();
    this.nextStartTime = 0;
    this.onPlaybackChange?.(false);
  }

  getOutputLevel(): number {
    if (!this.outputAnalyser || this.activeSources.size === 0) return 0;
    const data = new Uint8Array(this.outputAnalyser.frequencyBinCount);
    this.outputAnalyser.getByteTimeDomainData(data);
    let sumSq = 0;
    for (let i = 0; i < data.length; i++) {
      const normalized = (data[i] - 128) / 128;
      sumSq += normalized * normalized;
    }
    const rms = Math.sqrt(sumSq / data.length);
    return Math.min(1, rms * 4.5);
  }

  /**
   * Detaches and returns the active MediaStream without stopping its tracks,
   * allowing seamless handoff to MediaRecorder fallback without re-prompting for mic permission.
   */
  detachMicStream(): MediaStream | null {
    const stream = this.micStream;
    this.micStream = null;
    try {
      this.micProcessor?.disconnect();
    } catch {
      // ignore
    }
    try {
      this.micSource?.disconnect();
    } catch {
      // ignore
    }
    this.micProcessor = null;
    this.micSource = null;
    return stream;
  }

  dispose(): void {
    this.isDisposed = true;
    this.interruptPlayback();

    try {
      this.micProcessor?.disconnect();
    } catch {
      // ignore
    }
    try {
      this.micSource?.disconnect();
    } catch {
      // ignore
    }
    if (this.micStream) {
      for (const track of this.micStream.getTracks()) {
        track.stop();
      }
    }
    try {
      void this.inputCtx?.close();
    } catch {
      // ignore
    }
    try {
      void this.outputCtx?.close();
    } catch {
      // ignore
    }

    this.micProcessor = null;
    this.micSource = null;
    this.micStream = null;
    this.inputCtx = null;
    this.outputCtx = null;
    this.outputAnalyser = null;
    this.outputGain = null;
    this.onPcmChunk = null;
    this.onInputLevel = null;
    this.onPlaybackChange = null;
  }
}

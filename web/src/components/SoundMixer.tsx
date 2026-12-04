"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Headphones, Pause, Play, Timer, Volume2 } from "lucide-react";
import type { Locale, SoundMixPreset } from "@/lib/types";
import { t } from "./types-ui";

type LayerKey = keyof SoundMixPreset["layers"];

interface SoundMixerProps {
  locale: Locale;
  defaultPresetId?: string;
  compact?: boolean;
  dormQuietMode?: boolean;
  onPlayingChange?: (playing: boolean) => void;
}

const SOUND_PRESETS: SoundMixPreset[] = [
  {
    id: "deep-focus",
    nameZh: "DDL 专注降噪",
    nameEn: "Deep Study Focus",
    layers: { brownNoise: 55, rain: 30, nightLibrary: 40, softWind: 15 },
    timerMin: 30,
  },
  {
    id: "bedtime-drift",
    nameZh: "睡前深沉入眠",
    nameEn: "Bedtime Drift",
    layers: { brownNoise: 65, rain: 45, nightLibrary: 20, softWind: 35 },
    timerMin: 15,
  },
  {
    id: "soft-rain",
    nameZh: "轻柔林雨",
    nameEn: "Soft Rain",
    layers: { brownNoise: 20, rain: 70, nightLibrary: 15, softWind: 50 },
    timerMin: 45,
  },
];

const TIMER_OPTIONS = [15, 30, 45] as const;

interface ChannelMeta {
  key: LayerKey;
  labelZh: string;
  labelEn: string;
}

const CHANNELS: ChannelMeta[] = [
  { key: "brownNoise", labelZh: "暖棕噪音", labelEn: "Warm Brown" },
  { key: "rain", labelZh: "宿舍窗雨", labelEn: "Window Rain" },
  { key: "nightLibrary", labelZh: "夜读氛围", labelEn: "Night Hum" },
  { key: "softWind", labelZh: "微风林间", labelEn: "Soft Wind" },
];

interface AudioGraph {
  ctx: AudioContext;
  masterGain: GainNode;
  layerGains: Record<LayerKey, GainNode>;
  nodesToStop: Array<{ stop?: () => void }>;
}

function createNoiseBuffer(
  ctx: AudioContext,
  kind: "white" | "pink" | "brown",
  seconds = 3,
): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const out = buffer.getChannelData(0);

  if (kind === "brown") {
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.025 * white) / 1.025;
      out[i] = lastOut * 2.4;
    }
    return buffer;
  }

  if (kind === "pink") {
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      out[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16;
      b3 = out[i];
    }
    void b3;
    return buffer;
  }

  for (let i = 0; i < length; i++) {
    out[i] = (Math.random() * 2 - 1) * 0.35;
  }
  return buffer;
}

function buildAudioGraph(layers: SoundMixPreset["layers"]): AudioGraph {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  const ctx = new AudioCtx();
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.01, ctx.currentTime);
  masterGain.gain.linearRampToValueAtTime(0.85, ctx.currentTime + 0.6);
  masterGain.connect(ctx.destination);

  const nodesToStop: Array<{ stop?: () => void }> = [];

  const attachChannel = (
    noiseKind: "white" | "pink" | "brown",
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    initialPct: number,
    baseScale: number,
    lfo?: { hz: number; depth: number },
  ): GainNode => {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, noiseKind, 3);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = q;

    const chGain = ctx.createGain();
    chGain.gain.value = (initialPct / 100) * baseScale;

    src.connect(filter);
    filter.connect(chGain);
    chGain.connect(masterGain);

    if (lfo) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = lfo.hz;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = lfo.depth;
      osc.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      osc.start();
      nodesToStop.push(osc);
    }

    src.start();
    nodesToStop.push(src);
    return chGain;
  };

  const layerGains: Record<LayerKey, GainNode> = {
    brownNoise: attachChannel("brown", "lowpass", 280, 0.7, layers.brownNoise, 0.38),
    rain: attachChannel("pink", "bandpass", 1350, 0.65, layers.rain, 0.24, {
      hz: 0.16,
      depth: 220,
    }),
    nightLibrary: attachChannel("brown", "lowpass", 170, 1.1, layers.nightLibrary, 0.32),
    softWind: attachChannel("pink", "bandpass", 440, 1.4, layers.softWind, 0.26, {
      hz: 0.08,
      depth: 160,
    }),
  };

  return { ctx, masterGain, layerGains, nodesToStop };
}

export function SoundMixer({
  locale,
  defaultPresetId = "bedtime-drift",
  compact = false,
  dormQuietMode = false,
  onPlayingChange,
}: SoundMixerProps) {
  const initialPreset =
    SOUND_PRESETS.find((p) => p.id === defaultPresetId) ?? SOUND_PRESETS[1];

  const [activePresetId, setActivePresetId] = useState<string | null>(initialPreset.id);
  const [layers, setLayers] = useState<SoundMixPreset["layers"]>(initialPreset.layers);
  const [timerMin, setTimerMin] = useState<number>(initialPreset.timerMin);
  const [secondsLeft, setSecondsLeft] = useState<number>(initialPreset.timerMin * 60);
  const [playing, setPlaying] = useState(false);
  const [unsupportedMsg, setUnsupportedMsg] = useState<string | null>(null);

  const graphRef = useRef<AudioGraph | null>(null);
  const onPlayingChangeRef = useRef(onPlayingChange);
  useEffect(() => {
    onPlayingChangeRef.current = onPlayingChange;
  }, [onPlayingChange]);

  const teardownGraph = useCallback(() => {
    const graph = graphRef.current;
    if (!graph) return;
    graphRef.current = null;
    for (const n of graph.nodesToStop) {
      try {
        n.stop?.();
      } catch {
        // already stopped
      }
    }
    graph.ctx.close().catch(() => undefined);
  }, []);

  // Cleanly stop WebAudio if component unmounts
  useEffect(() => {
    return () => {
      teardownGraph();
      onPlayingChangeRef.current?.(false);
    };
  }, [teardownGraph]);

  // Countdown + gentle 10s linear fade-out before stopping
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          teardownGraph();
          setPlaying(false);
          onPlayingChangeRef.current?.(false);
          return timerMin * 60;
        }
        const next = prev - 1;
        const graph = graphRef.current;
        if (graph && next <= 10) {
          const fade = Math.max(0.001, (next / 10) * 0.85);
          graph.masterGain.gain.setTargetAtTime(fade, graph.ctx.currentTime, 0.2);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [playing, teardownGraph, timerMin]);

  const syncLayerGain = (key: LayerKey, pct: number) => {
    const graph = graphRef.current;
    if (!graph) return;
    const scaleMap: Record<LayerKey, number> = {
      brownNoise: 0.38,
      rain: 0.24,
      nightLibrary: 0.32,
      softWind: 0.26,
    };
    graph.layerGains[key].gain.setTargetAtTime(
      (pct / 100) * scaleMap[key],
      graph.ctx.currentTime,
      0.06,
    );
  };

  const handleSliderChange = (key: LayerKey, val: number) => {
    setActivePresetId(null);
    setLayers((prev) => ({ ...prev, [key]: val }));
    syncLayerGain(key, val);
  };

  const handleSelectPreset = (preset: SoundMixPreset) => {
    setActivePresetId(preset.id);
    setLayers(preset.layers);
    setTimerMin(preset.timerMin);
    setSecondsLeft(preset.timerMin * 60);
    if (graphRef.current) {
      (Object.keys(preset.layers) as LayerKey[]).forEach((k) => {
        syncLayerGain(k, preset.layers[k]);
      });
      graphRef.current.masterGain.gain.setTargetAtTime(
        0.85,
        graphRef.current.ctx.currentTime,
        0.15,
      );
    }
  };

  const handleSelectTimer = (minutes: number) => {
    setTimerMin(minutes);
    setSecondsLeft(minutes * 60);
    if (graphRef.current) {
      graphRef.current.masterGain.gain.setTargetAtTime(
        0.85,
        graphRef.current.ctx.currentTime,
        0.15,
      );
    }
  };

  const handleTogglePlay = () => {
    if (playing) {
      teardownGraph();
      setPlaying(false);
      onPlayingChange?.(false);
      return;
    }
    try {
      setUnsupportedMsg(null);
      const graph = buildAudioGraph(layers);
      graphRef.current = graph;
      if (secondsLeft <= 0) {
        setSecondsLeft(timerMin * 60);
      }
      setPlaying(true);
      onPlayingChange?.(true);
    } catch {
      setUnsupportedMsg(
        t(
          locale,
          "当前浏览器暂不支持本地声景合成",
          "Browser audio synthesis is unavailable here",
        ),
      );
    }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div
      className={`rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] ${
        compact ? "p-3" : "p-3.5"
      } space-y-3`}
    >
      {/* Header + Play/Fade Timer Controls */}
      {dormQuietMode && (
        <div className="flex items-center gap-1.5 rounded-xl bg-[var(--accent-lavender-soft)] px-2.5 py-1.5 text-[11px] text-[var(--accent-lavender)]">
          <Headphones className="h-3.5 w-3.5 shrink-0" />
          <span>
            {t(
              locale,
              "寝室静音护眠已开启 · 建议佩戴耳机或调低外放音量",
              "Dorm Quiet Mode active · Headphones or low volume suggested",
            )}
          </span>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
          <Volume2 className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
          <span>{t(locale, "四轨白噪音混音", "4-Channel Soundscape")}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 rounded-full bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
            <Timer className="h-3 w-3 text-[var(--accent-amber)]" />
            {TIMER_OPTIONS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleSelectTimer(m)}
                className={`rounded-full px-1.5 py-0.5 tabular-nums transition-colors ${
                  timerMin === m
                    ? "bg-[var(--accent-amber-soft)] font-medium text-[var(--accent-amber)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {m}m
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleTogglePlay}
            className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3 text-[11px] font-medium transition-colors ${
              playing
                ? "bg-[var(--accent-sage)] text-[var(--accent-amber-ink)]"
                : "bg-[var(--bg-surface)] text-[var(--text-primary)] ring-1 ring-[var(--border-hairline)]"
            }`}
          >
            {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            <span className="tabular-nums">
              {playing
                ? `${mm}:${ss}`
                : t(locale, "播放混音", "Play mix")}
            </span>
          </button>
        </div>
      </div>

      {/* 3 Quick Presets */}
      <div className="flex flex-wrap gap-1.5">
        {SOUND_PRESETS.map((preset) => {
          const active = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset)}
              className={`min-h-[30px] rounded-full px-2.5 text-[11px] transition-colors ${
                active
                  ? "bg-[var(--accent-sage-soft)] font-medium text-[var(--accent-sage)] ring-1 ring-[var(--accent-sage)]/30"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {locale === "en" ? preset.nameEn : preset.nameZh}
            </button>
          );
        })}
      </div>

      {/* 4 Tactile Gain Sliders */}
      <div className="grid grid-cols-2 gap-2.5">
        {CHANNELS.map((ch) => {
          const val = layers[ch.key];
          return (
            <label
              key={ch.key}
              className="block rounded-xl bg-[var(--bg-surface)] px-2.5 py-2"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[var(--text-secondary)]">
                  {locale === "en" ? ch.labelEn : ch.labelZh}
                </span>
                <span className="tabular-nums text-[var(--text-muted)]">
                  {val}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={val}
                aria-label={locale === "en" ? ch.labelEn : ch.labelZh}
                onChange={(e) => handleSliderChange(ch.key, Number(e.target.value))}
                className="mt-1.5 h-1.5 w-full cursor-pointer accent-[var(--accent-sage)]"
              />
            </label>
          );
        })}
      </div>

      <p className="text-[10px] leading-relaxed text-[var(--text-muted)]">
        {unsupportedMsg ??
          t(
            locale,
            "浏览器本地实时合成 · 倒计时结束前 10 秒自动轻柔淡出",
            "Synthesized locally in your browser · Gently fades out over the final 10s",
          )}
      </p>
    </div>
  );
}

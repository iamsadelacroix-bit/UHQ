"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface SpeechResults { length: number; [index: number]: { 0: { transcript: string } } }
interface Recognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: SpeechResults }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognizerClass = new () => Recognizer;

const KEYBOARD = "Tap the box below, then the microphone on your keyboard, and talk.";
const PROBLEMS: Record<string, string> = {
  "not-allowed": `The microphone is blocked for Life HQ. Allow it in your phone’s settings, or: ${KEYBOARD.toLowerCase()}`,
  "no-speech": "I didn’t hear anything. Tap the microphone and try again.",
  network: `Voice needs a connection here. ${KEYBOARD}`,
};

function recognizerClass(): RecognizerClass | undefined {
  const host = window as unknown as { SpeechRecognition?: RecognizerClass; webkitSpeechRecognition?: RecognizerClass };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition;
}

/** Turns talking into text with the phone's own speech recognition. No audio passes through Life HQ. */
export function useSpeech(onText: (text: string) => void, onDone: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState("");
  const current = useRef<Recognizer | null>(null);
  const handlers = useRef({ onText, onDone });
  useEffect(() => { handlers.current = { onText, onDone }; });

  const start = useCallback(() => {
    const Speech = recognizerClass();
    if (!Speech) return setProblem(KEYBOARD);
    current.current?.abort();
    const mic = new Speech();
    let heard = "";
    let failed = false;
    mic.lang = navigator.language || "en-US";
    // Android repeats words when asked to keep listening through pauses.
    mic.continuous = !/Android/i.test(navigator.userAgent);
    mic.interimResults = true;
    mic.onresult = (event) => {
      heard = Array.from({ length: event.results.length }, (_, at) => event.results[at][0].transcript.trim()).join(" ").trim();
      handlers.current.onText(heard);
    };
    mic.onerror = (event) => {
      if (current.current !== mic || event.error === "aborted") return;
      failed = true;
      setProblem(PROBLEMS[event.error] ?? KEYBOARD);
    };
    mic.onend = () => {
      if (current.current !== mic) return;
      current.current = null;
      setListening(false);
      if (heard) handlers.current.onDone(heard);
      else if (!failed) setProblem(PROBLEMS["no-speech"]);
    };
    current.current = mic;
    setProblem("");
    try {
      mic.start();
      setListening(true);
    } catch {
      current.current = null;
      setProblem(KEYBOARD);
    }
  }, []);

  const stop = useCallback(() => current.current?.stop(), []);
  useEffect(() => () => {
    const mic = current.current;
    current.current = null;
    mic?.abort();
  }, []);
  return { listening, problem, start, stop };
}

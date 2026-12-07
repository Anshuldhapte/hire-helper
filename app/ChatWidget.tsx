"use client";
// The help chat: a round button in the corner that opens a small chat panel. It only sends
// the last few messages to /api/chat, so each answer stays quick and cheap.
import { useEffect, useRef, useState } from "react";
import { MAX_CHAT_CHARS, MAX_CHAT_MESSAGES, type ChatMessage, type ChatResponse } from "@/lib/schemas";
import { primaryButton } from "./ui";

const WELCOME: ChatMessage = {
  role: "assistant",
  text: "Namaste! 🙏 Ask me anything about Kaam Pakka: hiring, finding work or how the app works. You can write in English, Hindi or Marathi.",
};
const SUGGESTIONS = ["How do I hire a worker?", "मला काम कसे मिळेल?", "Is there any fee?"];
const NETWORK_ERROR = "Couldn't reach the server. Check your internet and try again.";

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  async function send(raw: string) {
    const text = raw.trim().slice(0, MAX_CHAT_CHARS);
    if (!text || sending) return;
    const next = [...messages, { role: "user" as const, text }];
    setMessages(next);
    setInput("");
    setError(null);
    setSending(true);
    // The welcome line isn't needed by the AI; send only the latest few messages.
    const history = next.filter((m) => m !== WELCOME).slice(-MAX_CHAT_MESSAGES);
    let data: ChatResponse;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
        signal: AbortSignal.timeout(14_000),
      });
      data = (await res.json()) as ChatResponse;
    } catch {
      data = { status: "error", message: NETWORK_ERROR };
    }
    setSending(false);
    if (data.status === "ok") setMessages((m) => [...m, { role: "assistant", text: data.reply }]);
    else setError(data.message);
  }

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label="Kaam Pakka help chat"
          className="fixed bottom-24 right-4 z-50 flex h-[min(520px,calc(100dvh-8rem))] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl bg-white shadow-[0_12px_40px_rgba(20,43,110,0.25)] ring-1 ring-brand-100"
        >
          <div className="flex items-center justify-between bg-brand-600 px-4 py-3 text-white">
            <p className="font-bold">Kaam Pakka help</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="rounded-lg px-2 text-xl leading-none hover:bg-brand-700">
              ×
            </button>
          </div>

          <div ref={listRef} className="flex-1 space-y-2 overflow-y-auto px-3 py-3" aria-live="polite">
            {messages.map((m, i) => (
              <p
                key={i}
                className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3 py-2 text-base ${
                  m.role === "user" ? "ml-auto bg-brand-600 text-white" : "bg-brand-50 text-ink"
                }`}
              >
                {m.text}
              </p>
            ))}
            {messages.length === 1 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-brand-200 px-3 py-1 text-sm text-brand-700 hover:bg-brand-50">
                    {s}
                  </button>
                ))}
              </div>
            )}
            {sending && <p className="w-fit rounded-2xl bg-brand-50 px-3 py-2 text-muted">Typing…</p>}
            {error && (
              <p className="rounded-2xl bg-yellow-50 px-3 py-2 text-sm text-ink ring-1 ring-yellow-200">{error}</p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex gap-2 border-t border-brand-100 p-3"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={MAX_CHAT_CHARS}
              placeholder="Type your question…"
              aria-label="Your question"
              className="min-w-0 flex-1 rounded-xl border border-brand-200 px-3 text-base focus:outline-none focus:ring-4 focus:ring-brand-100"
            />
            <button type="submit" disabled={sending || !input.trim()} className={`${primaryButton} min-h-11 px-4 py-2`}>
              Send
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close help chat" : "Open help chat"}
        aria-expanded={open}
        className="fixed bottom-5 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-2xl text-white shadow-lg transition hover:bg-brand-700 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200"
      >
        {open ? "×" : "💬"}
      </button>
    </>
  );
}

"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  X,
  Send,
  Utensils,
  MapPin,
  Truck,
  Sparkles,
  ArrowRight,
} from "lucide-react";

interface ChatAction {
  label: string;
  href: string;
}

interface ChatMessage {
  id: string;
  sender: "bot" | "user";
  text: string;
  actions?: ChatAction[];
}

const QUICK_PROMPTS = [
  { label: "Show me the menu", icon: Utensils },
  { label: "Find the nearest location", icon: MapPin },
  { label: "Help me place an order", icon: Truck },
  { label: "I need catering for an event", icon: Sparkles },
];

export function KwalityChatbot() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "bot",
      text: "Hi! I'm Kwality's automated assistant. How can I help with our menu, locations, or catering?",
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  // Never cover checkout form controls, payment buttons, or tracking fields
  if (pathname?.startsWith("/order") || hidden) {
    return null;
  }

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          sender: "bot",
          text:
            data.reply ||
            "I'm here to help with our menu, Bakersfield locations, orders, or catering!",
          actions: Array.isArray(data.actions) ? data.actions : undefined,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: "bot",
          text: "I had trouble connecting right now—you can explore our menu or locations directly below.",
          actions: [{ label: "Browse Menu", href: "/menu" }],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-[max(0.875rem,env(safe-area-inset-bottom))] right-[max(0.875rem,env(safe-area-inset-right))] sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-2.5">
      {/* Chat Panel */}
      {open && (
        <div
          role="dialog"
          aria-label="Kwality automated assistant"
          className="w-[calc(100vw-1.75rem)] sm:w-[370px] rounded-3xl bg-[#FAF6F0] border border-[#E7DAC8] shadow-2xl overflow-hidden flex flex-col max-h-[min(540px,78vh)]"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-[#5E0D16] to-[#A81820] text-white px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative w-11 h-11 rounded-full overflow-hidden border-2 border-[#EAD196] bg-white shrink-0 shadow-sm">
                <img
                  src="/images/kwality-assistant.jpg"
                  alt="Kwality AI Assistant"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div>
                <h3 className="font-bold text-sm leading-tight">
                  Kwality AI Assistant
                </h3>
                <div className="flex items-center gap-1.5 text-[11px] text-[#F5EDE2]/90 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                  <span>Online • Ready to help</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Kwality Assistant"
              className="p-1.5 rounded-full hover:bg-white/15 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[260px]"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line shadow-xs ${
                    msg.sender === "user"
                      ? "bg-[#A81820] text-white rounded-br-sm"
                      : "bg-white border border-[#E7DAC8] text-[#241918] rounded-bl-sm"
                  }`}
                >
                  {msg.text}
                </div>

                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.actions.map((act) => (
                      <Link
                        key={act.href + act.label}
                        href={act.href}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#F5EDE2] hover:bg-[#A81820] text-[#5E0D16] hover:text-white border border-[#E7DAC8] px-3 py-1 text-[11px] font-semibold transition"
                      >
                        <span>{act.label}</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {/* Quick Prompt Options on Start */}
            {messages.length === 1 && (
              <div className="pt-1 space-y-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => sendMessage(q.label)}
                    className="w-full flex items-center gap-2.5 rounded-xl bg-white hover:bg-[#F5EDE2] border border-[#E7DAC8] px-3.5 py-2.5 text-left text-xs font-medium text-[#241918] transition shadow-2xs cursor-pointer"
                  >
                    <q.icon className="w-3.5 h-3.5 text-[#A81820] shrink-0" />
                    <span>{q.label}</span>
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="inline-flex items-center gap-1 rounded-2xl bg-white border border-[#E7DAC8] px-3.5 py-2 text-xs text-[#6C5B57]">
                <span className="animate-pulse">Typing...</span>
              </div>
            )}
          </div>

          {/* Automated Disclosure & Input Form */}
          <div className="bg-white border-t border-[#E7DAC8]">
            <p className="px-3 pt-2 text-[10px] text-[#6C5B57] text-center">
              Automated assistant — confirm allergies, prices &amp; active orders with staff.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="p-3 pt-1.5 flex items-center gap-2"
            >
              <label htmlFor="kwality-chat-input" className="sr-only">
                Ask Kwality automated assistant
              </label>
              <input
                id="kwality-chat-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about menu, hours, or catering..."
                className="flex-1 rounded-full bg-[#FAF6F0] border border-[#E7DAC8] px-3.5 py-2 text-xs text-[#241918] focus:outline-none focus:border-[#A81820]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="w-8 h-8 rounded-full bg-[#A81820] hover:bg-[#881219] text-white flex items-center justify-center shrink-0 transition cursor-pointer disabled:opacity-45"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Floating Assistant Avatar Button with Hide Option on Small Screens */}
      <div className="flex items-center gap-1.5">
        {!open && (
          <button
            type="button"
            onClick={() => setHidden(true)}
            aria-label="Hide Kwality assistant button"
            className="sm:hidden w-6 h-6 rounded-full bg-[#241918]/80 text-white flex items-center justify-center text-[10px] shadow-md cursor-pointer"
          >
            <X className="w-3 h-3" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label={open ? "Close Kwality AI Assistant" : "Open Kwality AI Assistant"}
          className="group relative flex items-center gap-2.5 rounded-full bg-[#A81820] hover:bg-[#881219] p-0.5 sm:p-1 sm:pr-4.5 text-white shadow-xl border-2 border-[#EAD196]/80 transition-all hover:scale-105 active:scale-95 cursor-pointer"
        >
          <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden bg-white border-2 border-white shrink-0">
            <img
              src="/images/kwality-assistant.jpg"
              alt="Kwality Assistant"
              className="w-full h-full object-cover object-top"
            />
            <span className="sm:hidden absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-white" />
          </div>
          <div className="text-left hidden sm:block">
            <div className="text-xs font-bold leading-tight">Ask Kwality</div>
            <div className="text-[10px] text-[#FAF6F0]/85 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
              <span>Assistant</span>
            </div>
          </div>
        </button>
      </div>
    </div>
  );
}

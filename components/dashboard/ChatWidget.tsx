"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { generateResponse, resetConversation } from "@/lib/aiAssistant";
import { sendMessage, isAIAvailable, resetChat } from "@/lib/aiService";
import { getAllTasks, getCoaches } from "@/lib/db";
import type { Task, User } from "@/lib/db";
import { useAuth } from "@/lib/AuthContext";

interface ChatMessage {
  id: number;
  type: "bot" | "user";
  text: string;
  suggestions?: string[];
  timestamp: Date;
}

export default function ChatWidget() {
  const { user, role, userName } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [coaches, setCoaches] = useState<User[]>([]);
  const [hasUnread, setHasUnread] = useState(false);
  const [pulseAnimation, setPulseAnimation] = useState(true);
  const [usingGemini, setUsingGemini] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const chatRef = useRef<HTMLDivElement>(null);

  // Tutorial steps content
  const tutorialSteps = [
    {
      icon: "✨",
      title: `Hey ${userName || "there"}! I'm Nex`,
      subtitle: "Your AI-powered assistant",
      description: "I'm here to help you manage tasks, track deadlines, and keep everything running smoothly. Let me show you what I can do!",
    },
    {
      icon: "📋",
      title: "Task Management",
      subtitle: "Create, update & track tasks",
      description:
        role === "admin"
          ? "Ask me to create tasks, assign them to coaches, update statuses, or get a quick summary of everything happening."
          : "Ask me about your tasks, deadlines, what's due next, or update your task statuses — all through chat.",
      examples:
        role === "admin"
          ? ['"Create a PowerPoint task for Ahmed"', '"What\'s overdue?"']
          : ['"What are my tasks?"', '"Mark Sheet 3 as submitted"'],
    },
    {
      icon: "📊",
      title: "Smart Insights",
      subtitle: "Analytics at your fingertips",
      description: "I know your team's data in real-time. Ask me about performance, who's behind, upcoming deadlines, or get a full breakdown.",
      examples: ['"Team performance summary"', '"Who has the most tasks?"'],
    },
    {
      icon: "🚀",
      title: "You're all set!",
      subtitle: "Just type naturally",
      description: "Talk to me like you'd talk to a teammate. I understand casual language, slang, and even typos. No special commands needed!",
    },
  ];

  // Check if tutorial was already seen
  useEffect(() => {
    if (!user) return;
    const tutorialSeen = localStorage.getItem(`nex_tutorial_seen_${user.id}`);
    if (!tutorialSeen && isOpen && messages.length === 0) {
      setShowTutorial(true);
      setTutorialStep(0);
    }
  }, [isOpen, user, messages.length]);

  const dismissTutorial = () => {
    setShowTutorial(false);
    setTutorialStep(0);
    if (user?.id) {
      localStorage.setItem(`nex_tutorial_seen_${user.id}`, "true");
    }
  };

  const nextTutorialStep = () => {
    if (tutorialStep < tutorialSteps.length - 1) {
      setTutorialStep((prev) => prev + 1);
    } else {
      dismissTutorial();
    }
  };

  const prevTutorialStep = () => {
    if (tutorialStep > 0) {
      setTutorialStep((prev) => prev - 1);
    }
  };

  // Check AI availability on mount
  useEffect(() => {
    const available = isAIAvailable();
    setUsingGemini(available);
    console.log(`🤖 Nex AI mode: ${available ? "GitHub Models API" : "Local AI fallback"}`);
  }, []);

  // Load tasks and coaches data
  const loadData = useCallback(async () => {
    try {
      const [tasksData, coachesData] = await Promise.all([getAllTasks(), getCoaches()]);
      setTasks(tasksData || []);
      setCoaches(coachesData || []);
    } catch (err) {
      console.error("ChatWidget: Error loading data", err);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadData();
      const interval = setInterval(loadData, 60000);
      return () => clearInterval(interval);
    }
  }, [user, loadData]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  // Focus input when chat opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [isOpen]);

  // Stop pulse after first open
  useEffect(() => {
    if (isOpen) {
      setPulseAnimation(false);
      setHasUnread(false);
    }
  }, [isOpen]);

  // Send initial greeting when chat first opens
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      const context = {
        tasks,
        coaches,
        role: role || "coach",
        userName: userName || "there",
      };

      if (usingGemini) {
        setIsTyping(true);
        sendMessage(
          `Say a short friendly greeting to ${userName || "the user"} who just opened the chat. Mention how many tasks exist and if anything is overdue. Keep it to 2-3 sentences.`,
          context
        )
          .then((response) => {
            setIsTyping(false);
            setMessages([
              {
                id: Date.now(),
                type: "bot",
                text: response.text,
                suggestions: response.suggestions,
                timestamp: new Date(),
              },
            ]);
          })
          .catch(() => {
            setIsTyping(false);
            generateResponse("hello", context).then((greeting) => {
              setMessages([
                {
                  id: Date.now(),
                  type: "bot",
                  text: greeting.text,
                  suggestions: greeting.suggestions,
                  timestamp: new Date(),
                },
              ]);
            });
          });
      } else {
        setIsTyping(true);
        generateResponse("hello", context).then((greeting) => {
          setIsTyping(false);
          setMessages([
            {
              id: Date.now(),
              type: "bot",
              text: greeting.text,
              suggestions: greeting.suggestions,
              timestamp: new Date(),
            },
          ]);
        });
      }
    }
  }, [isOpen, messages.length, tasks, coaches, role, userName, usingGemini]);

  const navigateTo = (page: string) => {
    window.dispatchEvent(new CustomEvent("ai-navigate", { detail: { page } }));
  };

  const handleSend = async (text: string | null = null) => {
    const messageText = (text || input).trim();
    if (!messageText || isTyping) return;

    if (messageText.toLowerCase() === "reset chat") {
      setInput("");
      handleResetChat();
      return;
    }

    const userMsg: ChatMessage = {
      id: Date.now(),
      type: "user",
      text: messageText,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);

    await loadData();

    const context = {
      tasks,
      coaches,
      role: role || "coach",
      userName: userName || "friend",
    };

    try {
      let response;

      if (usingGemini) {
        response = await sendMessage(messageText, context);
      } else {
        response = await generateResponse(messageText, context);
        const delay = Math.min(400 + (response.text?.length || 0) * 1.5 + Math.random() * 500, 2000);
        await new Promise((r) => setTimeout(r, delay));
      }

      const botMsg: ChatMessage = {
        id: Date.now() + 1,
        type: "bot",
        text: response.text,
        suggestions: response.suggestions,
        timestamp: new Date(),
      };

      setIsTyping(false);
      setMessages((prev) => [...prev, botMsg]);

      if (response.action?.target) {
        navigateTo(response.action.target);
      }

      if (
        /created|deleted|updated|assigned|removed|changed.*status|reassigned|status changed|has been|task.*created|task.*deleted/i.test(
          response.text
        )
      ) {
        setTimeout(() => loadData(), 500);
        window.dispatchEvent(new CustomEvent("tasks-updated"));
      }
    } catch (error: any) {
      console.error("AI response error:", error);

      if (usingGemini) {
        console.log("🔄 API failed, falling back to local AI for this message...");
        setUsingGemini(false);
        try {
          const localResponse = await generateResponse(messageText, context);
          const delay = Math.min(300 + (localResponse.text?.length || 0) * 1.5, 1500);
          await new Promise((r) => setTimeout(r, delay));

          setIsTyping(false);
          setMessages((prev) => [
            ...prev,
            {
              id: Date.now() + 1,
              type: "bot",
              text: localResponse.text,
              suggestions: localResponse.suggestions,
              timestamp: new Date(),
            },
          ]);

          if (localResponse.action?.target) navigateTo(localResponse.action.target);
          if (
            /created|deleted|updated|assigned|removed|changed.*status|reassigned|status changed|has been/i.test(
              localResponse.text
            )
          ) {
            setTimeout(() => loadData(), 500);
            window.dispatchEvent(new CustomEvent("tasks-updated"));
          }
          return;
        } catch (localError) {
          console.error("Local AI also failed:", localError);
        }
      }

      const errorMsg = error?.message || String(error);
      setIsTyping(false);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          type: "bot",
          text: `⚠️ Oops, something went wrong: ${errorMsg}\n\nI've switched to local mode. You can reset the chat to try the API again.`,
          suggestions: ["Reset chat", "Quick summary"],
          timestamp: new Date(),
        },
      ]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatText = (text: string) => {
    // First escape HTML to prevent XSS from AI output
    const escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
    // Then apply safe formatting (bold, line breaks)
    return escaped.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br/>");
  };

  const handleResetChat = () => {
    resetChat();
    resetConversation();
    setMessages([]);
    const apiAvailable = isAIAvailable();
    setUsingGemini(apiAvailable);
    console.log(`🔄 Chat reset. AI mode: ${apiAvailable ? "GitHub Models API" : "Local AI fallback"}`);
  };

  if (!user) return null;

  return (
    <div ref={chatRef} className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {/* Chat Window */}
      {isOpen && (
        <div
          className="mb-3 animate-fade-in origin-bottom-right"
          style={{
            width: "min(400px, calc(100vw - 48px))",
            height: "min(560px, calc(100vh - 140px))",
          }}
        >
          <div
            className="bg-dark-card border border-dark-border rounded-2xl shadow-2xl flex flex-col h-full overflow-hidden"
            style={{ boxShadow: "0 25px 60px rgba(0, 0, 0, 0.5), 0 0 40px rgba(0, 113, 188, 0.15)" }}
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-primary to-primary-dark px-5 py-4 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
                  <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                    <path
                      fillRule="evenodd"
                      d="M9 4.5a.75.75 0 01.721.544l.813 2.846a3.75 3.75 0 002.576 2.576l2.846.813a.75.75 0 010 1.442l-2.846.813a3.75 3.75 0 00-2.576 2.576l-.813 2.846a.75.75 0 01-1.442 0l-.813-2.846a3.75 3.75 0 00-2.576-2.576l-2.846-.813a.75.75 0 010-1.442l2.846-.813A3.75 3.75 0 007.466 7.89l.813-2.846A.75.75 0 019 4.5zM18 1.5a.75.75 0 01.728.568l.258 1.036c.236.94.97 1.674 1.91 1.91l1.036.258a.75.75 0 010 1.456l-1.036.258c-.94.236-1.674.97-1.91 1.91l-.258 1.036a.75.75 0 01-1.456 0l-.258-1.036a2.625 2.625 0 00-1.91-1.91l-1.036-.258a.75.75 0 010-1.456l1.036-.258a2.625 2.625 0 001.91-1.91l.258-1.036A.75.75 0 0118 1.5zM16.5 15a.75.75 0 01.712.513l.394 1.183c.15.447.5.799.948.948l1.183.395a.75.75 0 010 1.422l-1.183.395c-.447.15-.799.5-.948.948l-.395 1.183a.75.75 0 01-1.422 0l-.395-1.183a1.5 1.5 0 00-.948-.948l-1.183-.395a.75.75 0 010-1.422l1.183-.395c.447-.15.799-.5.948-.948l.395-1.183A.75.75 0 0116.5 15z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <div>
                  <h3 className="text-white font-semibold text-sm">Nex</h3>
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${usingGemini ? "bg-green-400 animate-pulse" : "bg-amber-400 animate-pulse"}`}></span>
                    <span className="text-white/70 text-xs">{usingGemini ? "Online" : "Offline"}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={handleResetChat}
                  className="text-white/70 hover:text-white p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                  title="New conversation"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                    />
                  </svg>
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="text-white/70 hover:text-white p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Tutorial Overlay */}
            {showTutorial && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">
                  <div className="absolute inset-0 pointer-events-none">
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-primary/5 rounded-full blur-3xl animate-pulse"></div>
                  </div>

                  <div className="relative mb-5">
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 flex items-center justify-center text-4xl shadow-lg shadow-primary/10">
                      {tutorialSteps[tutorialStep].icon}
                    </div>
                    {tutorialStep === 0 && (
                      <div className="absolute -top-1 -right-1 w-5 h-5 bg-green-500 rounded-full border-2 border-dark-card flex items-center justify-center">
                        <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    )}
                  </div>

                  <h3 className="text-lg font-bold text-dark-text mb-1">{tutorialSteps[tutorialStep].title}</h3>
                  <p className="text-xs font-medium text-primary mb-3 uppercase tracking-wider">
                    {tutorialSteps[tutorialStep].subtitle}
                  </p>

                  <p className="text-sm text-dark-muted leading-relaxed max-w-[280px] mb-4">
                    {tutorialSteps[tutorialStep].description}
                  </p>

                  {tutorialSteps[tutorialStep].examples && (
                    <div className="flex flex-col gap-2 mb-2 w-full max-w-[280px]">
                      {tutorialSteps[tutorialStep].examples?.map((example, i) => (
                        <div
                          key={i}
                          className="bg-dark-elevated/80 border border-dark-border rounded-xl px-3 py-2.5 text-xs text-dark-text/80 flex items-center gap-2"
                        >
                          <span className="text-primary text-sm flex-shrink-0">💬</span>
                          <span className="italic">{example}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex-shrink-0 border-t border-dark-border p-4 bg-dark-card">
                  <div className="flex justify-center gap-1.5 mb-3">
                    {tutorialSteps.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setTutorialStep(i)}
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          i === tutorialStep ? "w-6 bg-primary" : i < tutorialStep ? "w-1.5 bg-primary/40" : "w-1.5 bg-dark-muted/30"
                        }`}
                      />
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {tutorialStep > 0 ? (
                      <button
                        onClick={prevTutorialStep}
                        className="px-4 py-2.5 text-xs font-medium text-dark-muted hover:text-dark-text rounded-xl hover:bg-dark-elevated transition-colors"
                      >
                        Back
                      </button>
                    ) : (
                      <button
                        onClick={dismissTutorial}
                        className="px-4 py-2.5 text-xs font-medium text-dark-muted hover:text-dark-text rounded-xl hover:bg-dark-elevated transition-colors"
                      >
                        Skip
                      </button>
                    )}
                    <button
                      onClick={nextTutorialStep}
                      className="flex-1 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-primary to-primary-dark rounded-xl hover:shadow-lg hover:shadow-primary/20 transition-all duration-200 active:scale-[0.98]"
                    >
                      {tutorialStep === tutorialSteps.length - 1 ? "Let's Go! 🚀" : "Next"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Messages Area */}
            {!showTutorial && (
              <>
                <div
                  className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin"
                  style={{ scrollbarWidth: "thin", scrollbarColor: "#2A2F4A transparent" }}
                >
                  {messages.map((msg) => (
                    <div key={msg.id} className={`flex ${msg.type === "user" ? "justify-end" : "justify-start"}`}>
                      <div className="max-w-[85%]">
                        {msg.type === "bot" && (
                          <div className="flex items-start gap-2">
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center flex-shrink-0 mt-1 ring-1 ring-primary/20">
                              <svg className="w-4 h-4 text-primary" viewBox="0 0 24 24" fill="currentColor">
                                <path
                                  fillRule="evenodd"
                                  d="M9 4.5a.75.75 0 01.721.544l.813 2.846a3.75 3.75 0 002.576 2.576l2.846.813a.75.75 0 010 1.442l-2.846.813a3.75 3.75 0 00-2.576 2.576l-.813 2.846a.75.75 0 01-1.442 0l-.813-2.846a3.75 3.75 0 00-2.576-2.576l-2.846-.813a.75.75 0 010-1.442l2.846-.813A3.75 3.75 0 007.466 7.89l.813-2.846A.75.75 0 019 4.5zM18 1.5a.75.75 0 01.728.568l.258 1.036c.236.94.97 1.674 1.91 1.91l1.036.258a.75.75 0 010 1.456l-1.036.258c-.94.236-1.674.97-1.91 1.91l-.258 1.036a.75.75 0 01-1.456 0l-.258-1.036a2.625 2.625 0 00-1.91-1.91l-1.036-.258a.75.75 0 010-1.456l1.036-.258a2.625 2.625 0 001.91-1.91l.258-1.036A.75.75 0 0118 1.5zM16.5 15a.75.75 0 01.712.513l.394 1.183c.15.447.5.799.948.948l1.183.395a.75.75 0 010 1.422l-1.183.395c-.447.15-.799.5-.948.948l-.395 1.183a.75.75 0 01-1.422 0l-.395-1.183a1.5 1.5 0 00-.948-.948l-1.183-.395a.75.75 0 010-1.422l1.183-.395c.447-.15.799-.5.948-.948l.395-1.183A.75.75 0 0116.5 15z"
                                  clipRule="evenodd"
                                />
                              </svg>
                            </div>
                            <div>
                              <div
                                className="bg-dark-elevated text-dark-text rounded-2xl rounded-tl-md px-4 py-3 text-sm leading-relaxed"
                                dangerouslySetInnerHTML={{ __html: formatText(msg.text) }}
                              />
                              {msg.suggestions && msg.suggestions.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 mt-2 ml-1">
                                  {msg.suggestions.map((suggestion, i) => (
                                    <button
                                      key={i}
                                      onClick={() => handleSend(suggestion)}
                                      className="text-xs px-3 py-1.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20 hover:border-primary/40 transition-all duration-200 whitespace-nowrap"
                                    >
                                      {suggestion}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                        {msg.type === "user" && (
                          <div
                            className="bg-primary text-white rounded-2xl rounded-tr-md px-4 py-3 text-sm leading-relaxed"
                            dangerouslySetInnerHTML={{ __html: formatText(msg.text) }}
                          />
                        )}
                      </div>
                    </div>
                  ))}

                  {/* Typing Indicator */}
                  {isTyping && (
                    <div className="flex justify-start">
                      <div className="flex items-start gap-2">
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center flex-shrink-0 mt-1 ring-1 ring-primary/20">
                          <svg className="w-4 h-4 text-primary" viewBox="0 0 24 24" fill="currentColor">
                            <path
                              fillRule="evenodd"
                              d="M9 4.5a.75.75 0 01.721.544l.813 2.846a3.75 3.75 0 002.576 2.576l2.846.813a.75.75 0 010 1.442l-2.846.813a3.75 3.75 0 00-2.576 2.576l-.813 2.846a.75.75 0 01-1.442 0l-.813-2.846a3.75 3.75 0 00-2.576-2.576l-2.846-.813a.75.75 0 010-1.442l2.846-.813A3.75 3.75 0 007.466 7.89l.813-2.846A.75.75 0 019 4.5zM18 1.5a.75.75 0 01.728.568l.258 1.036c.236.94.97 1.674 1.91 1.91l1.036.258a.75.75 0 010 1.456l-1.036.258c-.94.236-1.674.97-1.91 1.91l-.258 1.036a.75.75 0 01-1.456 0l-.258-1.036a2.625 2.625 0 00-1.91-1.91l-1.036-.258a.75.75 0 010-1.456l1.036-.258a2.625 2.625 0 001.91-1.91l.258-1.036A.75.75 0 0118 1.5zM16.5 15a.75.75 0 01.712.513l.394 1.183c.15.447.5.799.948.948l1.183.395a.75.75 0 010 1.422l-1.183.395c-.447.15-.799.5-.948.948l-.395 1.183a.75.75 0 01-1.422 0l-.395-1.183a1.5 1.5 0 00-.948-.948l-1.183-.395a.75.75 0 010-1.422l1.183-.395c.447-.15.799-.5.948-.948l.395-1.183A.75.75 0 0116.5 15z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </div>
                        <div className="bg-dark-elevated rounded-2xl rounded-tl-md px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <div className="w-2 h-2 bg-dark-muted rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></div>
                            <div className="w-2 h-2 bg-dark-muted rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></div>
                            <div className="w-2 h-2 bg-dark-muted rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className="flex-shrink-0 border-t border-dark-border p-3 bg-dark-card">
                  <div className="flex items-end gap-2">
                    <div className="flex-1 relative">
                      <textarea
                        ref={inputRef}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Ask about tasks, deadlines, coaches..."
                        rows={1}
                        className="w-full bg-dark-elevated text-dark-text text-sm rounded-xl px-4 py-3 pr-3 resize-none border border-dark-border focus:border-primary focus:ring-1 focus:ring-primary/30 outline-none placeholder-dark-muted transition-colors overflow-hidden"
                        style={{ maxHeight: "100px", minHeight: "44px" }}
                        onInput={(e) => {
                          const target = e.target as HTMLTextAreaElement;
                          target.style.height = "auto";
                          target.style.height = Math.min(target.scrollHeight, 100) + "px";
                        }}
                      />
                    </div>
                    <button
                      onClick={() => handleSend()}
                      disabled={!input.trim() || isTyping}
                      className={`p-3 rounded-xl transition-all duration-200 flex-shrink-0 ${
                        input.trim() && !isTyping
                          ? "bg-primary text-white hover:bg-primary-dark shadow-lg shadow-primary/30"
                          : "bg-dark-elevated text-dark-muted cursor-not-allowed"
                      }`}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                      </svg>
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${usingGemini ? "bg-green-500/60" : "bg-amber-500/60"}`}></span>
                    <span className="text-[10px] text-dark-muted/50">{usingGemini ? "Online" : "Offline"}</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Floating Action Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`group w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 ${
          isOpen
            ? "bg-dark-elevated border border-dark-border hover:bg-dark-card"
            : "bg-gradient-to-r from-primary to-primary-dark hover:shadow-xl hover:shadow-primary/30 hover:scale-105"
        } ${pulseAnimation ? "animate-bounce-gentle" : ""}`}
        style={!isOpen ? { boxShadow: "0 8px 30px rgba(0, 113, 188, 0.4)" } : {}}
        title="Nex · CPClub AI"
      >
        {isOpen ? (
          <svg className="w-6 h-6 text-dark-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <>
            <svg className="w-7 h-7 text-white drop-shadow-sm" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2C6.477 2 2 5.813 2 10.5c0 2.584 1.368 4.897 3.5 6.434V22l4.34-2.477c.7.16 1.42.247 2.16.247 5.523 0 10-3.813 10-8.5S17.523 2 12 2z"
                fill="currentColor"
              />
              <path d="M11.25 6.5l.75 2.25L14.25 9.5l-2.25.75-.75 2.25-.75-2.25L8.25 9.5l2.25-.75.75-2.25z" fill="rgba(255,255,255,0.9)" />
              <path d="M16 6l.4 1.2 1.2.4-1.2.4-.4 1.2-.4-1.2L14.4 7.6l1.2-.4L16 6z" fill="rgba(255,255,255,0.65)" />
            </svg>
            {hasUnread && <span className="absolute top-0 right-0 w-3 h-3 bg-error rounded-full border-2 border-dark-bg"></span>}
          </>
        )}
      </button>

      {/* Tooltip for first-time users */}
      {!isOpen && pulseAnimation && (
        <div className="absolute bottom-20 right-0 bg-dark-elevated border border-dark-border rounded-lg px-3 py-2 shadow-xl pointer-events-none animate-fade-in">
          <span className="text-xs text-dark-text whitespace-nowrap">💬 Need help? Ask me anything!</span>
          <div className="absolute -bottom-1.5 right-6 w-3 h-3 bg-dark-elevated border-r border-b border-dark-border transform rotate-45"></div>
        </div>
      )}
    </div>
  );
}

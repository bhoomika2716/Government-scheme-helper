import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Send,
  Mic,
  MicOff,
  Bot,
  User,
  Download,
  Trash2,
  Sparkles,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { ChatMessage } from "@/types";
import { cn } from "@/lib/utils";

const OPENROUTER_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY?.trim() || "";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = import.meta.env.VITE_OPENROUTER_MODEL?.trim() || "google/gemini-2.0-flash-001";
const FALLBACK_MODELS = [MODEL, "google/gemini-2.0-flash-001", "openai/gpt-4o-mini"];

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
}

interface SpeechRecognitionWindow extends Window {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
}

const initialMessages: ChatMessage[] = [
  {
    id: "1",
    role: "assistant",
    content: "Hello! I am YojnaSetu AI Assistant powered by Gemini. I can help you with:\n\n• Finding eligible government schemes\n• Checking application requirements\n• Understanding eligibility criteria\n• Locating government offices\n• Tracking application status\n\nHow can I assist you today?",
    timestamp: new Date().toISOString(),
  },
];

const suggestedQuestions = [
  "What schemes am I eligible for?",
  "How to apply for PM Kisan?",
  "What documents do I need for PMAY?",
  "Find offices near me",
  "Check my application status",
];

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [apiError, setApiError] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const generateAIResponse = async (userMessage: string): Promise<string> => {
    const key = OPENROUTER_API_KEY.trim();
    if (!key) {
      setApiError("OpenRouter API key is missing. Add it to the project .env file as VITE_OPENROUTER_API_KEY.");
      throw new Error("Missing OpenRouter API key");
    }

    let lastError: Error | null = null;
    let lastStatusCode: number | null = null;

    for (const model of FALLBACK_MODELS) {
      try {
        const response = await fetch(OPENROUTER_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${key}`,
            "HTTP-Referer": window.location.origin,
            "X-Title": "YojnaSetu AI Assistant",
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: "system",
                content: `You are YojnaSetu AI, a helpful assistant for Indian government schemes. You help users find eligible schemes, understand application processes, required documents, and locate government offices. Be concise, accurate, and helpful. Always respond in the same language the user asks.`,
              },
              ...messages.map((m) => ({
                role: m.role as "user" | "assistant",
                content: m.content,
              })),
              { role: "user", content: userMessage },
            ],
            max_tokens: 1000,
            temperature: 0.7,
          }),
        });

        lastStatusCode = response.status;
        const data = await response.json().catch(() => null);

        if (!response.ok) {
          const message = data?.error?.message || data?.message || `API Error: ${response.status}`;
          const lowerMessage = message.toLowerCase();

          if (response.status === 404 || lowerMessage.includes("no endpoints found") || lowerMessage.includes("model not found") || lowerMessage.includes("not available")) {
            lastError = new Error(message);
            continue;
          }

          throw new Error(message);
        }

        if (data?.choices?.[0]?.message?.content) {
          return data.choices[0].message.content;
        }
        throw new Error("Invalid response format");
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        const lowerMessage = message.toLowerCase();
        const shouldRetry = lastStatusCode === 404 || lowerMessage.includes("no endpoints found") || lowerMessage.includes("model not found") || lowerMessage.includes("not available");

        if (shouldRetry) {
          lastError = new Error(message);
          continue;
        }

        console.error("OpenRouter API error:", error);
        const friendlyMessage = message.includes("401") || lowerMessage.includes("unauthorized")
          ? "The OpenRouter API key was rejected. Please verify the key and try again."
          : message.includes("429") || lowerMessage.includes("rate limit")
            ? "OpenRouter is rate limiting requests. Please wait a moment and try again."
            : `AI request failed: ${message}`;
        setApiError(friendlyMessage);

        const lowerMsg = userMessage.toLowerCase();

        if (lowerMsg.includes("scheme") || lowerMsg.includes("eligible")) {
          return "Based on your profile, here are some schemes you might be eligible for:\n\n1. **Pradhan Mantri Awas Yojana** - Housing subsidy\n2. **PM Kisan Samman Nidhi** - Rs. 6000/year for farmers\n3. **Ayushman Bharat** - Health insurance up to Rs. 5 lakh\n4. **National Scholarship Portal** - Education scholarships\n\nWould you like me to check your specific eligibility for any of these?";
        }

        if (lowerMsg.includes("document") || lowerMsg.includes("required")) {
          return "Common documents required for most schemes:\n\n• **Aadhaar Card** (Mandatory)\n• **Income Certificate**\n• **Caste/Community Certificate** (if applicable)\n• **Bank Account Details**\n• **Passport Size Photos**\n• **Domicile/Residence Proof**\n\nWould you like to know documents for a specific scheme?";
        }

        if (lowerMsg.includes("office") || lowerMsg.includes("locat")) {
          return "I can help you find government offices near you. Here are some common offices:\n\n• **District Collector Office** - Revenue & Administration\n• **RTO Office** - Vehicle & License Services\n• **CSC Center** - Digital Services\n• **Municipality Office** - Local Governance\n• **Taluk Office** - Revenue Services\n\nPlease share your location for nearby offices.";
        }

        if (lowerMsg.includes("status") || lowerMsg.includes("track")) {
          return "To track your application status, I'll need:\n\n1. **Application ID/Reference Number**\n2. **Scheme Name**\n3. **Date of Application**\n\nYou can also check status on the respective scheme portal or visit your nearest CSC center.";
        }

        if (lowerMsg.includes("pm kisan") || lowerMsg.includes("kisan")) {
          return "**PM Kisan Samman Nidhi** details:\n\n• **Benefit**: Rs. 6000/year (3 installments of Rs. 2000)\n• **Eligibility**: Small & marginal farmers\n• **Documents**: Aadhaar, Land Records, Bank Account\n• **Apply**: https://pmkisan.gov.in\n• **Helpline**: 155261\n\nWould you like help with the application process?";
        }

        if (lowerMsg.includes("pmay") || lowerMsg.includes("housing")) {
          return "**Pradhan Mantri Awas Yojana** details:\n\n• **Benefit**: Interest subsidy up to 6.5% on home loans\n• **Eligibility**: EWS/LIG (income up to Rs. 6 lakh/year)\n• **Documents**: Aadhaar, Income Certificate, Bank Passbook\n• **Apply**: https://pmaymis.gov.in\n• **Last Date**: Ongoing\n\nWould you like to check your eligibility?";
        }

        return "Thank you for your question! I'm here to help you with government schemes and services.\n\nI can assist you with:\n• Finding eligible schemes\n• Application guidance\n• Required documents\n• Office locations\n• Status tracking\n\nCould you please provide more details about what you're looking for?";
      }
    }

    if (lastError) {
      const message = lastError.message;
      console.error("OpenRouter API error:", lastError);
      const friendlyMessage = message.includes("401") || message.toLowerCase().includes("unauthorized")
        ? "The OpenRouter API key was rejected. Please verify the key and try again."
        : message.includes("429") || message.toLowerCase().includes("rate limit")
          ? "OpenRouter is rate limiting requests. Please wait a moment and try again."
          : `AI request failed: ${message}`;
      setApiError(friendlyMessage);
    }

    throw lastError ?? new Error("Unable to get a response from the AI service.");
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: "user",
      content: input.trim(),
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);
    setApiError("");

    try {
      const response = await generateAIResponse(userMessage.content);
      const assistantMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: response,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.error("Chat error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVoiceInput = () => {
    const speechWindow = window as SpeechRecognitionWindow;
    if (speechWindow.webkitSpeechRecognition || speechWindow.SpeechRecognition) {
      const SpeechRecognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
      const recognition = SpeechRecognition ? new SpeechRecognition() : null;

      if (!recognition) {
        alert("Speech recognition is not available right now.");
        return;
      }

      recognition.lang = "en-IN";
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
        setTimeout(() => {
          if (inputRef.current) {
            inputRef.current.value = transcript;
          }
        }, 100);
      };

      recognition.start();
    } else {
      alert("Speech recognition is not supported in your browser.");
    }
  };

  const clearChat = () => {
    setMessages(initialMessages);
    setApiError("");
  };

  const downloadChat = () => {
    const chatText = messages
      .map((m) => `${m.role === "user" ? "You" : "AI"}: ${m.content}`)
      .join("\n\n");
    const blob = new Blob([chatText], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yojnasetu-chat-${new Date().toISOString().split("T")[0]}.txt`;
    a.click();
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-navy-50 to-white dark:from-slate-900 dark:to-slate-950 pt-20 pb-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 h-[calc(100vh-6rem)]">
        <div className="glass dark:glass-dark rounded-2xl h-full flex flex-col shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-slate-700">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-gold-500 flex items-center justify-center">
                <Bot className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="font-semibold text-navy-900 dark:text-white">YojnaSetu AI</h2>
                <div className="flex items-center space-x-1">
                  <div className="w-2 h-2 rounded-full bg-green-500" />
                  <span className="text-xs text-gray-500 dark:text-gray-400">Online</span>
                </div>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={downloadChat}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-500 dark:text-gray-400 transition-colors"
                title="Download chat"
              >
                <Download className="w-5 h-5" />
              </button>
              <button
                onClick={clearChat}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-500 dark:text-gray-400 transition-colors"
                title="Clear chat"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* API Error */}
          {apiError && (
            <div className="px-6 py-2 bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-800">
              <div className="flex items-center text-amber-700 dark:text-amber-400 text-sm">
                <AlertCircle className="w-4 h-4 mr-2" />
                {apiError}
              </div>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.map((message) => (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "flex",
                  message.role === "user" ? "justify-end" : "justify-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[80%] rounded-2xl px-4 py-3",
                    message.role === "user"
                      ? "bg-gradient-to-r from-blue-500 to-blue-600 text-white"
                      : "bg-gray-100 dark:bg-slate-700 text-gray-800 dark:text-gray-200"
                  )}
                >
                  <div className="flex items-center space-x-2 mb-1">
                    {message.role === "assistant" ? (
                      <Bot className="w-4 h-4 text-blue-500" />
                    ) : (
                      <User className="w-4 h-4 text-white/70" />
                    )}
                    <span className="text-xs font-medium opacity-70">
                      {message.role === "user" ? "You" : "AI Assistant"}
                    </span>
                  </div>
                  <div className="whitespace-pre-wrap text-sm">{message.content}</div>
                </div>
              </motion.div>
            ))}

            {isLoading && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex justify-start"
              >
                <div className="bg-gray-100 dark:bg-slate-700 rounded-2xl px-4 py-3 flex items-center space-x-2">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                  <span className="text-sm text-gray-600 dark:text-gray-400">AI is thinking...</span>
                </div>
              </motion.div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Suggested Questions */}
          {messages.length < 3 && (
            <div className="px-6 py-3 border-t border-gray-100 dark:border-slate-700">
              <div className="flex items-center space-x-2 mb-2">
                <Sparkles className="w-4 h-4 text-gold-500" />
                <span className="text-xs text-gray-500 dark:text-gray-400">Suggested questions</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {suggestedQuestions.map((q) => (
                  <button
                    key={q}
                    onClick={() => {
                      setInput(q);
                      setTimeout(() => handleSend(), 100);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 text-xs font-medium hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input */}
          <div className="px-6 py-4 border-t border-gray-200 dark:border-slate-700">
            <div className="flex items-center space-x-3">
              <button
                onClick={handleVoiceInput}
                className={cn(
                  "p-3 rounded-xl transition-all",
                  isListening
                    ? "bg-red-500 text-white animate-pulse"
                    : "bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-slate-600"
                )}
              >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
              <div className="flex-1 relative">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSend()}
                  placeholder="Ask about schemes, eligibility, documents..."
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                className="p-3 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:shadow-lg transition-all disabled:opacity-50"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

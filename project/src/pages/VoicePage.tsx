import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, Volume2, Languages, Sparkles, Loader2 } from "lucide-react";
import { languages } from "@/data/schemes";
import { cn } from "@/lib/utils";

// Predefined voice responses for demo purposes
const predefinedResponses: Record<string, string> = {
  scheme: "I found several schemes for you:\n\n1. Pradhan Mantri Awas Yojana - Housing scheme\n2. PM Kisan Samman Nidhi - For farmers\n3. Ayushman Bharat - Health insurance\n4. National Scholarship - For students\n\nWould you like more details about any specific scheme?",
  student: "For students, these schemes are available:\n\n1. National Scholarship Portal\n2. PMSSS - Prime Minister's Scholarship\n3. Post Matric Scholarship\n4. National Means Cum Merit Scholarship\n\nI can help you apply for any of these.",
  farmer: "For farmers, these schemes are available:\n\n1. PM Kisan Samman Nidhi - Rs. 6000/year\n2. Soil Health Card Scheme\n3. PM Fasal Bima Yojana\n4. Kisan Credit Card\n\nWould you like to know the eligibility criteria?",
  office: "I can help you find government offices near you. Common offices include:\n\n• District Collector Office\n• RTO Office\n• CSC Center\n• Municipality Office\n• Taluk Office\n\nPlease tell me which type of office you are looking for.",
  eligible: "Based on common eligibility criteria, you may qualify for:\n\n1. PM Kisan (if farmer)\n2. Ayushman Bharat (if low income)\n3. PMAY (if no pucca house)\n4. Scholarships (if student)\n\nPlease share your details for personalized recommendations.",
  document: "Common documents required:\n\n• Aadhaar Card\n• Income Certificate\n• Caste Certificate (if applicable)\n• Bank Account Details\n• Passport Size Photos\n\nWhich scheme do you need documents for?",
  pmkisan: "PM Kisan Samman Nidhi provides Rs. 6,000 per year to farmer families in three installments. Eligible farmers with land records can apply at pmkisan.gov.in",
  pmay: "Pradhan Mantri Awas Yojana provides interest subsidy up to 6.5% on home loans for EWS and LIG categories. Apply at pmaymis.gov.in",
  ayushman: "Ayushman Bharat provides health coverage up to Rs. 5 lakh per family per year. Check eligibility at pmjay.gov.in using your mobile number.",
  scholarship: "National Scholarship Portal offers various scholarships for SC, ST, OBC, Minority and General category students. Apply at scholarships.gov.in",
  default: "I heard you. I can help you with:\n• Finding government schemes\n• Checking eligibility\n• Finding government offices\n• Application guidance\n\nPlease try asking about schemes, eligibility, or offices.",
};

function getPredefinedResponse(command: string): string {
  const lowerCmd = command.toLowerCase();
  
  if (lowerCmd.includes("scheme") || lowerCmd.includes("yojana")) return predefinedResponses.scheme;
  if (lowerCmd.includes("student") || lowerCmd.includes("education")) return predefinedResponses.student;
  if (lowerCmd.includes("farmer") || lowerCmd.includes("kisan")) return predefinedResponses.farmer;
  if (lowerCmd.includes("office") || lowerCmd.includes("locate")) return predefinedResponses.office;
  if (lowerCmd.includes("eligible")) return predefinedResponses.eligible;
  if (lowerCmd.includes("document")) return predefinedResponses.document;
  if (lowerCmd.includes("pm kisan")) return predefinedResponses.pmkisan;
  if (lowerCmd.includes("pmay") || lowerCmd.includes("housing")) return predefinedResponses.pmay;
  if (lowerCmd.includes("ayushman")) return predefinedResponses.ayushman;
  if (lowerCmd.includes("scholarship")) return predefinedResponses.scholarship;
  
  return predefinedResponses.default;
}

export default function VoicePage() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [response, setResponse] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [selectedLang, setSelectedLang] = useState("en");
  const [isProcessing, setIsProcessing] = useState(false);
  const [pulseEffect, setPulseEffect] = useState(false);

  const startListening = () => {
    if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
      alert("Speech recognition is not supported in your browser.");
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = selectedLang === "en" ? "en-IN" : `${selectedLang}-IN`;
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onstart = () => {
      setIsListening(true);
      setTranscript("");
      setResponse("");
      setPulseEffect(true);
    };

    recognition.onend = () => {
      setIsListening(false);
      setPulseEffect(false);
    };

    recognition.onresult = (event: any) => {
      let finalTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        }
      }
      if (finalTranscript) {
        setTranscript(finalTranscript);
        processVoiceCommand(finalTranscript);
      }
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error:", event.error);
      setIsListening(false);
      setPulseEffect(false);
    };

    recognition.start();
  };

  const processVoiceCommand = async (command: string) => {
    setIsProcessing(true);
    
    // Simulate processing delay for better UX
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    const aiResponse = getPredefinedResponse(command);
    
    setResponse(aiResponse);
    setIsProcessing(false);
    speakResponse(aiResponse);
  };

  const speakResponse = (text: string) => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = selectedLang === "en" ? "en-IN" : `${selectedLang}-IN`;
      utterance.rate = 0.9;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    }
  };

  const stopSpeaking = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-navy-50 to-white dark:from-slate-900 dark:to-slate-950 pt-20 pb-12">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-gold-50 dark:bg-gold-900/20 text-gold-600 dark:text-gold-400 text-sm font-medium mb-4">
            <Sparkles className="w-4 h-4" />
            <span>AI Voice Assistant</span>
          </div>
          <h1 className="text-3xl font-bold text-navy-900 dark:text-white mb-2">Voice Command</h1>
          <p className="text-gray-600 dark:text-gray-400">Speak to find schemes, check eligibility, and get guidance</p>
        </motion.div>

        {/* Language Selector */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="mb-8"
        >
          <div className="flex items-center justify-center space-x-2">
            <Languages className="w-5 h-5 text-gray-500 dark:text-gray-400" />
            <span className="text-sm text-gray-600 dark:text-gray-400">Select Language:</span>
            <select
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value)}
              className="px-4 py-2 rounded-xl border border-gray-200 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-800 text-gray-900 dark:text-white"
            >
              {languages.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name}
                </option>
              ))}
            </select>
          </div>
        </motion.div>

        {/* Voice Interface */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="glass dark:glass-dark rounded-3xl p-8 text-center"
        >
          {/* Mic Button */}
          <div className="relative mb-8">
            <motion.button
              onClick={isListening ? () => {} : startListening}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className={cn(
                "w-32 h-32 rounded-full flex items-center justify-center mx-auto transition-all",
                isListening
                  ? "bg-red-500 shadow-red-500/50 shadow-2xl"
                  : "bg-gradient-to-br from-blue-500 to-gold-500 shadow-blue-500/30 shadow-2xl"
              )}
            >
              <AnimatePresence mode="wait">
                {isListening ? (
                  <motion.div
                    key="listening"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                  >
                    <MicOff className="w-12 h-12 text-white" />
                  </motion.div>
                ) : (
                  <motion.div
                    key="idle"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                  >
                    <Mic className="w-12 h-12 text-white" />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.button>

            {/* Ripple Effect */}
            {pulseEffect && (
              <>
                <motion.div
                  className="absolute inset-0 rounded-full border-2 border-red-400"
                  animate={{ scale: [1, 1.5, 1], opacity: [1, 0, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                />
                <motion.div
                  className="absolute inset-0 rounded-full border-2 border-red-300"
                  animate={{ scale: [1, 1.8, 1], opacity: [0.5, 0, 0.5] }}
                  transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
                />
              </>
            )}
          </div>

          {/* Status */}
          <div className="mb-8">
            <AnimatePresence mode="wait">
              {isListening ? (
                <motion.div
                  key="listening"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="text-red-500 font-medium"
                >
                  Listening... Speak now
                </motion.div>
              ) : isProcessing ? (
                <motion.div
                  key="processing"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="flex items-center justify-center space-x-2 text-blue-500"
                >
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span className="font-medium">Processing...</span>
                </motion.div>
              ) : isSpeaking ? (
                <motion.div
                  key="speaking"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="flex items-center justify-center space-x-2 text-green-500"
                >
                  <Volume2 className="w-5 h-5 animate-pulse" />
                  <span className="font-medium">Speaking...</span>
                  <button
                    onClick={stopSpeaking}
                    className="ml-2 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 underline"
                  >
                    Stop
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  key="idle"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="text-gray-500 dark:text-gray-400"
                >
                  Tap the microphone and speak
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Transcript */}
          <AnimatePresence>
            {transcript && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl text-left"
              >
                <div className="text-xs text-blue-600 dark:text-blue-400 font-medium mb-1">You said:</div>
                <div className="text-navy-900 dark:text-white">{transcript}</div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Response */}
          <AnimatePresence>
            {response && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="p-4 bg-green-50 dark:bg-green-900/20 rounded-xl text-left"
              >
                <div className="text-xs text-green-600 dark:text-green-400 font-medium mb-1">AI Response:</div>
                <div className="text-navy-900 dark:text-white whitespace-pre-wrap">{response}</div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Example Commands */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="mt-8"
        >
          <h3 className="text-lg font-semibold text-navy-900 dark:text-white mb-4 text-center">Try saying:</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              "Find schemes for students",
              "What schemes am I eligible for?",
              "Find government offices near me",
              "Tell me about PM Kisan",
              "How to apply for housing scheme?",
              "What documents do I need?",
            ].map((cmd, i) => (
              <button
                key={i}
                onClick={() => {
                  setTranscript(cmd);
                  processVoiceCommand(cmd);
                }}
                className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 text-sm text-gray-700 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:border-blue-200 dark:hover:border-blue-800 transition-all text-left"
              >
                "{cmd}"
              </button>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

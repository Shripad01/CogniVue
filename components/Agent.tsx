"use client";

import Image from "next/image";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Mic, Square, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { createFeedback } from "@/lib/actions/general.action";
import { AgentProps, SavedMessage } from "@/types";

enum CallStatus {
  INACTIVE = "INACTIVE",
  ACTIVE = "ACTIVE",
  FINISHED = "FINISHED",
}

const Agent = ({
  userName,
  userId,
  interviewId,
  feedbackId,
  type,
  questions,
}: AgentProps) => {
  const router = useRouter();
  const [callStatus, setCallStatus] = useState<CallStatus>(CallStatus.INACTIVE);
  const [messages, setMessages] = useState<SavedMessage[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [lastMessage, setLastMessage] = useState<string>("");
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        mediaRecorderRef.current.stop();
      }
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
      }
    };
  }, []);

  // Handle feedback generation when finished
  useEffect(() => {
    const handleGenerateFeedback = async (messages: SavedMessage[]) => {
      const { success, feedbackId: id, error } = await createFeedback({
        interviewId: interviewId!,
        userId: userId!,
        transcript: messages,
        feedbackId,
      });

      if (success && id) {
        router.push(`/interview/${interviewId}/feedback`);
      } else {
        toast.error("Error generating feedback");
        router.push("/");
      }
    };

    if (callStatus === CallStatus.FINISHED && type === "interview" && messages.length > 0) {
      handleGenerateFeedback(messages);
    }
  }, [callStatus, messages, interviewId, userId, feedbackId, router, type]);

  const playAudio = (base64Audio: string) => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
    }

    const audio = new Audio(`data:audio/mp3;base64,${base64Audio}`);
    audioPlayerRef.current = audio;
    
    setIsSpeaking(true);
    setIsListening(false);
    
    audio.play().catch(e => console.error("Audio play error", e));

    audio.onended = () => {
      setIsSpeaking(false);
    };
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        await processTurn(audioBlob);
      };

      mediaRecorder.start();
      setIsListening(true);
      setIsSpeaking(false);
    } catch (err) {
      console.error("Error accessing microphone:", err);
      toast.error("Microphone access denied");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
      setIsListening(false);
      setIsProcessing(true);
    }
  };

  const processTurn = async (audioBlob: Blob) => {
    const formData = new FormData();
    formData.append("audio", audioBlob);
    // Use the last AI message as the "current question" context, or the first question
    const currentQ = lastMessage || questions?.[0] || "Tell me about yourself.";
    formData.append("question", currentQ);
    formData.append("context", JSON.stringify(messages));

    try {
      const response = await fetch("/api/interview/process-turn", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) throw new Error("API request failed");

      const data = await response.json();
      
      // Add user message
      const userMsg: SavedMessage = { role: "user", content: data.userTranscript };
      setMessages(prev => [...prev, userMsg]);

      // Add AI message
      const aiMsg: SavedMessage = { role: "assistant", content: data.aiText };
      setMessages(prev => [...prev, aiMsg]);
      setLastMessage(data.aiText);

      setIsProcessing(false);
      playAudio(data.audioBase64);

    } catch (error) {
      console.error("Error processing turn:", error);
      toast.error("Failed to process response");
      setIsProcessing(false);
      setIsListening(false); // Allow retry
    }
  };

  const startInterview = async () => {
    setCallStatus(CallStatus.ACTIVE);
    setIsProcessing(true);

    const firstQuestion = questions?.[0] || "Tell me about yourself.";
    setLastMessage(firstQuestion);

    try {
      // Initial TTS for the first question
      const formData = new FormData();
      formData.append("text", firstQuestion);
      formData.append("ttsOnly", "true");
      
      const res = await fetch("/api/interview/process-turn", { method: "POST", body: formData });
      const data = await res.json();
      
      setIsProcessing(false);
      playAudio(data.audioBase64);
      
      // Add initial AI message to history
      setMessages([{ role: "assistant", content: firstQuestion }]);

    } catch (e) {
      console.error("Failed to start interview", e);
      setIsProcessing(false);
      toast.error("Failed to start interview");
      setCallStatus(CallStatus.INACTIVE);
    }
  };

  const endInterview = () => {
    setCallStatus(CallStatus.FINISHED);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
    }
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* AI Avatar */}
        <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-primary/5 to-primary/10 p-8">
          <div className="absolute inset-0 bg-grid-white/10 [mask-image:linear-gradient(0deg,white,rgba(255,255,255,0.6))]" />
          <div className="relative flex flex-col items-center">
            <div className="relative">
              <div className="relative w-48 h-48 rounded-full overflow-hidden border-4 border-white/20 shadow-xl">
                <Image
                  src="/AIAvatar.png"
                  alt="AI Interviewer"
                  fill
                  className="object-cover"
                />
              </div>
              {isSpeaking && (
                <div className="absolute inset-0 rounded-full animate-ping bg-primary/20" />
              )}
            </div>
            <h3 className="mt-6 text-xl font-semibold">AI Interviewer</h3>
            <p className="text-sm text-muted-foreground text-center mt-2">
              {isSpeaking ? "Speaking..." : isProcessing ? "Thinking..." : "Waiting"}
            </p>
          </div>
        </div>

        {/* User Avatar */}
        <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-primary/5 to-primary/10 p-8">
          <div className="absolute inset-0 bg-grid-white/10 [mask-image:linear-gradient(0deg,white,rgba(255,255,255,0.6))]" />
          <div className="relative flex flex-col items-center">
            <div className="relative w-48 h-48 rounded-full overflow-hidden border-4 border-white/20 shadow-xl">
              <Image
                src="/userAvatar.png"
                alt="Your Profile"
                fill
                className="object-cover"
              />
            </div>
            <h3 className="mt-6 text-xl font-semibold">{userName}</h3>
            <p className="text-sm text-muted-foreground text-center mt-2">
              {isListening ? "Recording..." : "Ready"}
            </p>
          </div>
        </div>
      </div>

      {/* Conversation Display */}
      {(messages.length > 0 || lastMessage) && (
        <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-primary/5 to-primary/10 p-6">
          <div className="absolute inset-0 bg-grid-white/10 [mask-image:linear-gradient(0deg,white,rgba(255,255,255,0.6))]" />
          <div className="relative">
            <p className="text-lg text-center animate-fadeIn opacity-100">
              {lastMessage}
            </p>
            
            {isListening && (
              <div className="mt-4 text-center">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-200 rounded-full text-sm">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  Listening... Click Stop to send.
                </div>
              </div>
            )}

            {isProcessing && (
              <div className="mt-4 text-center">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-yellow-100 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-200 rounded-full text-sm">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Processing response...
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex justify-center gap-4">
        {callStatus === CallStatus.INACTIVE ? (
          <button
            className={cn(
              "relative px-8 py-3 rounded-full font-medium transition-all duration-200",
              "bg-primary text-primary-foreground hover:bg-primary/90",
              "shadow-lg hover:shadow-xl flex items-center gap-2"
            )}
            onClick={startInterview}
          >
            <Mic className="w-5 h-5" />
            Start Interview
          </button>
        ) : callStatus === CallStatus.ACTIVE ? (
          <div className="flex gap-4">
            {isListening ? (
              <button
                className="px-8 py-3 rounded-full font-medium bg-red-500 text-white hover:bg-red-600 shadow-lg flex items-center gap-2"
                onClick={stopRecording}
              >
                <Square className="w-4 h-4 fill-current" />
                Stop & Send
              </button>
            ) : (
              <>
                {!isSpeaking && !isProcessing && (
                  <button
                    className="px-8 py-3 rounded-full font-medium bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg flex items-center gap-2"
                    onClick={startRecording}
                  >
                    <Mic className="w-5 h-5" />
                    Record Answer
                  </button>
                )}
                <button
                  className="px-8 py-3 rounded-full font-medium bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-lg"
                  onClick={endInterview}
                >
                  End Interview
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="text-center text-muted-foreground">
            Interview Finished
          </div>
        )}
      </div>
    </div>
  );
};

export default Agent;

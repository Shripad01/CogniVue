"use client";

import Image from "next/image";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Mic } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { vapi } from "@/lib/vapi.sdk";
import { interviewer } from "@/constants";
import { createFeedback } from "@/lib/actions/general.action";
import { AgentProps, SavedMessage } from "@/types";

enum CallStatus {
  INACTIVE = "INACTIVE",
  CONNECTING = "CONNECTING",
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
  const [lastMessage, setLastMessage] = useState<string>("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const onCallStart = () => {
      console.log("Start listening");
      setCallStatus(CallStatus.ACTIVE);
      setIsListening(true);
    };

    const onCallEnd = () => {
      setCallStatus(CallStatus.FINISHED);
      setIsListening(false);
      setIsSpeaking(false);
    };

    const onMessage = (message: Message) => {
      if (message.type === "transcript") {
        if (message.role === "user") {
          setIsListening(true);
        }

        if (
          message.transcriptType === "final" ||
          message.transcriptType === "partial"
        ) {
          const newMessage = {
            role: message.role,
            content: message.transcript,
            type: message.transcriptType,
          };

          if (message.transcriptType === "final") {
            setMessages((prev) => [...prev, newMessage]);

            if (message.role === "assistant") setIsListening(false);
          }

          setLastMessage(message.transcript);
        }
      }
    };

    const onSpeechStart = () => {
      setIsSpeaking(true);
      setIsListening(false);
    };

    const onSpeechEnd = () => {
      setIsSpeaking(false);
      setIsListening(true);

      setTimeout(() => {
        if (callStatus === CallStatus.ACTIVE) {
          console.log("Listening...");
        }
      }, 1000);
    };

    const onError = (error: Error) => {
      console.error("Error:", error?.message || error);
      if (error.message && error.message.includes("Meeting has ended")) {
        setCallStatus(CallStatus.FINISHED);
      } else if (error.message && error.message.includes("speech")) {
        console.warn("Speech recognition error");
      } else if (error.message && error.message.includes("ejection")) {
        if (retryCount < 2) {
          setRetryCount((prev) => prev + 1);
          setTimeout(() => {
            handleCall();
          }, 2000);
        } else {
          setCallStatus(CallStatus.INACTIVE);
        }
      } else {
        console.error("VAPI Error:", error.message || "Unknown error");
      }
    };

    vapi.on("call-start", onCallStart);
    vapi.on("call-end", onCallEnd);
    vapi.on("message", onMessage);
    vapi.on("speech-start", onSpeechStart);
    vapi.on("speech-end", onSpeechEnd);
    vapi.on("error", onError);

    return () => {
      vapi.off("call-start", onCallStart);
      vapi.off("call-end", onCallEnd);
      vapi.off("message", onMessage);
      vapi.off("speech-start", onSpeechStart);
      vapi.off("speech-end", onSpeechEnd);
      vapi.off("error", onError);
    };
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      setLastMessage(messages[messages.length - 1].content);
    }

    const handleGenerateFeedback = async (messages: SavedMessage[]) => {
      console.log("handleGenerateFeedback", {
        messageCount: messages.length,
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content.substring(0, 50) + "...",
        })),
      });

      const {
        success,
        feedbackId: id,
        error,
      } = await createFeedback({
        interviewId: interviewId!,
        userId: userId!,
        transcript: messages,
        feedbackId,
      });

      if (success && id) {
        router.push(`/interview/${interviewId}/feedback`);
      } else {
        if (error === "Insufficient conversation for meaningful feedback") {
          console.log(
            "Not enough conversation for feedback - ending interview"
          );
          toast.error("Interview ended early", {
            description:
              "Insufficient conversation for meaningful feedback. Please engage more actively in the interview to receive feedback.",
            duration: 5000,
          });
          router.push("/");
        } else {
          console.log("Error saving feedback");
          toast.error("Error generating feedback", {
            description: "Please try again later.",
            duration: 4000,
          });
          router.push("/");
        }
      }
    };

    if (callStatus === CallStatus.FINISHED) {
      if (type === "generate") {
        router.push("/");
      } else if (type === "interview" && messages.length > 0) {
        handleGenerateFeedback(messages);
      }
    }
  }, [messages, callStatus, feedbackId, interviewId, router, type, userId]);

  const handleCall = async () => {
    console.log("Starting interview call");

    setCallStatus(CallStatus.CONNECTING);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000,
        },
      });

      const audioContext = new AudioContext();
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      source.connect(analyser);

      console.log("Mic access granted");
      stream.getTracks().forEach((track) => track.stop());
    } catch (micError) {
      console.error("❌ Microphone permission denied:", micError);
      alert("Please allow microphone access to use the interview feature.");
      setCallStatus(CallStatus.INACTIVE);
      return;
    }

    if (type === "generate") {
      setCallStatus(CallStatus.INACTIVE);
      return;
    } else {
      let formattedQuestions = "";
      if (questions) {
        formattedQuestions = questions
          .map((question: string) => `- ${question}`)
          .join("\n");
      }

      if (!process.env.NEXT_PUBLIC_VAPI_WEB_TOKEN) {
        console.error("❌ VAPI Web Token not found");
        setCallStatus(CallStatus.INACTIVE);
        return;
      }

      try {
        await vapi.start(interviewer, {
          variableValues: {
            questions: formattedQuestions,
          },
          clientMessages: ["transcript"] as any,
          serverMessages: [],
        });
        console.log("Listening...");

        setTimeout(() => {
          if (callStatus === CallStatus.ACTIVE) {
            setIsListening(true);
          }
        }, 2000);
      } catch (error) {
        console.error("❌ Error starting Vapi call:", error);

        if (error && typeof error === "object") {
          console.error("Error object:", JSON.stringify(error, null, 2));

          if (
            "response" in error &&
            error.response &&
            typeof error.response === "object"
          ) {
            const response = error.response as any;
            console.error("Response status:", response.status);
            console.error("Response data:", response.data);

            if (
              response.data &&
              response.data.error &&
              response.data.error.message
            ) {
              const errorMessage = response.data.error.message;
              if (
                errorMessage.includes("Wallet Balance") ||
                errorMessage.includes("Credits")
              ) {
                console.error(
                  "❌ VAPI Billing Error: Insufficient credits in your VAPI account"
                );
                console.error(
                  "💡 Solution: Add credits to your VAPI account at https://console.vapi.ai/"
                );
              }
            }
          }
        }

        setCallStatus(CallStatus.INACTIVE);
      }
    }
  };

  const handleDisconnect = () => {
    setCallStatus(CallStatus.FINISHED);
    vapi.stop();
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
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
              Your personalized interview assistant
            </p>
          </div>
        </div>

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
              Ready for your interview
            </p>
          </div>
        </div>
      </div>

      {messages.length > 0 && (
        <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-primary/5 to-primary/10 p-6">
          <div className="absolute inset-0 bg-grid-white/10 [mask-image:linear-gradient(0deg,white,rgba(255,255,255,0.6))]" />
          <div className="relative">
            <p
              key={lastMessage}
              className={cn(
                "text-lg text-center transition-opacity duration-500",
                "animate-fadeIn opacity-100"
              )}
            >
              {lastMessage}
            </p>
            {isListening && (
              <div className="mt-4 text-center">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-200 rounded-full text-sm">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  Listening... Speak now!
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Your microphone is active and listening for your response
                </p>
              </div>
            )}

            {isSpeaking && (
              <div className="mt-4 text-center">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-200 rounded-full text-sm">
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                  AI is speaking...
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex justify-center gap-4">
        {callStatus !== "ACTIVE" ? (
          <button
            className={cn(
              "relative px-8 py-3 rounded-full font-medium transition-all duration-200",
              "bg-primary text-primary-foreground hover:bg-primary/90",
              "shadow-lg hover:shadow-xl",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              callStatus === "CONNECTING" && "animate-pulse"
            )}
            onClick={() => handleCall()}
            disabled={callStatus === "CONNECTING"}
          >
            <span className="relative flex items-center gap-2">
              {callStatus === "INACTIVE" || callStatus === "FINISHED" ? (
                <>
                  <Mic className="w-5 h-5" />
                  Start Interview
                </>
              ) : (
                "Connecting..."
              )}
            </span>
          </button>
        ) : (
          <button
            className="relative px-8 py-3 rounded-full font-medium transition-all duration-200 bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-lg hover:shadow-xl"
            onClick={() => handleDisconnect()}
          >
            End Interview
          </button>
        )}
      </div>
    </div>
  );
};

export default Agent;

import { NextRequest, NextResponse } from "next/server";
import { generateText } from "ai";
import { google } from "@ai-sdk/google";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const audioFile = formData.get("audio") as File;
    const textInput = formData.get("text") as string;
    const ttsOnly = formData.get("ttsOnly") === "true";
    const currentQuestion = formData.get("question") as string;
    const context = formData.get("context") as string; // Previous conversation history

    let userTranscript = textInput || "";

    // --- STEP 1: SPEECH TO TEXT (ElevenLabs Scribe) ---
    if (audioFile) {
      const sttFormData = new FormData();
      sttFormData.append("file", audioFile);
      sttFormData.append("model_id", "scribe_v1");
      sttFormData.append("language_code", "en");

      const sttResponse = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
        method: "POST",
        headers: {
          "xi-api-key": process.env.ELEVENLABS_API_KEY!,
        },
        body: sttFormData,
      });

      if (!sttResponse.ok) {
          const errorText = await sttResponse.text();
          console.error("STT Failed:", errorText);
          throw new Error(`STT Failed: ${sttResponse.statusText}`);
      }
      const sttData = await sttResponse.json();
      userTranscript = sttData.text;
    }

    let aiResponseText = userTranscript;

    // --- STEP 2: LLM THINKING (Gemini) ---
    if (!ttsOnly) {
        // Analyze the answer and generate feedback/next question
        const { text } = await generateText({
        model: google("gemini-2.0-flash-001"),
        prompt: `
            You are an interviewer. 
            Current Question: "${currentQuestion}"
            User's Answer: "${userTranscript}"
            Context: ${context}
            
            Evaluate the answer briefly. If it's good, move to the next question. If not, ask a follow-up.
            Keep your response conversational and under 3 sentences.
        `,
        });
        aiResponseText = text;
    } else {
        // If ttsOnly, we assume the "text" input (or question) is what we want to speak
        aiResponseText = textInput || currentQuestion;
    }

    // --- STEP 3: TEXT TO SPEECH (ElevenLabs TTS) ---
    // Using a default voice ID, you might want to make this configurable
    const VOICE_ID = "21m00Tcm4TlvDq8ikWAM"; // Rachel
    const ttsResponse = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "xi-api-key": process.env.ELEVENLABS_API_KEY!,
        },
        body: JSON.stringify({
          text: aiResponseText,
          model_id: "eleven_turbo_v2_5",
        }),
      }
    );

    if (!ttsResponse.ok) {
        const errorText = await ttsResponse.text();
        console.error("TTS Failed:", errorText);
        throw new Error(`TTS Failed: ${ttsResponse.statusText}`);
    }
    const audioBuffer = await ttsResponse.arrayBuffer();

    // --- STEP 4: RETURN AUDIO & TEXT TO FRONTEND ---
    // We return the audio as base64 so the frontend can play it easily
    const audioBase64 = Buffer.from(audioBuffer).toString("base64");

    return NextResponse.json({
      userTranscript,
      aiText: aiResponseText,
      audioBase64,
    });

  } catch (error: any) {
    console.error("Error processing turn:", error);
    return NextResponse.json({ error: error.message || "Processing failed" }, { status: 500 });
  }
}

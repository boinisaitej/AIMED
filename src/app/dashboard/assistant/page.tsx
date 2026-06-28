"use client";

import { VoiceAssistant } from "@/components/voice-assistant";

// Demo hospital id from seed data — drives hospital-specific RAG answers.
const DEMO_HOSPITAL_ID = "11111111-1111-1111-1111-111111111111";

export default function AssistantPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <VoiceAssistant hospitalId={DEMO_HOSPITAL_ID} />
    </div>
  );
}

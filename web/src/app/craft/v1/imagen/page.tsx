"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ImagenStudioPage } from "@/components/ImagenStudioPage";

export default function ImagenPage() {
  const router = useRouter();
  const [mockMode, setMockMode] = useState(false);

  function sendToChat(prompt: string) {
    window.setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent<string>("nelth:image-edit", { detail: prompt }),
      );
    }, 150);
    router.push("/app");
  }

  return (
    <ImagenStudioPage
      mockMode={mockMode}
      onToggleMockMode={() => setMockMode((value) => !value)}
      onBackToChat={() => router.push("/craft/v1")}
      onEditGeneratedImage={(_src, prompt) => sendToChat(prompt)}
      onSendToChat={(prompt) => sendToChat(prompt)}
    />
  );
}

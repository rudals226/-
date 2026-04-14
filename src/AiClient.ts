// AiClient — Claude, Gemini, 로컬 AI 통합 클라이언트
// 모든 AI 호출은 여기를 거침. 새 provider 추가 시 이 파일만 수정.

import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";
import axios from "axios";
import { Provider, StreamCallback } from "./types";

export class AiClient {
  async complete(
    provider: Provider,
    model: string,
    apiKey: string,
    systemPrompt: string,
    userMessage: string,
    localUrl?: string,
    onStream?: StreamCallback
  ): Promise<string> {
    switch (provider) {
      case "claude":
        return this.completeClaude(model, apiKey, systemPrompt, userMessage, onStream);
      case "gemini":
        return this.completeGemini(model, apiKey, systemPrompt, userMessage);
      case "local":
        return this.completeLocal(model, localUrl ?? "http://127.0.0.1:1234", systemPrompt, userMessage, onStream);
      default:
        throw new Error(`알 수 없는 provider: ${provider}`);
    }
  }

  private async completeClaude(
    model: string,
    apiKey: string,
    systemPrompt: string,
    userMessage: string,
    onStream?: StreamCallback
  ): Promise<string> {
    const client = new Anthropic({ apiKey });

    if (onStream) {
      let fullText = "";
      const stream = await client.messages.stream({
        model,
        max_tokens: 8192,
        system: systemPrompt,
        messages: [{ role: "user", content: userMessage }],
      });

      for await (const chunk of stream) {
        if (
          chunk.type === "content_block_delta" &&
          chunk.delta.type === "text_delta"
        ) {
          fullText += chunk.delta.text;
          onStream(chunk.delta.text);
        }
      }
      return fullText;
    }

    const response = await client.messages.create({
      model,
      max_tokens: 8192,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }],
    });

    return response.content[0].type === "text" ? response.content[0].text : "";
  }

  private async completeGemini(
    model: string,
    apiKey: string,
    systemPrompt: string,
    userMessage: string
  ): Promise<string> {
    const genAI = new GoogleGenerativeAI(apiKey);
    const geminiModel = genAI.getGenerativeModel({
      model,
      systemInstruction: systemPrompt,
    });

    const result = await geminiModel.generateContent(userMessage);
    return result.response.text();
  }

  private async completeLocal(
    model: string,
    baseUrl: string,
    systemPrompt: string,
    userMessage: string,
    onStream?: StreamCallback
  ): Promise<string> {
    const response = await axios.post(
      `${baseUrl}/v1/chat/completions`,
      {
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        stream: false,
        max_tokens: 4096,
      },
      { timeout: 300000 }
    );

    const text = response.data.choices?.[0]?.message?.content ?? "";
    if (onStream) onStream(text);
    return text;
  }
}

// AgentRouter — tier에 따라 자동으로 모델과 provider를 결정
// 사용자가 설정을 바꾸지 않아도 critical=Opus, standard=Sonnet, basic=Flash

import * as vscode from "vscode";
import { Tier, Provider, RoutingConfig } from "./types";

export interface ResolvedModel {
  provider: Provider;
  model: string;
}

export class AgentRouter {
  private routing: RoutingConfig;

  constructor() {
    this.routing = {
      critical: "claude-opus-4-6",
      standard: "claude-sonnet-4-6",
      basic: "gemini-2.0-flash",
    };
  }

  resolve(tier: Tier): ResolvedModel {
    const modelId = this.routing[tier];

    if (modelId.startsWith("claude-")) {
      return { provider: "claude", model: modelId };
    }
    if (modelId.startsWith("gemini-")) {
      return { provider: "gemini", model: modelId };
    }
    return { provider: "local", model: modelId };
  }

  getApiKey(provider: Provider): string {
    const config = vscode.workspace.getConfiguration("videoConnect");
    switch (provider) {
      case "claude":
        return config.get<string>("claudeApiKey") ?? "";
      case "gemini":
        return config.get<string>("geminiApiKey") ?? "";
      case "local":
        return "";
    }
  }

  getLocalUrl(): string {
    const config = vscode.workspace.getConfiguration("videoConnect");
    return config.get<string>("localAiUrl") ?? "http://127.0.0.1:1234";
  }
}

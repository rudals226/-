// BaseAgent — 모든 에이전트의 공통 기반
// prompts/ 파일 로드 + AI 호출 공통 로직

import * as fs from "fs";
import * as path from "path";
import { AiClient } from "../AiClient";
import { AgentRouter } from "../AgentRouter";
import { Tier, StreamCallback } from "../types";

export class BaseAgent {
  protected client: AiClient;
  protected router: AgentRouter;
  protected extensionPath: string;

  constructor(extensionPath: string) {
    this.client = new AiClient();
    this.router = new AgentRouter();
    this.extensionPath = extensionPath;
  }

  protected loadPrompt(fileName: string): string {
    const promptPath = path.join(this.extensionPath, "prompts", fileName);
    try {
      return fs.readFileSync(promptPath, "utf-8");
    } catch {
      return `# ${fileName}\n당신은 도움이 되는 AI 비서입니다.`;
    }
  }

  protected fillTemplate(template: string, vars: Record<string, string>): string {
    let result = template;
    for (const [key, value] of Object.entries(vars)) {
      result = result.replace(new RegExp(`{{${key}}}`, "g"), value);
    }
    return result;
  }

  protected async callAgent(
    tier: Tier,
    promptFile: string,
    userMessage: string,
    templateVars: Record<string, string> = {},
    onStream?: StreamCallback
  ): Promise<string> {
    const { provider, model } = this.router.resolve(tier);
    const apiKey = this.router.getApiKey(provider);
    const localUrl = this.router.getLocalUrl();

    const rawPrompt = this.loadPrompt(promptFile);
    const systemPrompt = this.fillTemplate(rawPrompt, templateVars);

    return this.client.complete(
      provider,
      model,
      apiKey,
      systemPrompt,
      userMessage,
      localUrl,
      onStream
    );
  }
}

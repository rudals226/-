// SidebarProvider — VS Code 사이드바 웹뷰 렌더링 및 메시지 처리

import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";
import { VideoPipeline } from "./agents/VideoPipeline";
import { AiClient } from "./AiClient";
import { AgentRouter } from "./AgentRouter";
import { BrainManager } from "./BrainManager";
import { ChatMessage, VideoType } from "./types";

export class SidebarProvider implements vscode.WebviewViewProvider {
  private view?: vscode.WebviewView;
  private chatHistory: ChatMessage[] = [];
  private pipeline: VideoPipeline;
  private brain: BrainManager;
  private router: AgentRouter;
  private aiClient: AiClient;

  constructor(private readonly extensionPath: string) {
    this.pipeline = new VideoPipeline(extensionPath);
    this.brain = new BrainManager();
    this.router = new AgentRouter();
    this.aiClient = new AiClient();
  }

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.file(path.join(this.extensionPath, "webview"))],
    };
    webviewView.webview.html = this.getHtml();
    webviewView.webview.onDidReceiveMessage(this.handleMessage.bind(this));
  }

  private async handleMessage(msg: {
    type: string;
    text?: string;
    topic?: string;
    videoType?: VideoType;
    content?: string;
    filename?: string;
  }): Promise<void> {
    switch (msg.type) {
      case "chat":
        await this.handleChat(msg.text ?? "");
        break;
      case "runPipeline":
        await this.handlePipeline(msg.topic ?? "", msg.videoType ?? "youtube");
        break;
      case "saveFile":
        await this.saveFile(msg.filename ?? "output.txt", msg.content ?? "");
        break;
    }
  }

  private async handleChat(userText: string): Promise<void> {
    if (!userText.trim()) return;

    this.chatHistory.push({ role: "user", content: userText, timestamp: Date.now() });
    this.send({ type: "chatUser", text: userText });

    const brainContext = await this.brain.loadBrain();
    const { provider, model } = this.router.resolve("standard");
    const apiKey = this.router.getApiKey(provider);

    const systemPrompt = `당신은 사용자의 개인 AI 비서입니다.\n\n## 사용자 정보\n${brainContext}`;
    let reply = "";

    this.send({ type: "chatStart" });
    await this.aiClient.complete(
      provider, model, apiKey, systemPrompt, userText,
      this.router.getLocalUrl(),
      (chunk) => {
        reply += chunk;
        this.send({ type: "chatChunk", text: chunk });
      }
    );
    this.send({ type: "chatEnd" });
    this.chatHistory.push({ role: "assistant", content: reply, timestamp: Date.now() });
  }

  private async handlePipeline(topic: string, videoType: VideoType): Promise<void> {
    if (!topic.trim()) return;

    this.send({ type: "pipelineStart" });

    try {
      const result = await this.pipeline.run(
        topic,
        videoType,
        (step, status, data) => {
          this.send({ type: "pipelineStep", step, status, data });
        },
        (chunk) => {
          this.send({ type: "pipelineStream", chunk });
        }
      );

      this.send({ type: "pipelineDone", result });
    } catch (error) {
      this.send({ type: "pipelineError", message: String(error) });
    }
  }

  private async saveFile(filename: string, content: string): Promise<void> {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    const saveDir = workspaceFolders?.[0]?.uri.fsPath ?? require("os").homedir();
    const outputDir = path.join(saveDir, "video-output");

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const filePath = path.join(outputDir, filename);
    fs.writeFileSync(filePath, content, "utf-8");
    vscode.window.showInformationMessage(`저장 완료: ${filePath}`);
  }

  private send(data: unknown): void {
    this.view?.webview.postMessage(data);
  }

  private getHtml(): string {
    const htmlPath = path.join(this.extensionPath, "webview", "panel.html");
    if (fs.existsSync(htmlPath)) {
      return fs.readFileSync(htmlPath, "utf-8");
    }
    return "<html><body>패널 로드 중...</body></html>";
  }
}

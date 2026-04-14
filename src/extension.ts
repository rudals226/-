// extension.ts — VS Code 확장 진입점
// 커맨드 등록과 SidebarProvider 연결만 담당. 로직은 각 파일에 위임.

import * as vscode from "vscode";
import { SidebarProvider } from "./SidebarProvider";

export function activate(context: vscode.ExtensionContext): void {
  const provider = new SidebarProvider(context.extensionPath);

  // 사이드바 웹뷰 등록
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider("videoConnect.sidebar", provider, {
      webviewOptions: { retainContextWhenHidden: true },
    })
  );

  // 패널 열기 커맨드
  context.subscriptions.push(
    vscode.commands.registerCommand("videoConnect.openPanel", () => {
      vscode.commands.executeCommand("workbench.view.extension.videoConnect");
    })
  );

  // API 키 설정 안내
  const config = vscode.workspace.getConfiguration("videoConnect");
  if (!config.get<string>("claudeApiKey")) {
    vscode.window.showInformationMessage(
      "Video Connect: Claude API 키를 설정해 주세요.",
      "설정 열기"
    ).then((selection) => {
      if (selection === "설정 열기") {
        vscode.commands.executeCommand("workbench.action.openSettings", "videoConnect");
      }
    });
  }
}

export function deactivate(): void {}

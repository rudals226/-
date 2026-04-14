// BrainManager — Second Brain (my-brain GitHub 레포) 로드 및 관리
// 내 스타일, 관심사, 성공 패턴을 AI 요청에 자동 주입

import * as vscode from "vscode";
import axios from "axios";

export class BrainManager {
  private cache: string | null = null;
  private cacheTime: number = 0;
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5분 캐시

  async loadBrain(): Promise<string> {
    // 캐시가 유효하면 재사용
    if (this.cache && Date.now() - this.cacheTime < this.CACHE_TTL) {
      return this.cache;
    }

    const config = vscode.workspace.getConfiguration("videoConnect");
    const repo = config.get<string>("brainRepo") ?? "";
    const token = config.get<string>("githubToken") ?? "";

    if (!repo || !token) {
      return this.getDefaultBrain();
    }

    try {
      const [owner, repoName] = repo.split("/");
      const files = ["style.md", "topics.md", "formats.md", "success.md"];
      const contents: string[] = [];

      for (const file of files) {
        try {
          const response = await axios.get(
            `https://api.github.com/repos/${owner}/${repoName}/contents/${file}`,
            {
              headers: {
                Authorization: `token ${token}`,
                Accept: "application/vnd.github.v3.raw",
              },
            }
          );
          contents.push(`## ${file}\n${response.data}`);
        } catch {
          // 파일 없으면 스킵
        }
      }

      this.cache = contents.join("\n\n");
      this.cacheTime = Date.now();
      return this.cache;
    } catch (error) {
      console.error("Brain 로드 실패:", error);
      return this.getDefaultBrain();
    }
  }

  private getDefaultBrain(): string {
    return `## 기본 채널 스타일
- 객관적이고 전문적인 톤
- 쉬운 비유로 설명
- 장단점을 균형있게 제시`;
  }

  clearCache(): void {
    this.cache = null;
  }
}

// LoreManager — 성공/실패 패턴을 my-brain 레포에 자동 기록
// autopus-adk의 Lore 시스템 개념을 영상 제작에 적용

import * as vscode from "vscode";
import axios from "axios";

export interface LoreEntry {
  date: string;
  topic: string;
  videoType: string;
  target: string;
  filterScore: number;
  titles: string[];
  structureUsed: string;
  notes: string;
}

export class LoreManager {
  async save(entry: LoreEntry): Promise<void> {
    const config = vscode.workspace.getConfiguration("videoConnect");
    const repo = config.get<string>("brainRepo") ?? "";
    const token = config.get<string>("githubToken") ?? "";

    if (!repo || !token) return;

    const content = this.formatLore(entry);
    const fileName = `lore/${entry.date}_${entry.topic.replace(/\s+/g, "-").slice(0, 30)}.md`;

    try {
      const [owner, repoName] = repo.split("/");
      await this.upsertFile(owner, repoName, token, fileName, content);
    } catch (error) {
      console.error("Lore 저장 실패:", error);
    }
  }

  private formatLore(entry: LoreEntry): string {
    return `# ${entry.topic}

날짜: ${entry.date}
영상 유형: ${entry.videoType}
타겟: ${entry.target}
매력도 점수: ${entry.filterScore}
구조 모델: ${entry.structureUsed}

## 제목 후보 (상위 3개)
${entry.titles.slice(0, 3).map((t, i) => `${i + 1}. ${t}`).join("\n")}

## 메모
${entry.notes}
`;
  }

  private async upsertFile(
    owner: string,
    repo: string,
    token: string,
    path: string,
    content: string
  ): Promise<void> {
    const base64Content = Buffer.from(content).toString("base64");
    const headers = {
      Authorization: `token ${token}`,
      Accept: "application/vnd.github.v3+json",
    };

    // 기존 파일 SHA 조회 (업데이트 시 필요)
    let sha: string | undefined;
    try {
      const res = await axios.get(
        `https://api.github.com/repos/${owner}/${repo}/contents/${path}`,
        { headers }
      );
      sha = res.data.sha;
    } catch {
      // 새 파일이면 SHA 불필요
    }

    await axios.put(
      `https://api.github.com/repos/${owner}/${repo}/contents/${path}`,
      {
        message: `lore: ${path}`,
        content: base64Content,
        ...(sha ? { sha } : {}),
      },
      { headers }
    );
  }
}

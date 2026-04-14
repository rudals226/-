// VideoPipeline — 채널 헌법 단계별 파이프라인 조율
// 각 단계를 순서대로 실행하고 게이트키핑(중단/통과) 처리

import { BaseAgent } from "./BaseAgent";
import { BrainManager } from "../BrainManager";
import { LoreManager, LoreEntry } from "../LoreManager";
import { PipelineResult, VideoType, StreamCallback } from "../types";

export type StepCallback = (step: string, status: "running" | "done" | "failed", data?: string) => void;

export class VideoPipeline extends BaseAgent {
  private brain: BrainManager;
  private lore: LoreManager;

  constructor(extensionPath: string) {
    super(extensionPath);
    this.brain = new BrainManager();
    this.lore = new LoreManager();
  }

  async run(
    topic: string,
    videoType: VideoType,
    onStep: StepCallback,
    onStream?: StreamCallback
  ): Promise<PipelineResult> {
    const result: PipelineResult = {};

    // Brain 로드
    onStep("brain", "running");
    const brainContext = await this.brain.loadBrain();
    onStep("brain", "done", "Second Brain 로드 완료");

    // [단계 0] 타겟 설정
    onStep("targeting", "running");
    const targetRaw = await this.callAgent("basic", "stage_0_targeting.md",
      `주제: ${topic}\n영상 유형: ${videoType}`,
      { BRAIN_CONTEXT: brainContext }
    );
    const target = this.parseJson(targetRaw);
    result.target = `${target?.name ?? "일반 시청자"} — ${target?.tone ?? ""}`;
    onStep("targeting", "done", result.target);

    // [단계 0.5] 안전 검토
    onStep("safety", "running");
    const safetyRaw = await this.callAgent("standard", "stage_0_5_safety.md",
      `주제: ${topic}\n영상 유형: ${videoType}`
    );
    const safety = this.parseJson(safetyRaw);
    result.safetyPassed = safety?.passed !== false;
    result.safetyReason = safety?.reason ?? "";
    if (!result.safetyPassed) {
      onStep("safety", "failed", `🔴 중단: ${result.safetyReason}`);
      return result;
    }
    onStep("safety", "done", `🟢 ${safety?.grade ?? "green"}`);

    // [단계 1] 매력도 필터
    onStep("filter", "running");
    const filterRaw = await this.callAgent("basic", "stage_1_filter.md",
      `주제: ${topic}`,
      { TARGET_INFO: result.target }
    );
    const filter = this.parseJson(filterRaw);
    result.filterScore = filter?.score ?? 0;
    result.filterPassed = (filter?.score ?? 0) >= 9.5;
    if (!result.filterPassed) {
      onStep("filter", "failed", `❌ ${result.filterScore}/10 — ${filter?.reason ?? ""}`);
      return result;
    }
    onStep("filter", "done", `🏆 ${result.filterScore}/10`);

    // [단계 2-1] 심층 조사
    onStep("research", "running", "심층 조사 중...");
    result.research = await this.callAgent("critical", "stage_2a_research.md",
      `주제: ${topic}\n영상 유형: ${videoType}`,
      { TARGET_INFO: result.target },
      onStream
    );
    onStep("research", "done");

    // [단계 2-2] 바이럴 제목
    onStep("titles", "running");
    const titlesRaw = await this.callAgent("critical", "stage_2b_titles.md",
      `주제: ${topic}\n조사 내용 요약:\n${result.research?.slice(0, 500) ?? ""}`,
      { TARGET_INFO: result.target }
    );
    const titlesData = this.parseJson(titlesRaw);
    result.titles = titlesData?.top10?.map((t: { title: string }) => t.title) ?? [];
    onStep("titles", "done", `제목 ${result.titles?.length ?? 0}개 생성`);

    // [단계 2-3] 기승전결 구조
    onStep("structure", "running");
    const structureRaw = await this.callAgent("standard", "stage_2c_structure.md",
      `주제: ${topic}`,
      { TARGET_INFO: result.target }
    );
    const structureData = this.parseJson(structureRaw);
    result.structure = `구조 ${structureData?.selected ?? "002"}: ${structureData?.reason ?? ""}`;
    onStep("structure", "done", result.structure);

    // [단계 2-4] 최종 대본
    onStep("script", "running", "대본 작성 중...");
    result.script = await this.callAgent("critical", "stage_2d_script.md",
      `주제: ${topic}`,
      {
        TARGET_INFO: result.target,
        STRUCTURE: result.structure,
        RESEARCH_SUMMARY: result.research?.slice(0, 1000) ?? "",
        BRAIN_CONTEXT: brainContext,
        VIDEO_TYPE: videoType,
      },
      onStream
    );
    onStep("script", "done");

    // [단계 3] 4대 변주
    onStep("variations", "running", "변주 대본 생성 중...");
    const variationsRaw = await this.callAgent("standard", "stage_3_variations.md",
      `주제: ${topic}`,
      { ORIGINAL_SCRIPT: result.script ?? "" }
    );
    result.variations = this.parseVariations(variationsRaw);
    onStep("variations", "done");

    // 이미지 프롬프트
    onStep("image", "running");
    result.imagePrompts = await this.callAgent("basic", "stage_0_targeting.md",
      `다음 대본의 각 씬에 맞는 이미지 생성 프롬프트를 작성해주세요:\n${result.script?.slice(0, 500) ?? ""}`,
      { BRAIN_CONTEXT: "" }
    );
    onStep("image", "done");

    // 자막 (.srt)
    onStep("subtitles", "running");
    result.subtitles = this.generateSrt(result.script ?? "");
    onStep("subtitles", "done");

    // Lore 기록
    const loreEntry: LoreEntry = {
      date: new Date().toISOString().split("T")[0],
      topic,
      videoType,
      target: result.target,
      filterScore: result.filterScore ?? 0,
      titles: result.titles ?? [],
      structureUsed: result.structure ?? "",
      notes: "자동 기록",
    };
    await this.lore.save(loreEntry);

    return result;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private parseJson(raw: string): any {
    try {
      const match = raw.match(/```json\n?([\s\S]*?)\n?```/) ??
                    raw.match(/(\{[\s\S]*\})/);
      return match ? JSON.parse(match[1]) : JSON.parse(raw);
    } catch {
      return null;
    }
  }

  private parseVariations(raw: string): PipelineResult["variations"] {
    const sections = raw.split(/##\s*변주\s*[A-D]:/);
    return {
      greed: sections[1]?.trim() ?? "",
      instinct: sections[2]?.trim() ?? "",
      emotion: sections[3]?.trim() ?? "",
      anger: sections[4]?.trim() ?? "",
    };
  }

  private generateSrt(script: string): string {
    const lines = script.split("\n").filter((l) => l.trim());
    let srt = "";
    let index = 1;
    let seconds = 0;

    for (const line of lines) {
      if (!line.trim()) continue;
      const duration = Math.max(2, Math.ceil(line.length / 15));
      const start = this.toSrtTime(seconds);
      const end = this.toSrtTime(seconds + duration);
      srt += `${index}\n${start} --> ${end}\n${line}\n\n`;
      index++;
      seconds += duration;
    }
    return srt;
  }

  private toSrtTime(s: number): string {
    const h = Math.floor(s / 3600).toString().padStart(2, "0");
    const m = Math.floor((s % 3600) / 60).toString().padStart(2, "0");
    const sec = (s % 60).toString().padStart(2, "0");
    return `${h}:${m}:${sec},000`;
  }
}

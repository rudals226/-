// 공유 타입 정의 — 모든 에이전트와 파일에서 사용

export type Tier = "critical" | "standard" | "basic";
export type Provider = "claude" | "gemini" | "local";
export type VideoType = "youtube" | "shorts";

export interface AgentConfig {
  tier: Tier;
}

export interface RoutingConfig {
  critical: string;
  standard: string;
  basic: string;
}

export interface ProvidersConfig {
  claude: { apiKey: string };
  gemini: { apiKey: string };
  local: { baseUrl: string };
}

export interface BrainConfig {
  repo: string;
  githubToken: string;
}

export interface AppConfig {
  brain: BrainConfig;
  routing: RoutingConfig;
  agents: Record<string, AgentConfig>;
  providers: ProvidersConfig;
}

// 파이프라인 단계별 결과
export interface PipelineResult {
  target?: string;        // [단계 0] 타겟 페르소나
  safetyPassed?: boolean; // [단계 0.5] 안전 검토
  safetyReason?: string;
  filterScore?: number;   // [단계 1] 매력도 점수
  filterPassed?: boolean;
  research?: string;      // [단계 2-1] 심층 조사
  titles?: string[];      // [단계 2-2] 바이럴 제목 30개
  structure?: string;     // [단계 2-3] 기승전결 구조
  script?: string;        // [단계 2-4] 최종 대본
  variations?: {          // [단계 3] 4대 변주
    greed: string;
    instinct: string;
    emotion: string;
    anger: string;
  };
  imagePrompts?: string;  // 이미지 프롬프트
  subtitles?: string;     // .srt 자막
}

// AI 응답 스트림 콜백
export type StreamCallback = (chunk: string) => void;

// 메시지 (채팅용)
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

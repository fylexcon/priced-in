export type DemoVideo = { provider: "YouTube" | "Loom" | "X"; embedUrl: string | null; watchUrl: string };
export declare function parseDemoVideo(raw: unknown): DemoVideo | null;
export declare function demoVideo(codeValue: string | null | undefined, env?: Record<string, string | undefined>): DemoVideo | null;

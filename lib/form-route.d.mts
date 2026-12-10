import type { FormHandler } from "./feedback.mjs";

export declare function enabledResponse(enabled: boolean): Response;
export declare function handleFormPost(
  request: Request,
  endpoint: "feedback" | "subscribe",
  handler: FormHandler,
): Promise<Response>;

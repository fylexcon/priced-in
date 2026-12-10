import { createRateLimiter, handleSubscribe, subscribeConfig } from "@/lib/feedback.mjs";
import { enabledResponse, handleFormPost } from "@/lib/form-route";

// Server-only: RESEND_API_KEY and RESEND_AUDIENCE_ID are read here and never reach the browser.
const allow = createRateLimiter();

export async function GET() {
  return enabledResponse(subscribeConfig().enabled);
}

export async function POST(request: Request) {
  return handleFormPost(request, (body, deps) => handleSubscribe(body, deps), allow);
}

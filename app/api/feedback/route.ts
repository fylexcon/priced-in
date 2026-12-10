import { createRateLimiter, feedbackConfig, handleFeedback } from "@/lib/feedback.mjs";
import { enabledResponse, handleFormPost } from "@/lib/form-route";

// Server-only: RESEND_API_KEY, FEEDBACK_TO_EMAIL, FEEDBACK_FROM_EMAIL are read here and never reach the browser.
const allow = createRateLimiter();

/** Lets the widget show "opens soon" instead of a form that can't send. */
export async function GET() {
  return enabledResponse(feedbackConfig().enabled);
}

export async function POST(request: Request) {
  return handleFormPost(request, (body, deps) => handleFeedback(body, deps), allow);
}

import { feedbackConfig, handleFeedback } from "@/lib/feedback.mjs";
import { enabledResponse, handleFormPost } from "@/lib/form-route.mjs";

// Server-only: RESEND_API_KEY, FEEDBACK_TO_EMAIL, FEEDBACK_FROM_EMAIL are read here and never reach the browser.

/** Lets the widget show "opens soon" instead of a form that can't send. */
export async function GET() {
  return enabledResponse(feedbackConfig().enabled);
}

export async function POST(request: Request) {
  return handleFormPost(request, "feedback", handleFeedback);
}

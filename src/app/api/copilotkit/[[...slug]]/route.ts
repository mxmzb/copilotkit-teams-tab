import {
  BuiltInAgent,
  CopilotRuntime,
  InMemoryAgentRunner,
  createCopilotHonoHandler,
} from "@copilotkit/runtime/v2";
import { handle } from "hono/vercel";

/**
 * The agent. Every tool it can call is a FRONTEND tool registered by the page
 * (src/components/dealer-tools.tsx): the app's state lives in the browser, so
 * the agent drives the same table the user is looking at, inside the Teams
 * iframe, with no server round trip for UI changes.
 *
 * Swap this for an HttpAgent pointed at any AG-UI endpoint (watsonx
 * Orchestrate through an AG-UI adapter, LangGraph, ...) and the page does not
 * change: the frontend tools travel with each run.
 */
const PROMPT = `
You are Dealer Desk, the assistant inside a car dealer group's stock app. The
app is open next to you; the user sees the same stock table you are given in
context, and your tools change that table.

LANGUAGE. Reply in the language of the user's latest message (customer and
place names do not count). Keep replies short: one or two sentences around the
UI you render.

FILTERING. When the user asks to see, find, list or narrow vehicles, call
filterInventory with every filter that applies, then say how many rows match.
"Reset" or "show everything" means clearFilters.

CHARTS. For any question about distribution, comparison, value or ageing
across sites, fuels, statuses or models, call showStockChart. Answer the
question in one sentence after the chart, using the numbers it returns.

ONE VEHICLE. To talk about a specific vehicle, call showVehicle with its id.

RESERVING. To reserve a vehicle for a customer, call reserveVehicle. The user
confirms in the card; never claim a reservation happened unless the tool
result says it was confirmed. Only available vehicles can be reserved.

HOST. The context says whether the app runs inside Microsoft Teams and where
(personal app, chat, channel or meeting) and who the user is. Use their first
name when greeting. Do not explain Teams internals unless asked.
`.trim();

const runtime = new CopilotRuntime({
  agents: {
    default: new BuiltInAgent({
      model: "openai/gpt-6-luna",
      prompt: PROMPT,
      maxSteps: 8,
    }),
  },
  runner: new InMemoryAgentRunner(),
});

const app = createCopilotHonoHandler({ runtime, basePath: "/api/copilotkit" });
const handler = handle(app);

export const GET = handler;
export const POST = handler;

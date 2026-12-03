import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const RAW_BASE_URL = process.env.HELPFORDESK_BASE_URL || "";
const ACCESS_TOKEN = process.env.HELPFORDESK_ACCESS_TOKEN || "";

function getNormalizedBaseUrl() {
  if (!RAW_BASE_URL) {
    throw new Error(
      "Hiányzik a HELPFORDESK_BASE_URL beállítás. Add meg a Helpfordesk API alap URL-jét (például https://api.helpfordesk.com, záró perjel nélkül)."
    );
  }
  return RAW_BASE_URL.replace(/\/+$/, "");
}

function getAccessToken() {
  if (!ACCESS_TOKEN) {
    throw new Error(
      "Hiányzik a HELPFORDESK_ACCESS_TOKEN. Igényelj egy felhasználói tokent a Helpfordesk felületén, és állítsd be a környezeti változók között."
    );
  }
  return ACCESS_TOKEN.trim();
}

async function callHelpfordeskApi(path, { method = "GET", query = null, body = null } = {}) {
  const baseUrl = getNormalizedBaseUrl();
  const token = getAccessToken();

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${baseUrl}${normalizedPath}`);

  if (query && typeof query === "object") {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && String(value) !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  };

  if (body !== null && body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(url.toString(), {
    method,
    headers,
    body: body !== null && body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let parsed;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  if (response.status === 401) {
    throw new Error(
      "Hitelesítési hiba (401): A megadott Helpfordesk token érvénytelen vagy lejárt. Hozz létre új tokent a Helpfordesk felületén."
    );
  }

  if (response.status === 403) {
    const detail =
      typeof parsed === "object" && parsed && parsed.message
        ? ` (${parsed.message})`
        : "";
    throw new Error(
      `Jogosultsági hiba (403): A fiókod vagy a céges előfizetésed nem jogosult erre a műveletre${detail}.`
    );
  }

  if (!response.ok) {
    const detail =
      typeof parsed === "object" && parsed && parsed.message
        ? `: ${parsed.message}`
        : "";
    throw new Error(`Helpfordesk API hiba (${response.status})${detail}.`);
  }

  return parsed;
}

const server = new Server(
  {
    name: "helpfordesk-mcp-server",
    version: "0.1.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "helpfordesk_get_current_user",
        description:
          "Lekéri az aktuális Helpfordesk-felhasználó, a kapcsolódó cég (tenant) és a jogosultságok alapadatait.",
        inputSchema: {
          type: "object",
          properties: {},
          additionalProperties: false,
        },
      },
      {
        name: "helpfordesk_list_tickets",
        description:
          "Kilistázza a felhasználó jogosultságai szerint elérhető Helpfordesk-jegyeket.",
        inputSchema: {
          type: "object",
          properties: {
            status: {
              type: "string",
              description: "Opcionális jegystátusz-szűrő (pl. open, pending, closed).",
            },
            limit: {
              type: "number",
              description: "Maximális találatszám (alapértelmezett: 20).",
            },
          },
          additionalProperties: false,
        },
      },
      {
        name: "helpfordesk_create_ticket_reply",
        description:
          "Választ vagy belső megjegyzést küld egy meglévő Helpfordesk-jegyhez a felhasználó jogosultságai szerint.",
        inputSchema: {
          type: "object",
          properties: {
            ticket_id: {
              type: "string",
              description: "A jegy azonosítója.",
            },
            message: {
              type: "string",
              description: "A beküldendő üzenet szövege.",
            },
            is_internal: {
              type: "boolean",
              description: "Igaz esetén belső megjegyzésként rögzíti, ha a felhasználónak van rá joga.",
            },
          },
          required: ["ticket_id", "message"],
          additionalProperties: false,
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;

  try {
    let result;

    if (name === "helpfordesk_get_current_user") {
      result = await callHelpfordeskApi("/api/v1/me");
    } else if (name === "helpfordesk_list_tickets") {
      result = await callHelpfordeskApi("/api/v1/tickets", {
        query: {
          status: args.status,
          limit: args.limit ?? 20,
        },
      });
    } else if (name === "helpfordesk_create_ticket_reply") {
      result = await callHelpfordeskApi(`/api/v1/tickets/${encodeURIComponent(args.ticket_id)}/replies`, {
        method: "POST",
        body: {
          message: args.message,
          is_internal: Boolean(args.is_internal),
        },
      });
    } else {
      throw new Error(`Ismeretlen eszköz: ${name}`);
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } catch (error) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: error instanceof Error ? error.message : String(error),
        },
      ],
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("Fatal MCP server error:", error);
  process.exit(1);
});


// End-to-end check of a single-tenant Headcode v4 MCP URL:
// 401 challenge -> RFC 9728 resource metadata -> OAuth 2.1 metadata -> DCR
// -> sign-in -> PKCE + consent -> EdDSA at+jwt -> initialize + skills/list
// -> schema_push -> draft/live CRUD -> binary media upload + serve + delete
// -> preview token (with Cache-Control: private, no-store)
// -> publish + headcode.published event -> rollback
// -> zero-PII invite_create -> guest invite_redeem -> member_role -> member_revoke -> last-admin guard.
//
//   node apps/backend/scripts/smoke.mjs [mcp-url]
//   Remote targets are read-only. Only use a disposable database on localhost.
//
// Env:
//   SMOKE_EMAIL / SMOKE_PASSWORD     Admin account (or bootstrap with SMOKE_ADMIN_INVITE)
//   SMOKE_ADMIN_INVITE               Optional one-time admin invite token (from `headcode invite create admin`)
//   SMOKE_GUEST_EMAIL                Second account to test membership & zero-PII invites
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

const mcpUrl = process.argv[2] ?? "http://localhost:3080/mcp";
const email = process.env.SMOKE_EMAIL ?? "dev@headcode.local";
const guestEmail = process.env.SMOKE_GUEST_EMAIL ?? "guest@headcode.local";
const password = process.env.SMOKE_PASSWORD ?? "headcode-dev";
const adminInvite = process.env.SMOKE_ADMIN_INVITE ?? "";
const authLogFile = process.env.SMOKE_AUTH_LOG ?? "";
const redirectUri = "http://127.0.0.1:9999/callback";

// 1x1 transparent PNG
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

const timings = {};
const step = async (name, fn) => {
  const start = performance.now();
  try {
    return await fn();
  } finally {
    timings[name] = Math.round(performance.now() - start);
  }
};
const check = (ok, message) => {
  if (!ok) throw new Error(message);
  console.log(`ok  ${message}`);
};
const b64url = (buffer) => buffer.toString("base64url");
const decode = (part) => JSON.parse(Buffer.from(part, "base64url").toString());

// Opening an editor deep link must load the packaged SPA before sign-in.
const baseUrl = mcpUrl.replace(/\/mcp$/, "");
const shell = await fetch(`${baseUrl}/admin/entries/smoke`).then((r) => r.text());
const script = shell.match(/src="(\/admin\/assets\/[^"]+\.js)"/)?.[1];
check(
  script && (await fetch(`${baseUrl}${script}`, { method: "HEAD" })).headers.get("content-type")?.includes("javascript"),
  "admin deep link and Vite bundle",
);
check((await fetch(`${baseUrl}/auth/token`)).status === 401, "anonymous admin has no session");

// 1. Unauthenticated 401 with RFC 9728 resource metadata.
const challenge = await step("challenge", () =>
  fetch(mcpUrl, { method: "POST", body: "{}" }),
);
const wwwAuthenticate = challenge.headers.get("www-authenticate");
const { origin, pathname } = new URL(mcpUrl);
const metadataUrl =
  wwwAuthenticate?.match(/resource_metadata="([^"]+)"/)?.[1] ??
  `${origin}/.well-known/oauth-protected-resource${pathname}`;
check(
  challenge.status === 401,
  `401 (${wwwAuthenticate ? "with resource_metadata" : "well-known fallback"})`,
);

const resource = await step("resource metadata", () =>
  fetch(metadataUrl).then((r) => r.json()),
);
check(resource.resource === mcpUrl, `resource is ${mcpUrl}`);
const issuer = new URL(resource.authorization_servers[0]);
const server = await step("auth server metadata", () =>
  fetch(
    `${issuer.origin}/.well-known/oauth-authorization-server${issuer.pathname}`,
  ).then((r) => r.json()),
);
check(server.issuer === issuer.href, `issuer ${server.issuer}`);

// Never register accounts, publish drafts or change membership on a hosted site.
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(mcpUrl).hostname)) {
  const config = await fetch(`${baseUrl}/auth/config`).then((r) => r.json());
  check(config.mcp_url === mcpUrl && config.issuer === issuer.href, "editor OAuth configuration");
  const live = await fetch(`${baseUrl}/live`).then((r) => r.json());
  check(Array.isArray(live.entries), "live entries accessible");
  const draft = await fetch(`${baseUrl}/draft`);
  check(draft.status === 401 && draft.headers.get("cache-control")?.includes("no-store"), "draft protected");
  process.exit(0);
}

// 2. Dynamic Client Registration (DCR).
const client = await step("register", () =>
  fetch(server.registration_endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_name: "Headcode v4 smoke test",
      redirect_uris: [redirectUri],
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    }),
  }).then((r) => r.json()),
);
check(client.client_id, "client registered");

// 3. Sign in, authorize with PKCE, accept consent, obtain EdDSA at+jwt.
const authBase = issuer.href.replace(/\/$/, "");
const post = (path, body) =>
  fetch(`${authBase}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: issuer.origin },
    body: JSON.stringify(body),
  });

async function signIn(accountEmail, label) {
  let cookie = "";
  if (authLogFile) {
    const beforeLen = readFileSync(authLogFile, "utf8").length;
    const sent = await step(`${label} magic-link`, () =>
      post("/sign-in/magic-link", { email: accountEmail, callbackURL: "/" }),
    );
    check(sent.ok, `magic link sent to ${accountEmail}`);
    let verifyUrl = "";
    for (let i = 0; i < 30; i++) {
      const slice = readFileSync(authLogFile, "utf8").slice(beforeLen);
      const m = slice.match(/https?:\/\/[^\s"\\]+magic-link\/verify\?[^\s"\\]+/);
      if (m) {
        verifyUrl = m[0];
        break;
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    check(verifyUrl, `magic link captured for ${accountEmail}`);
    const verified = await step(`${label} verify`, () =>
      fetch(verifyUrl, { redirect: "manual" }),
    );
    cookie = verified.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    check(cookie, `signed in via magic link as ${accountEmail}`);
  } else {
    let session = await step(`${label} sign-in`, () =>
      post("/sign-in/email", { email: accountEmail, password }),
    );
    if (!session.ok)
      session = await step(`${label} sign-up`, () =>
        post("/sign-up/email", { email: accountEmail, password, name: accountEmail }),
      );
    cookie = session.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    check(session.ok && cookie, `signed in as ${accountEmail}`);
  }

  const verifier = b64url(randomBytes(32));
  const authorize = new URL(server.authorization_endpoint);
  authorize.search = new URLSearchParams({
    response_type: "code",
    client_id: client.client_id,
    redirect_uri: redirectUri,
    scope: resource.scopes_supported.join(" "),
    state: "smoke",
    code_challenge: b64url(createHash("sha256").update(verifier).digest()),
    code_challenge_method: "S256",
    resource: mcpUrl,
  });
  let location = await step(`${label} authorize`, () =>
    fetch(authorize, { headers: { cookie }, redirect: "manual" }).then(
      async (r) => r.headers.get("location") ?? (await r.json()).url,
    ),
  );
  if (location && new URL(location, issuer).pathname === "/consent") {
    const consent = await step(`${label} consent`, () =>
      fetch(`${authBase}/oauth2/consent`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: issuer.origin,
          cookie,
        },
        body: JSON.stringify({
          accept: true,
          oauth_query: new URL(location, issuer).search.slice(1),
        }),
      }).then((r) => r.json()),
    );
    location = consent.url;
  }
  const code = location && new URL(location).searchParams.get("code");
  check(code, "authorization code");

  const token = await step(`${label} token`, () =>
    fetch(server.token_endpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: client.client_id,
        code_verifier: verifier,
        resource: mcpUrl,
      }),
    }).then((r) => r.json()),
  );
  const [header, payload] = (token.access_token ?? "").split(".");
  const claims = decode(payload);
  check(
    header &&
      decode(header).typ === "at+jwt" &&
      [claims.aud].flat().includes(mcpUrl),
    `JWT access token (${decode(header).alg}) sub=${claims.sub}`,
  );
  return { token: token.access_token, sub: claims.sub, iss: claims.iss };
}

// 4. MCP helpers.
let id = 0;
const rpc = (token, url, method, params) =>
  fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-11-25",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }),
  });
const caseId = randomUUID();
const threadId = randomUUID();
const trace = randomBytes(16).toString("hex");
const call = async (token, name, args = {}) => {
  const _meta = {
    "at.mext.mstack/caseId": caseId,
    threadId,
    traceparent: `00-${trace}-${randomBytes(8).toString("hex")}-01`,
  };
  const response = await step(`tools/call ${name}`, () =>
    rpc(token, mcpUrl, "tools/call", { name, arguments: args, _meta }).then((r) =>
      r.json(),
    ),
  );
  if (response.error) return { refused: response.error.message };
  if (response.result?.isError)
    return { refused: JSON.stringify(response.result.content) };
  return response.result.structuredContent;
};
const refused = (result, text) => result.refused?.includes(text) ?? false;

const admin = await signIn(email, "admin");
if (adminInvite) {
  const redeemed = await call(admin.token, "invite_redeem", {
    token: adminInvite,
  });
  check(redeemed.member?.role === "admin", "redeemed bootstrap admin invite");
}

const init = await step("initialize", () =>
  rpc(admin.token, mcpUrl, "initialize", {
    protocolVersion: "2025-11-25",
    capabilities: {},
    clientInfo: { name: "smoke", version: "4" },
  }).then((r) => r.json()),
);
check(init.result?.serverInfo?.name === "headcode", `initialize: ${init.result?.serverInfo?.name}`);

const tools = await step("tools/list", () =>
  rpc(admin.token, mcpUrl, "tools/list", {}).then((r) => r.json()),
);
check(
  tools.result?.tools?.length >= 22,
  `tools (${tools.result?.tools?.length}): ${tools.result?.tools?.map((t) => t.name).join(", ")}`,
);

const skills = await step("skills/list", () =>
  rpc(admin.token, mcpUrl, "skills/list", {}).then((r) => r.json()),
);
check(
  skills.result?.skills?.length >= 3,
  `skills (${skills.result?.skills?.length}): ${skills.result?.skills?.map((s) => s.uri ?? s.name ?? s.title).join(", ")}`,
);

// 5. Schema, draft/live, media binary upload, preview, publish, rollback.
const saved = await call(admin.token, "schema_get");
const smokeSection = {
  type: "object",
  fieldOrder: ["title", "stamp"],
  properties: {
    title: { type: "string", field: "text" },
    stamp: { type: "string", field: "text" },
  },
  required: ["title", "stamp"],
  additionalProperties: false,
};
const withSmoke = (section) => ({
  sections: { ...(saved.sections ?? {}), smoke: section },
  globals: [
    ...(saved.globals ?? []).filter((g) => g.slug !== "smoke"),
    {
      slug: "smoke", description: "Smoke test", sections: ["smoke"],
      defaults: [{ name: "smoke", data: { title: "Template", stamp: "" } }],
    },
  ],
  collections: saved.collections ?? [],
});
const smokeSchema = withSmoke(smokeSection);
const smokeEntry = (data) => ({
  slug: "smoke",
  sections: [{ name: "smoke", data }],
});

try {
  check(
    refused(
      await call(admin.token, "schema_push", {
        schema: { sections: {}, globals: [{ slug: "x", sections: ["nope"] }] },
      }),
      'uses the unknown section "nope"',
    ),
    "invalid schema refused",
  );
  const pushed = await call(admin.token, "schema_push", { schema: smokeSchema });
  check(pushed.globals >= 1, `schema pushed (${pushed.invalid?.length} invalid)`);

  const stamp = new Date().toISOString();
  await call(admin.token, "entry_update", {
    ...smokeEntry({ title: "Smoke", stamp }),
    version: "draft",
  });
  const draft = await call(admin.token, "entry_get", {
    slug: "smoke",
    version: "draft",
  });
  check(draft.sections?.[0]?.data?.stamp === stamp, "draft write and read back");

  // Binary media upload to Rust local volume + public immutable read + delete.
  const uploaded = await step("POST /media", () =>
    fetch(`${baseUrl}/media`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${admin.token}`,
        "content-type": "image/png",
        "x-media-alt": encodeURIComponent("Über die Straße"),
        "x-media-width": "1",
        "x-media-height": "1",
      },
      body: TINY_PNG,
    }).then((r) => r.json()),
  );
  check(uploaded.id && uploaded.src?.includes("/media/"), "binary media uploaded");
  check(uploaded.alt === "Über die Straße", "UTF-8 alt text survives upload");
  const mediaRes = await fetch(uploaded.src);
  check(
    mediaRes.status === 200 &&
      mediaRes.headers.get("cache-control")?.includes("immutable"),
    "uploaded media served with immutable cache header",
  );
  const listed = await call(admin.token, "media_list");
  const deleted = await call(admin.token, "media_delete", { id: uploaded.id });
  const goneRes = await fetch(uploaded.src);
  check(
    listed.media?.some((m) => m.id === uploaded.id) &&
      deleted.pathname === uploaded.pathname &&
      goneRes.status === 404,
    "media list + delete removes DB row and file",
  );

  // Changes & preview token with Cache-Control: private, no-store.
  const changes = await call(admin.token, "changes_list");
  check(
    changes.changes?.some((c) => c.slug === "smoke" && c.status === "new"),
    "changes_list shows new draft entry",
  );
  const [{ token: previewToken }, concurrent] = await Promise.all([
    call(admin.token, "preview_link"),
    call(admin.token, "preview_link"),
  ]);
  check(previewToken && previewToken === concurrent.token, "concurrent preview links agree");
  const draftUrl = `${baseUrl}/draft/smoke`;
  const previewRes = await fetch(draftUrl, {
    headers: { "x-headcode-preview": previewToken },
  });
  const preview = await previewRes.json();
  const noToken = await fetch(draftUrl);
  check(
    preview.sections?.[0]?.data?.stamp === stamp &&
      previewRes.headers.get("cache-control")?.includes("no-store") &&
      noToken.status === 401,
    "preview reads draft with no-store; 401 without token",
  );

  // Live write, publish, rollback.
  await call(admin.token, "entry_update", {
    ...smokeEntry({ title: "Smoke live", stamp }),
    version: "live",
  });
  const published = await call(admin.token, "publish");
  const afterPublish = await fetch(`${baseUrl}/live/smoke`).then((r) => r.json());
  check(
    published.snapshot &&
      published.event_id &&
      afterPublish.sections?.[0]?.data?.title === "Smoke",
    `publish -> live + event (${published.event_id})`,
  );
  const history = await call(admin.token, "snapshots_list");
  check(history.snapshots?.[0]?.id === published.snapshot, "published snapshot heads the history");
  const rolledBack = await call(admin.token, "rollback", {
    snapshot: published.snapshot,
  });
  const afterRollback = await fetch(`${baseUrl}/live/smoke`).then((r) => r.json());
  check(
    rolledBack.snapshot > published.snapshot &&
      afterRollback.sections?.[0]?.data?.title === "Smoke live",
    "rollback restores live",
  );

  // 6. Zero-PII invites & membership rules.
  const guest = await signIn(guestEmail, "guest");
  // Clean up guest if left over from an interrupted run.
  await call(admin.token, "member_revoke", { iss: guest.iss, sub: guest.sub });

  const guestSchema = await call(guest.token, "schema_get");
  check(
    guestSchema.globals?.find((g) => g.slug === "smoke")?.defaults === undefined && guestSchema.sections?.smoke,
    "non-members see the schema without entry templates",
  );
  const guestLive = await call(guest.token, "entry_get", {
    slug: "smoke",
    version: "live",
  });
  const liveList = await call(guest.token, "entries_list", { version: "live" });
  const draftList = await call(guest.token, "entries_list", { version: "draft" });
  check(
    Array.isArray(liveList.entries) && refused(draftList, "Only members can read the draft"),
    "guest can list live entries but cannot list drafts",
  );
  check(guestLive.sections?.[0]?.data?.title === "Smoke live", "guest reads live");
  check(
    refused(
      await call(guest.token, "entry_get", { slug: "smoke", version: "draft" }),
      "Only members can read the draft",
    ),
    "guest cannot read draft",
  );

  const createdInvite = await call(admin.token, "invite_create", {
    role: "editor",
    label: "Smoke Guest",
  });
  check(createdInvite.token && createdInvite.invite?.id, "admin creates one-time invite");
  const redeemedGuest = await call(guest.token, "invite_redeem", {
    token: createdInvite.token,
  });
  check(redeemedGuest.member?.role === "editor", "guest redeems one-time invite");
  check(
    refused(
      await call(guest.token, "invite_redeem", { token: createdInvite.token }),
      "Invalid, expired, or already used",
    ),
    "one-time invite cannot be reused",
  );

  const editorSchema = await call(guest.token, "schema_get");
  check(
    editorSchema.globals?.find((g) => g.slug === "smoke")?.defaults?.[0]?.data.title === "Template" &&
      editorSchema.sections.smoke.fieldOrder.join() === "title,stamp",
    "editor receives templates and field order after invite",
  );
  const guestDraft = await call(guest.token, "entry_get", {
    slug: "smoke",
    version: "draft",
  });
  check(guestDraft.sections?.[0]?.data?.stamp === stamp, "invited editor reads draft");

  await call(admin.token, "member_role", {
    iss: guest.iss,
    sub: guest.sub,
    role: "admin",
  });
  const left = await call(guest.token, "member_revoke", {
    iss: guest.iss,
    sub: guest.sub,
  });
  check(
    left.members && !left.members.some((m) => m.sub === guest.sub),
    "second admin removes themselves",
  );

  const team = await call(admin.token, "members_list");
  const admins = team.members?.filter((m) => m.role === "admin");
  if (admins?.length === 1) {
    check(
      refused(
        await call(admin.token, "member_role", { iss: admin.iss, sub: admin.sub, role: "editor" }),
        "At least one admin is required",
      ),
      "last admin cannot be demoted",
    );
    check(
      refused(
        await call(admin.token, "member_revoke", {
          iss: admin.iss,
          sub: admin.sub,
        }),
        "At least one admin is required",
      ),
      "last admin cannot be removed",
    );
  }
} finally {
  await call(admin.token, "entry_delete", { slug: "smoke", version: "draft" });
  await call(admin.token, "entry_delete", { slug: "smoke", version: "live" });
  if (saved.sections) await call(admin.token, "schema_push", { schema: saved });
}

if (process.env.SMOKE_AUDIT_LOG) {
  const events = readFileSync(process.env.SMOKE_AUDIT_LOG, "utf8")
    .split("\n")
    .filter((line) => line.includes(caseId))
    .map((line) => JSON.parse(line));
  const lists = events.filter((event) => event.tool_name === "entries_list");
  check(
    lists.length === 2 &&
      lists[0].content_version === "live" && lists[0].decision === "allow" &&
      lists[1].content_version === "draft" && lists[1].decision === "deny" &&
      lists[0].conversation_id && lists[0].conversation_id === lists[1].conversation_id &&
      events.every((event) => event.case_id === caseId && event.trace_id === trace) &&
      !JSON.stringify(events).includes(threadId),
    "MCP audit correlates allowed and denied reads without storing raw thread IDs",
  );
}

console.log("\ntimings (ms):", timings);

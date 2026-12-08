//! Zero-PII structured MCP tool audit log (`target: "mstack::audit"`) and explicit role guard.
//! Emits one flat JSON line per tool call to `stdout` (zero Turso write-lock, zero extra RAM).
//! Ship via Vector to OpenObserve (DataFusion/Parquet) or any SIEM without touching app code.
//! Never logs emails, names, or raw argument payloads — only `(iss, sub, role, client_id)` and
//! optional non-PII `target_id` + SHA-256 `args_hash`.

use std::{fmt::Write as _, future::Future, time::Instant};

use chrono::{SecondsFormat, Utc};
use http::request::Parts;
use rmcp::{ErrorData, model::ErrorCode};
use serde::Serialize;
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::kit::auth::Caller;

const TRACEPARENT_HEADER: &str = "traceparent";

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum AccessKind {
    Read,
    Write,
    Admin,
}

impl AccessKind {
    pub fn as_str(self) -> &'static str {
        match self {
            AccessKind::Read => "read",
            AccessKind::Write => "write",
            AccessKind::Admin => "admin",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Decision {
    Allow,
    Deny,
}

impl Decision {
    pub fn as_str(self) -> &'static str {
        match self {
            Decision::Allow => "allow",
            Decision::Deny => "deny",
        }
    }
}

#[allow(dead_code)]
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ApprovalMode {
    #[default]
    None,
    Elicitation,
    HubApproval,
}

impl ApprovalMode {
    pub fn as_str(self) -> &'static str {
        match self {
            ApprovalMode::None => "none",
            ApprovalMode::Elicitation => "elicitation",
            ApprovalMode::HubApproval => "hub_approval",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum OutcomeStatus {
    Ok,
    Refused,
    Error,
}

impl OutcomeStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            OutcomeStatus::Ok => "ok",
            OutcomeStatus::Refused => "refused",
            OutcomeStatus::Error => "error",
        }
    }
}

/// Zero-PII audit record aligned with OTel / OCSF API activity semantics.
#[derive(Clone, Debug, Serialize)]
pub struct AuditEvent {
    pub event_id: String,
    pub timestamp: String,
    pub event_type: &'static str,
    pub trace_id: String,
    pub actor_iss: String,
    pub actor_sub: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub actor_role: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub client_id: Option<String>,
    pub service: &'static str,
    pub tool_name: &'static str,
    pub access_kind: AccessKind,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub args_hash: Option<String>,
    pub decision: Decision,
    pub approval_mode: ApprovalMode,
    pub status: OutcomeStatus,
    pub duration_ms: u64,
}

/// Extracts the 32-hex trace ID from a W3C `traceparent` header, or generates a fresh one.
pub fn trace_id_from_parts(parts: &Parts) -> String {
    parts
        .headers
        .get(TRACEPARENT_HEADER)
        .and_then(|v| v.to_str().ok())
        .and_then(parse_traceparent)
        .unwrap_or_else(|| Uuid::new_v4().simple().to_string())
}

fn parse_traceparent(header: &str) -> Option<String> {
    let mut segments = header.trim().split('-');
    let version = segments.next()?;
    let trace_id = segments.next()?;
    let parent_id = segments.next()?;
    let flags = segments.next()?;
    if segments.next().is_some() {
        return None;
    }
    if version.len() != 2
        || version.eq_ignore_ascii_case("ff")
        || !version.bytes().all(|b| b.is_ascii_hexdigit())
    {
        return None;
    }
    if trace_id.len() != 32
        || !trace_id.bytes().all(|b| b.is_ascii_hexdigit())
        || trace_id.bytes().all(|b| b == b'0')
    {
        return None;
    }
    if parent_id.len() != 16
        || !parent_id.bytes().all(|b| b.is_ascii_hexdigit())
        || parent_id.bytes().all(|b| b == b'0')
    {
        return None;
    }
    if flags.len() != 2 || !flags.bytes().all(|b| b.is_ascii_hexdigit()) {
        return None;
    }
    Some(trace_id.to_ascii_lowercase())
}

/// Computes a deterministic `sha256:<hex>` digest over canonical key-sorted JSON arguments.
/// Provides tamper-evident input fingerprinting without logging PII or secrets.
pub fn args_hash<T: Serialize>(args: &T) -> Option<String> {
    let canonical = serde_json::to_value(args).ok()?;
    let bytes = serde_json::to_vec(&canonical).ok()?;
    let digest = Sha256::digest(&bytes);
    let mut out = String::with_capacity(7 + digest.len() * 2);
    out.push_str("sha256:");
    for byte in digest {
        let _ = write!(&mut out, "{byte:02x}");
    }
    Some(out)
}

/// Emits an audit event to `stdout` via `tracing` under target `mstack::audit`.
pub fn emit(event: &AuditEvent) {
    tracing::info!(
        target: "mstack::audit",
        event_id = %event.event_id,
        event_type = %event.event_type,
        trace_id = %event.trace_id,
        actor_iss = %event.actor_iss,
        actor_sub = %event.actor_sub,
        actor_role = event.actor_role.as_deref(),
        client_id = event.client_id.as_deref(),
        service = %event.service,
        tool_name = %event.tool_name,
        access_kind = %event.access_kind.as_str(),
        target_id = event.target_id.as_deref(),
        args_hash = event.args_hash.as_deref(),
        decision = %event.decision.as_str(),
        approval_mode = %event.approval_mode.as_str(),
        status = %event.status.as_str(),
        duration_ms = event.duration_ms,
        "mcp audit"
    );
}

fn classify_error(err: &ErrorData) -> OutcomeStatus {
    match err.code {
        ErrorCode::INVALID_REQUEST
        | ErrorCode::INVALID_PARAMS
        | ErrorCode::RESOURCE_NOT_FOUND
        | ErrorCode::METHOD_NOT_FOUND => OutcomeStatus::Refused,
        _ => OutcomeStatus::Error,
    }
}

/// Convenience entry point for MCP tools: extracts the verified `Caller` and starts an
/// audited `ToolCall` in one step so the shortest path is always audited.
#[allow(dead_code)]
pub fn begin<'a>(
    service: &'static str,
    tool_name: &'static str,
    access_kind: AccessKind,
    parts: &'a Parts,
) -> Result<(&'a Caller, ToolCall), ErrorData> {
    let caller = crate::kit::auth::caller(parts)?;
    let call = ToolCall::new(service, tool_name, access_kind, caller, parts);
    Ok((caller, call))
}

/// Scoped MCP tool audit & authorization context.
pub struct ToolCall {
    service: &'static str,
    tool_name: &'static str,
    access_kind: AccessKind,
    trace_id: String,
    actor_iss: String,
    actor_sub: String,
    actor_role: Option<String>,
    client_id: Option<String>,
    target_id: Option<String>,
    args_hash: Option<String>,
    approval_mode: ApprovalMode,
    started_at: Instant,
}

impl ToolCall {
    pub fn new(
        service: &'static str,
        tool_name: &'static str,
        access_kind: AccessKind,
        caller: &Caller,
        parts: &Parts,
    ) -> Self {
        Self {
            service,
            tool_name,
            access_kind,
            trace_id: trace_id_from_parts(parts),
            actor_iss: caller.iss.clone(),
            actor_sub: caller.sub.clone(),
            actor_role: caller.role.clone(),
            client_id: caller.client_id.clone(),
            target_id: None,
            args_hash: None,
            approval_mode: ApprovalMode::None,
            started_at: Instant::now(),
        }
    }

    /// Overrides the caller role (for services resolving roles from a local `members` table).
    #[allow(dead_code)]
    pub fn with_actor_role(mut self, role: impl Into<String>) -> Self {
        let role = role.into();
        self.actor_role = (!role.is_empty()).then_some(role);
        self
    }

    /// Attaches a SHA-256 fingerprint of the tool arguments (never logs raw inputs).
    pub fn with_args<T: Serialize>(mut self, args: &T) -> Self {
        self.args_hash = args_hash(args);
        self
    }

    /// Attaches a non-PII resource identifier (e.g. entry slug, note ID).
    #[allow(dead_code)]
    pub fn with_target(mut self, target_id: impl Into<String>) -> Self {
        self.set_target(target_id);
        self
    }

    /// Sets a non-PII resource identifier after creation (e.g. for newly generated IDs).
    pub fn set_target(&mut self, target_id: impl Into<String>) {
        let id = target_id.into();
        self.target_id = (!id.is_empty()).then_some(id);
    }

    /// Records the human-in-the-loop approval mechanism used for this call.
    #[allow(dead_code)]
    pub fn with_approval(mut self, mode: ApprovalMode) -> Self {
        self.approval_mode = mode;
        self
    }

    /// Explicit fail-closed role guard. Emits a `deny` audit event when unauthorized.
    #[allow(dead_code)]
    pub fn require_role(&self, allowed: &[&str]) -> Result<(), ErrorData> {
        let authorized = self
            .actor_role
            .as_deref()
            .is_some_and(|role| allowed.contains(&role));
        if authorized {
            Ok(())
        } else {
            Err(self.deny("forbidden: insufficient role"))
        }
    }

    /// Emits a `deny` audit event and returns a client-facing refusal error.
    #[allow(dead_code)]
    pub fn deny(&self, reason: &str) -> ErrorData {
        emit(&self.build_event(Decision::Deny, OutcomeStatus::Refused));
        ErrorData::invalid_request(reason.to_string(), None)
    }

    /// Executes an authorized tool body and emits the final `allow` audit event with duration.
    pub async fn run<T, F>(self, fut: F) -> Result<T, ErrorData>
    where
        F: Future<Output = Result<T, ErrorData>>,
    {
        let result = fut.await;
        let status = match &result {
            Ok(_) => OutcomeStatus::Ok,
            Err(err) => classify_error(err),
        };
        emit(&self.build_event(Decision::Allow, status));
        result
    }

    fn build_event(&self, decision: Decision, status: OutcomeStatus) -> AuditEvent {
        AuditEvent {
            event_id: Uuid::now_v7().to_string(),
            timestamp: Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true),
            event_type: "mcp.tool.call",
            trace_id: self.trace_id.clone(),
            actor_iss: self.actor_iss.clone(),
            actor_sub: self.actor_sub.clone(),
            actor_role: self.actor_role.clone(),
            client_id: self.client_id.clone(),
            service: self.service,
            tool_name: self.tool_name,
            access_kind: self.access_kind,
            target_id: self.target_id.clone(),
            args_hash: self.args_hash.clone(),
            decision,
            approval_mode: self.approval_mode,
            status,
            duration_ms: u64::try_from(self.started_at.elapsed().as_millis()).unwrap_or(u64::MAX),
        }
    }
}

#[cfg(test)]
mod tests {
    use http::Request;
    use serde_json::json;

    use super::*;

    fn test_caller(role: Option<&str>) -> Caller {
        Caller {
            iss: "https://auth.example.com/api/auth".into(),
            sub: "user_01hxyz".into(),
            role: role.map(str::to_string),
            client_id: Some("claude-desktop".into()),
        }
    }

    fn test_parts(traceparent: Option<&str>) -> Parts {
        let mut builder = Request::builder().uri("/mcp");
        if let Some(tp) = traceparent {
            builder = builder.header(TRACEPARENT_HEADER, tp);
        }
        builder.body(()).unwrap().into_parts().0
    }

    #[test]
    fn extracts_valid_w3c_traceparent_and_falls_back_on_invalid() {
        let valid = "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01";
        assert_eq!(
            trace_id_from_parts(&test_parts(Some(valid))),
            "4bf92f3577b34da6a3ce929d0e0e4736"
        );

        let all_zero = "00-00000000000000000000000000000000-00f067aa0ba902b7-01";
        let fallback = trace_id_from_parts(&test_parts(Some(all_zero)));
        assert_eq!(fallback.len(), 32);
        assert_ne!(fallback, "00000000000000000000000000000000");

        let missing = trace_id_from_parts(&test_parts(None));
        assert_eq!(missing.len(), 32);
    }

    #[test]
    fn args_hash_is_canonical_and_deterministic() {
        let a = json!({ "b": 2, "a": "hello", "nested": { "y": true, "x": 1 } });
        let b = json!({ "nested": { "x": 1, "y": true }, "a": "hello", "b": 2 });
        let c = json!({ "a": "different", "b": 2 });

        let ha = args_hash(&a).unwrap();
        let hb = args_hash(&b).unwrap();
        let hc = args_hash(&c).unwrap();

        assert!(ha.starts_with("sha256:"));
        assert_eq!(ha.len(), 7 + 64);
        assert_eq!(ha, hb);
        assert_ne!(ha, hc);
    }

    #[test]
    fn require_role_fails_closed_for_missing_or_wrong_role() {
        let parts = test_parts(None);

        let no_role = ToolCall::new(
            "svc",
            "backup",
            AccessKind::Admin,
            &test_caller(None),
            &parts,
        );
        assert!(no_role.require_role(&["admin"]).is_err());

        let editor = ToolCall::new(
            "svc",
            "backup",
            AccessKind::Admin,
            &test_caller(Some("editor")),
            &parts,
        );
        assert!(editor.require_role(&["admin"]).is_err());
        assert!(editor.require_role(&["editor", "admin"]).is_ok());

        let resolved = ToolCall::new(
            "svc",
            "backup",
            AccessKind::Admin,
            &test_caller(None),
            &parts,
        )
        .with_actor_role("admin");
        assert!(resolved.require_role(&["admin"]).is_ok());
    }

    #[tokio::test]
    async fn run_classifies_ok_refused_and_internal_errors() {
        let parts = test_parts(Some(
            "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
        ));
        let caller = test_caller(Some("admin"));

        let call = ToolCall::new("svc", "note_create", AccessKind::Write, &caller, &parts)
            .with_args(&json!({ "title": "secret-free" }))
            .with_target("note_123")
            .with_approval(ApprovalMode::Elicitation);
        let event = call.build_event(Decision::Allow, OutcomeStatus::Ok);
        let serialized = serde_json::to_value(&event).unwrap();
        assert_eq!(serialized["event_type"], "mcp.tool.call");
        assert_eq!(serialized["trace_id"], "4bf92f3577b34da6a3ce929d0e0e4736");
        assert_eq!(serialized["actor_sub"], "user_01hxyz");
        assert_eq!(serialized["actor_role"], "admin");
        assert_eq!(serialized["client_id"], "claude-desktop");
        assert_eq!(serialized["access_kind"], "write");
        assert_eq!(serialized["target_id"], "note_123");
        assert_eq!(serialized["approval_mode"], "elicitation");
        assert!(
            serialized["args_hash"]
                .as_str()
                .unwrap()
                .starts_with("sha256:")
        );
        // Verify raw argument text never leaks into the audit event.
        assert!(!serialized.to_string().contains("secret-free"));

        let ok = ToolCall::new("svc", "notes_list", AccessKind::Read, &caller, &parts)
            .run(async { Ok::<_, ErrorData>(42) })
            .await;
        assert_eq!(ok.unwrap(), 42);

        let refused_err = ErrorData::invalid_request("bad input", None);
        assert_eq!(classify_error(&refused_err), OutcomeStatus::Refused);
        let internal_err = ErrorData::internal_error("boom", None);
        assert_eq!(classify_error(&internal_err), OutcomeStatus::Error);
    }

    #[test]
    fn begin_requires_verified_caller_and_starts_tool_call() {
        let missing = test_parts(None);
        assert!(begin("svc", "notes_list", AccessKind::Read, &missing).is_err());

        let mut parts = test_parts(Some(
            "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
        ));
        parts.extensions.insert(test_caller(Some("editor")));
        let (caller, call) = begin("svc", "notes_list", AccessKind::Read, &parts).unwrap();
        assert_eq!(caller.sub, "user_01hxyz");
        assert!(call.require_role(&["editor"]).is_ok());
    }
}

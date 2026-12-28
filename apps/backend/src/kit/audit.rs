//! Zero-PII structured MCP tool audit log (`target: "mstack::audit"`) and explicit role guard.
//! Emits one flat JSON line per tool call to `stdout`.
//! Ship via Vector to OpenObserve (DataFusion/Parquet) or any SIEM without touching app code.
//! Never logs emails, names, or raw argument payloads — only `(iss, sub, role, client_id)` and
//! optional IDs, allowlisted content version and SHA-256 argument fingerprint.

use std::{fmt::Write as _, future::Future, time::Instant};

use chrono::{SecondsFormat, Utc};
use http::request::Parts;
use rmcp::{
    ErrorData,
    handler::server::common::{AsRequestContext, Extension, FromContextPart},
    model::{ErrorCode, RequestMetaObject},
};
use serde::Serialize;
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::kit::auth::Caller;

const TRACEPARENT_HEADER: &str = "traceparent";

/// Extract only typed correlation hints from this MCP request, never the full metadata.
#[derive(Clone)]
pub struct AuditParts(pub Parts);

#[derive(Clone)]
struct Correlation {
    trace: Option<(String, String)>,
    case_id: Option<Uuid>,
    thread_id: Option<Uuid>,
}

impl Correlation {
    fn from_meta(meta: &RequestMetaObject) -> Self {
        let id = |key: &str| {
            let value = Uuid::parse_str(meta.get(key)?.as_str()?).ok()?;
            (!value.is_nil()).then_some(value)
        };
        Self {
            trace: meta.get_traceparent().and_then(parse_traceparent),
            case_id: id("at.mext.mstack/caseId"),
            thread_id: id("threadId"),
        }
    }
}

impl<C: AsRequestContext> FromContextPart<C> for AuditParts {
    fn from_context_part(context: &mut C) -> Result<Self, ErrorData> {
        let Extension(mut parts) = Extension::<Parts>::from_context_part(context)?;
        parts
            .extensions
            .insert(Correlation::from_meta(&context.as_request_context().meta));
        Ok(Self(parts))
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum AccessKind {
    Read,
    Write,
    #[allow(dead_code)] // Services without administrative tools.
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
    pub span_id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub parent_span_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub case_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub conversation_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub content_version: Option<&'static str>,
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

/// Return the trace ID for callers that do not need the upstream span.
#[allow(dead_code)]
pub fn trace_id_from_parts(parts: &Parts) -> String {
    trace_context(parts).0
}

/// Caller-supplied correlation only. Never use these IDs for authorization.
fn trace_context(parts: &Parts) -> (String, Option<String>) {
    if let Some((trace, parent)) = parts
        .extensions
        .get::<Correlation>()
        .and_then(|c| c.trace.as_ref())
    {
        return (trace.clone(), Some(parent.clone()));
    }
    parts
        .headers
        .get(TRACEPARENT_HEADER)
        .and_then(|v| v.to_str().ok())
        .and_then(parse_traceparent)
        .map(|(trace, parent)| (trace, Some(parent)))
        .unwrap_or_else(|| (Uuid::new_v4().simple().to_string(), None))
}

fn parse_traceparent(header: &str) -> Option<(String, String)> {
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
    Some((
        trace_id.to_ascii_lowercase(),
        parent_id.to_ascii_lowercase(),
    ))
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
        span_id = %event.span_id,
        parent_span_id = event.parent_span_id.as_deref(),
        case_id = event.case_id.as_deref(),
        conversation_id = event.conversation_id.as_deref(),
        content_version = event.content_version,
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
    parent_span_id: Option<String>,
    case_id: Option<String>,
    conversation_id: Option<String>,
    content_version: Option<&'static str>,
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
        let context = parts.extensions.get::<Correlation>();
        let conversation_id = context.and_then(|c| c.thread_id).and_then(|id| {
            args_hash(&(&caller.iss, &caller.sub, &caller.client_id, id.to_string()))
        });
        let (trace_id, parent_span_id) = trace_context(parts);
        Self {
            service,
            tool_name,
            access_kind,
            trace_id,
            parent_span_id,
            case_id: context.and_then(|c| c.case_id).map(|id| id.to_string()),
            conversation_id,
            content_version: None,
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

    #[allow(dead_code)]
    pub fn with_content_version(mut self, version: &'static str) -> Self {
        self.content_version = matches!(version, "live" | "draft").then_some(version);
        self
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
            span_id: format!("{:016x}", Uuid::new_v4().as_u64_pair().1),
            parent_span_id: self.parent_span_id.clone(),
            case_id: self.case_id.clone(),
            conversation_id: self.conversation_id.clone(),
            content_version: self.content_version,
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

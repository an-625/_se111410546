use axum::{
    extract::{Path, State},
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde_json::json;

use crate::{
    model::{validate, CreateEntry, ValidationErrors},
    store::AppState,
};

pub async fn health() -> impl IntoResponse {
    Json(json!({ "status": "ok" }))
}

pub async fn list_entries(State(state): State<AppState>) -> impl IntoResponse {
    let entries = state.list().await;
    Json(json!({ "count": entries.len(), "entries": entries }))
}

pub async fn create_entry(
    State(state): State<AppState>,
    Json(payload): Json<CreateEntry>,
) -> Response {
    match validate(&payload.name, &payload.message) {
        Ok((name, message)) => {
            let entry = state.add(CreateEntry { name, message }).await;
            (StatusCode::CREATED, Json(json!({ "entry": entry }))).into_response()
        }
        Err(errors) => validation_response(errors),
    }
}

pub async fn like_entry(State(state): State<AppState>, Path(id): Path<String>) -> Response {
    match state.like(&id).await {
        Some(entry) => (StatusCode::OK, Json(json!({ "entry": entry }))).into_response(),
        None => not_found(),
    }
}

pub async fn delete_entry(State(state): State<AppState>, Path(id): Path<String>) -> Response {
    if state.delete(&id).await {
        StatusCode::NO_CONTENT.into_response()
    } else {
        not_found()
    }
}

pub async fn api_not_found() -> Response {
    not_found()
}

fn not_found() -> Response {
    (
        StatusCode::NOT_FOUND,
        Json(json!({ "error": "not_found", "message": "找不到資源" })),
    )
        .into_response()
}

fn validation_response(errors: ValidationErrors) -> Response {
    (
        StatusCode::UNPROCESSABLE_ENTITY,
        Json(json!({ "error": "validation_failed", "fields": errors })),
    )
        .into_response()
}

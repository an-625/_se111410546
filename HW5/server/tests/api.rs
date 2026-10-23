use axum::{
    body::Body,
    http::{header, Method, Request, StatusCode},
    Router,
};
use guestbook_server::{build_router, AppState};
use http_body_util::BodyExt;
use serde_json::{json, Value};
use tower::ServiceExt;

fn app() -> Router {
    build_router(AppState::new(), None)
}

async fn send(app: &Router, method: Method, uri: &str, body: Option<Value>) -> (StatusCode, Value) {
    let mut builder = Request::builder().method(method).uri(uri);

    let body = match body {
        Some(value) => {
            builder = builder.header(header::CONTENT_TYPE, "application/json");
            Body::from(value.to_string())
        }
        None => Body::empty(),
    };

    let response = app
        .clone()
        .oneshot(builder.body(body).expect("valid request"))
        .await
        .expect("router call should not fail");

    let status = response.status();
    let bytes = response
        .into_body()
        .collect()
        .await
        .expect("body should be readable")
        .to_bytes();

    let value = if bytes.is_empty() {
        Value::Null
    } else {
        serde_json::from_slice(&bytes).expect("response body should be JSON")
    };

    (status, value)
}

async fn create(app: &Router, name: &str, message: &str) -> Value {
    let (status, body) = send(
        app,
        Method::POST,
        "/api/entries",
        Some(json!({ "name": name, "message": message })),
    )
    .await;

    assert_eq!(status, StatusCode::CREATED);
    body["entry"].clone()
}

#[tokio::test]
async fn health_returns_ok() {
    let (status, body) = send(&app(), Method::GET, "/api/health", None).await;

    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["status"], "ok");
}

#[tokio::test]
async fn list_starts_empty() {
    let (status, body) = send(&app(), Method::GET, "/api/entries", None).await;

    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["count"], 0);
    assert_eq!(body["entries"], json!([]));
}

#[tokio::test]
async fn create_returns_full_entry() {
    let (status, body) = send(
        &app(),
        Method::POST,
        "/api/entries",
        Some(json!({ "name": "Alice", "message": "Hello" })),
    )
    .await;

    assert_eq!(status, StatusCode::CREATED);
    let entry = &body["entry"];
    assert!(!entry["id"].as_str().unwrap().is_empty());
    assert_eq!(entry["name"], "Alice");
    assert_eq!(entry["message"], "Hello");
    assert_eq!(entry["likes"], 0);
    assert!(chrono::DateTime::parse_from_rfc3339(entry["created_at"].as_str().unwrap()).is_ok());
}

#[tokio::test]
async fn create_trims_whitespace() {
    let (status, body) = send(
        &app(),
        Method::POST,
        "/api/entries",
        Some(json!({ "name": "  Alice  ", "message": "  Hello  " })),
    )
    .await;

    assert_eq!(status, StatusCode::CREATED);
    assert_eq!(body["entry"]["name"], "Alice");
    assert_eq!(body["entry"]["message"], "Hello");
}

#[tokio::test]
async fn create_rejects_blank_fields() {
    let (status, body) = send(
        &app(),
        Method::POST,
        "/api/entries",
        Some(json!({ "name": "   ", "message": "" })),
    )
    .await;

    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(body["error"], "validation_failed");
    assert_eq!(body["fields"]["name"], "名字為必填欄位");
    assert_eq!(body["fields"]["message"], "留言內容為必填欄位");
}

#[tokio::test]
async fn create_rejects_missing_fields() {
    let (status, body) = send(&app(), Method::POST, "/api/entries", Some(json!({}))).await;

    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(body["fields"]["name"], "名字為必填欄位");
    assert_eq!(body["fields"]["message"], "留言內容為必填欄位");
}

#[tokio::test]
async fn create_rejects_too_long_message() {
    let message = "x".repeat(501);
    let (status, body) = send(
        &app(),
        Method::POST,
        "/api/entries",
        Some(json!({ "name": "Alice", "message": message })),
    )
    .await;

    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["fields"]["message"]
        .as_str()
        .unwrap()
        .contains("500"));
}

#[tokio::test]
async fn list_returns_newest_first() {
    let app = app();
    let first = create(&app, "First", "one").await;
    let second = create(&app, "Second", "two").await;

    let (status, body) = send(&app, Method::GET, "/api/entries", None).await;

    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["count"], 2);
    assert_eq!(body["entries"][0]["id"], second["id"]);
    assert_eq!(body["entries"][1]["id"], first["id"]);
}

#[tokio::test]
async fn like_increments_count() {
    let app = app();
    let entry = create(&app, "Alice", "Hello").await;
    let id = entry["id"].as_str().unwrap();

    let (status, body) = send(
        &app,
        Method::POST,
        &format!("/api/entries/{id}/like"),
        None,
    )
    .await;

    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["entry"]["likes"], 1);

    let (_, list) = send(&app, Method::GET, "/api/entries", None).await;
    assert_eq!(list["entries"][0]["likes"], 1);
}

#[tokio::test]
async fn like_unknown_entry_returns_404() {
    let (status, body) = send(
        &app(),
        Method::POST,
        "/api/entries/does-not-exist/like",
        None,
    )
    .await;

    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body["error"], "not_found");
}

#[tokio::test]
async fn delete_removes_entry() {
    let app = app();
    let entry = create(&app, "Alice", "Hello").await;
    let id = entry["id"].as_str().unwrap();

    let (status, body) = send(
        &app,
        Method::DELETE,
        &format!("/api/entries/{id}"),
        None,
    )
    .await;

    assert_eq!(status, StatusCode::NO_CONTENT);
    assert_eq!(body, Value::Null);

    let (_, list) = send(&app, Method::GET, "/api/entries", None).await;
    assert_eq!(list["count"], 0);
}

#[tokio::test]
async fn delete_unknown_entry_returns_404() {
    let (status, body) = send(&app(), Method::DELETE, "/api/entries/nope", None).await;

    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body["error"], "not_found");
}

#[tokio::test]
async fn unknown_api_route_returns_json_404() {
    let (status, body) = send(&app(), Method::GET, "/api/does-not-exist", None).await;

    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body["error"], "not_found");
}

#[tokio::test]
async fn separate_apps_do_not_share_state() {
    let first = app();
    create(&first, "Alice", "Hello").await;

    let (_, body) = send(&app(), Method::GET, "/api/entries", None).await;
    assert_eq!(body["count"], 0);
}

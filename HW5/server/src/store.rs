use std::sync::Arc;

use tokio::sync::RwLock;

use crate::model::{CreateEntry, Entry};

#[derive(Debug, Default)]
pub struct Store {
    entries: Vec<Entry>,
}

impl Store {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn add(&mut self, input: CreateEntry) -> Entry {
        let entry = Entry {
            id: uuid::Uuid::new_v4().to_string(),
            name: input.name,
            message: input.message,
            created_at: chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true),
            likes: 0,
        };
        self.entries.push(entry.clone());
        entry
    }

    pub fn list(&self) -> Vec<Entry> {
        self.entries.iter().rev().cloned().collect()
    }

    pub fn like(&mut self, id: &str) -> Option<Entry> {
        let entry = self.entries.iter_mut().find(|entry| entry.id == id)?;
        entry.likes += 1;
        Some(entry.clone())
    }

    pub fn delete(&mut self, id: &str) -> bool {
        let before = self.entries.len();
        self.entries.retain(|entry| entry.id != id);
        self.entries.len() != before
    }

    pub fn len(&self) -> usize {
        self.entries.len()
    }

    pub fn is_empty(&self) -> bool {
        self.entries.is_empty()
    }
}

#[derive(Clone, Default)]
pub struct AppState {
    store: Arc<RwLock<Store>>,
}

impl AppState {
    pub fn new() -> Self {
        Self::default()
    }

    pub async fn add(&self, input: CreateEntry) -> Entry {
        self.store.write().await.add(input)
    }

    pub async fn list(&self) -> Vec<Entry> {
        self.store.read().await.list()
    }

    pub async fn like(&self, id: &str) -> Option<Entry> {
        self.store.write().await.like(id)
    }

    pub async fn delete(&self, id: &str) -> bool {
        self.store.write().await.delete(id)
    }

    pub async fn len(&self) -> usize {
        self.store.read().await.len()
    }

    pub async fn is_empty(&self) -> bool {
        self.store.read().await.is_empty()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(name: &str, message: &str) -> CreateEntry {
        CreateEntry {
            name: name.to_string(),
            message: message.to_string(),
        }
    }

    #[test]
    fn add_assigns_id_and_starts_with_zero_likes() {
        let mut store = Store::new();
        let entry = store.add(input("Alice", "Hello"));

        assert!(!entry.id.is_empty());
        assert_eq!(entry.name, "Alice");
        assert_eq!(entry.message, "Hello");
        assert_eq!(entry.likes, 0);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn list_returns_newest_first() {
        let mut store = Store::new();
        let first = store.add(input("First", "one"));
        let second = store.add(input("Second", "two"));

        let entries = store.list();
        assert_eq!(entries.len(), 2);
        assert_eq!(entries[0].id, second.id);
        assert_eq!(entries[1].id, first.id);
    }

    #[test]
    fn like_increments_only_the_target_entry() {
        let mut store = Store::new();
        let first = store.add(input("First", "one"));
        let second = store.add(input("Second", "two"));

        let liked = store.like(&first.id).unwrap();
        assert_eq!(liked.likes, 1);
        assert_eq!(store.like(&first.id).unwrap().likes, 2);

        let untouched = store.list().into_iter().find(|e| e.id == second.id).unwrap();
        assert_eq!(untouched.likes, 0);
    }

    #[test]
    fn like_unknown_entry_returns_none() {
        let mut store = Store::new();
        assert!(store.like("does-not-exist").is_none());
    }

    #[test]
    fn delete_returns_true_only_when_entry_existed() {
        let mut store = Store::new();
        let entry = store.add(input("Alice", "Hello"));

        assert!(store.delete(&entry.id));
        assert!(!store.delete(&entry.id));
        assert!(store.is_empty());
    }
}

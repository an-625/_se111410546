use serde::{Deserialize, Serialize};

pub const MAX_NAME_CHARS: usize = 50;
pub const MAX_MESSAGE_CHARS: usize = 500;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Entry {
    pub id: String,
    pub name: String,
    pub message: String,
    pub created_at: String,
    pub likes: u32,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateEntry {
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub message: String,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct ValidationErrors {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,
}

impl ValidationErrors {
    pub fn is_empty(&self) -> bool {
        self.name.is_none() && self.message.is_none()
    }
}

pub fn validate(name: &str, message: &str) -> Result<(String, String), ValidationErrors> {
    let name = name.trim().to_string();
    let message = message.trim().to_string();
    let mut errors = ValidationErrors::default();

    if name.is_empty() {
        errors.name = Some("名字為必填欄位".to_string());
    } else if name.chars().count() > MAX_NAME_CHARS {
        errors.name = Some(format!("名字不可超過 {MAX_NAME_CHARS} 個字"));
    }

    if message.is_empty() {
        errors.message = Some("留言內容為必填欄位".to_string());
    } else if message.chars().count() > MAX_MESSAGE_CHARS {
        errors.message = Some(format!("留言不可超過 {MAX_MESSAGE_CHARS} 個字"));
    }

    if errors.is_empty() {
        Ok((name, message))
    } else {
        Err(errors)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn trims_and_accepts_valid_input() {
        assert_eq!(
            validate("  Alice  ", "  Hello there  ").unwrap(),
            ("Alice".to_string(), "Hello there".to_string())
        );
    }

    #[test]
    fn rejects_blank_fields() {
        let errors = validate("   ", " \n ").unwrap_err();
        assert_eq!(errors.name.as_deref(), Some("名字為必填欄位"));
        assert_eq!(errors.message.as_deref(), Some("留言內容為必填欄位"));
    }

    #[test]
    fn rejects_only_the_invalid_field() {
        let errors = validate("Alice", "").unwrap_err();
        assert!(errors.name.is_none());
        assert!(errors.message.is_some());
    }

    #[test]
    fn length_limits_are_inclusive() {
        let max_name = "好".repeat(MAX_NAME_CHARS);
        let max_message = "好".repeat(MAX_MESSAGE_CHARS);
        assert!(validate(&max_name, &max_message).is_ok());
    }

    #[test]
    fn counts_unicode_characters_not_bytes() {
        let too_long = "好".repeat(MAX_NAME_CHARS + 1);
        let errors = validate(&too_long, "hi").unwrap_err();
        assert_eq!(
            errors.name.as_deref(),
            Some(format!("名字不可超過 {MAX_NAME_CHARS} 個字").as_str())
        );
    }

    #[test]
    fn rejects_too_long_message() {
        let too_long = "x".repeat(MAX_MESSAGE_CHARS + 1);
        let errors = validate("Alice", &too_long).unwrap_err();
        assert!(errors.message.unwrap().contains("500"));
    }
}

//! The recipe template. Every recipe is read into these shapes.

use serde::Deserialize;

// `deny_unknown_fields` is what keeps every recipe on the same template:
// a field that is not listed here is an error, not something we skip.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Recipe {
    pub name: String,
    pub about: String,
    #[serde(rename = "rule")]
    pub rules: Vec<Rule>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Rule {
    pub name: String,
    pub why: String,
    pub fix: String,
    pub mode: Mode,
    pub check: Check,
    pub files: Option<String>,
    pub find: Option<String>,
    pub bad: String,
    pub good: String,
}

/// A trial rule only reports. A block rule refuses the change.
#[derive(Deserialize, Clone, Copy, PartialEq, Debug)]
#[serde(rename_all = "kebab-case")]
pub enum Mode {
    Trial,
    Block,
}

/// The ways a rule can be checked. A recipe picks one; it cannot add its own.
#[derive(Deserialize, Clone, Copy, PartialEq, Debug)]
#[serde(rename_all = "kebab-case")]
pub enum Check {
    Pattern,
    MapIsTrue,
    OnlyAllowedUses,
    NoCircles,
    FrontDoors,
    Judgment,
}

pub fn read(text: &str) -> Result<Recipe, String> {
    toml::from_str(text).map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn refuses_a_field_outside_the_template() {
        let template = include_str!("../../recipes/TEMPLATE.toml");
        assert!(read(template).is_ok());
        let extra = template.replace("mode = ", "run = \"rm -rf\"\nmode = ");
        assert!(read(&extra).is_err());
    }
}

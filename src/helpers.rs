//! Small things that are done all over: with texts, with what is read out of JSON, and with the time.
use serde_json::Value;
use std::hash::{BuildHasher, RandomState};
use std::io::{Write, stderr};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::{SystemTime, UNIX_EPOCH};

/// A pattern compiled once. The engine is the small one, as in nomiss: `\w`, `\s`, `\b` and `(?i)` know ASCII only.
macro_rules! re {
    ($pattern:expr) => {{
        static MADE: std::sync::OnceLock<::regex::Regex> = std::sync::OnceLock::new();
        $crate::helpers::ready(&MADE, $pattern)
    }};
}

/// One function for all of them: a LazyLock each would carry a copy of it for every pattern.
#[inline(never)]
pub fn ready(made: &'static std::sync::OnceLock<regex::Regex>, pattern: &str) -> &'static regex::Regex {
    made.get_or_init(|| regex::Regex::new(pattern).unwrap())
}

/// The `json!` of serde_json, but for its cost: that one writes all that a key of an object takes into the place where it stands, a hundred
/// bytes each time. Here each is a call.
macro_rules! json {
    (@ $it:ident) => {};
    (@ $it:ident $key:literal: null $(, $($more:tt)*)?) => { json!(@ $it $key => Ok(json!(null)), $($($more)*)?) };
    (@ $it:ident $key:literal: { $($in:tt)* } $(, $($more:tt)*)?) => { json!(@ $it $key => Ok(json!({ $($in)* })), $($($more)*)?) };
    (@ $it:ident $key:literal: [ $($in:tt)* ] $(, $($more:tt)*)?) => { json!(@ $it $key => Ok(json!([ $($in)* ])), $($($more)*)?) };
    (@ $it:ident $key:literal: $value:expr $(, $($more:tt)*)?) => { json!(@ $it $key => ::serde_json::to_value(&$value), $($($more)*)?) };
    (@ $it:ident $key:literal => $value:expr, $($more:tt)*) => { $crate::helpers::put(&mut $it, $key, $value); json!(@ $it $($more)*); };
    (null) => { ::serde_json::Value::Null };
    ({}) => { ::serde_json::Value::Object(::serde_json::Map::new()) };
    ({ $($all:tt)+ }) => {{ let mut it = ::serde_json::Map::new(); json!(@ it $($all)+); ::serde_json::Value::Object(it) }};
    ([ $($one:tt),* $(,)? ]) => { ::serde_json::Value::Array(vec![$(json!($one)),*]) };
    ([ $($one:expr),* $(,)? ]) => { ::serde_json::Value::Array(vec![$(json!($one)),*]) };
    ($one:expr) => { $crate::helpers::sure(::serde_json::to_value(&$one)) };
}
#[inline(never)]
pub fn put(it: &mut serde_json::Map<String, Value>, key: &str, value: serde_json::Result<Value>) {
    it.insert(key.into(), sure(value));
}
#[inline(never)]
pub fn sure(value: serde_json::Result<Value>) -> Value {
    value.unwrap()
}

/// What a text in JSON holds. Whoever counts letters as JavaScript does can cut an emoji in two: a half of one is no letter, but all around it
/// still counts.
pub fn parse(said: &str) -> serde_json::Result<Value> {
    serde_json::from_str(said).or_else(|_| {
        let half = re!(r"(\\\\|\\u[dD][89abAB][0-9a-fA-F]{2}\\u[dD][c-fC-F][0-9a-fA-F]{2})|\\u[dD][89a-fA-F][0-9a-fA-F]{2}");
        serde_json::from_str(&half.replace_all(said, |at: &regex::Captures| at.get(1).map_or("\u{fffd}", |whole| whole.as_str()).to_string()))
    })
}

/// Says it in the terminal, where someone may read along, or nobody any more. Nothing in it can move what stands there.
pub fn tell(line: &str) {
    let _ = writeln!(stderr(), "{}", line.replace(char::is_control, " "));
}

/// Nothing where it is no text.
pub fn text(x: &Value) -> &str {
    x.as_str().unwrap_or_default().trim()
}

pub fn list(x: &Value) -> &[Value] {
    x.as_array().map_or(&[], Vec::as_slice)
}

/// Adds to a list that may not be there yet.
pub fn push(x: &mut Value, item: Value) {
    if !x.is_array() { *x = Value::Array(vec![]) }
    if let Some(all) = x.as_array_mut() { all.push(item) }
}

/// An address on the web, or nothing.
pub fn link(at: &str) -> &str {
    if re!(r"(?i)^https?://\S+$").is_match(at) { at } else { "" }
}

/// All of it in one line.
pub fn flat(s: &str) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// The first letters of it.
pub fn cut(s: &str, most: usize) -> &str {
    s.char_indices().nth(most).map_or(s, |(at, _)| &s[..at])
}

/// Letters that are another one with something to it. Whoever leaves that out, or types it as a sign of its own, means the same.
const PLAIN: [(&str, &str); 38] = [
    ("àáâãäåāăąǎảạấầẩẫậắằẳẵặ", "a"), ("çćĉċč", "c"), ("ďđ", "d"), ("èéêëēĕėęěẻẽẹếềểễệ", "e"), ("ĝğġģǧ", "g"), ("ĥħ", "h"), ("ìíîïĩīĭįıǐỉị", "i"),
    ("ĵ", "j"), ("ķ", "k"), ("ĺļľŀł", "l"), ("ñńņňǹ", "n"), ("òóôõöøōŏőơǒỏọốồổỗộớờởỡợ", "o"), ("ŕŗř", "r"), ("śŝşšș", "s"), ("ţťŧț", "t"),
    ("ùúûüũūŭůűųưǔủụứừửữự", "u"), ("ŵẁẃẅ", "w"), ("ýÿŷỳỷỹỵ", "y"), ("źżž", "z"), ("ß", "ss"), ("æ", "ae"), ("œ", "oe"),
    ("й", "и"), ("ё", "е"), ("ї", "і"), ("ў", "у"), ("ά", "α"), ("έ", "ε"), ("ή", "η"), ("ίϊΐ", "ι"), ("ό", "ο"), ("ύϋΰ", "υ"), ("ώ", "ω"), ("ς", "σ"),
    ("آأإٱ", "ا"), ("ؤ", "و"), ("ئى", "ي"), ("ة", "ه"),
];

/// A text as it is compared: small letters, without accents, hamzas and vowel signs.
pub fn plain(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for c in s.to_lowercase().chars() {
        match c {
            '\0'..='\x7f' => out.push(c),
            '\u{ff01}'..='\u{ff5e}' => out.push((c as u32 - 0xfee0) as u8 as char), // as wide as a Chinese sign
            '\u{300}'..='\u{36f}' | '\u{591}'..='\u{5bd}' | '\u{610}'..='\u{61a}' | '\u{640}' | '\u{64b}'..='\u{65f}' | '\u{670}' | '\u{6d6}'..='\u{6ed}' => {}
            _ => match PLAIN.iter().find(|(with, _)| with.contains(c)) { Some((_, without)) => out.push_str(without), None => out.push(c) },
        }
    }
    out
}

/// Its words alone: what stands between them is not compared.
pub fn words(s: &str) -> String {
    plain(s).split(|c: char| !c.is_alphanumeric()).filter(|word| !word.is_empty()).collect::<Vec<_>>().join(" ")
}

/// 32 letters nobody can guess.
pub fn secret() -> String {
    (0..2).map(|_| format!("{:016x}", RandomState::new().hash_one(0))).collect()
}

/// What a panic left locked goes on: every change is made on a copy, and saved whole.
pub fn held<T>(lock: &Mutex<T>) -> MutexGuard<'_, T> {
    lock.lock().unwrap_or_else(PoisonError::into_inner)
}

/// This moment, as a browser writes it: 2026-12-20T09:00:00.000Z.
pub fn now() -> String {
    written(now_ms())
}
pub fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |since| since.as_millis() as u64)
}

pub fn written(ms: u64) -> String {
    let (day, rest) = (ms / 86_400_000 + 719_468, ms % 86_400_000);
    // Counted from a first of March, so that a leap day is the last of its year.
    let (era, day) = (day / 146_097, day % 146_097);
    let year = (day - day / 1460 + day / 36_524 - day / 146_096) / 365;
    let day = day - (365 * year + year / 4 - year / 100);
    let month = (5 * day + 2) / 153;
    let (day, month, year) = (day - (153 * month + 2) / 5 + 1, (month + 2) % 12 + 1, year + era * 400 + month / 10);
    format!("{year}-{month:02}-{day:02}T{:02}:{:02}:{:02}.{:03}Z", rest / 3_600_000, rest / 60_000 % 60, rest / 1000 % 60, rest % 1000)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_word_is_the_same_however_it_is_typed() {
        assert_eq!(words("  Crème-brûlée, TWICE!\n"), "creme brulee twice");
        assert_eq!(words("cre\u{300}me"), words("crème"));
        assert_eq!(words("أُحِبُّ القَهْوة"), words("احب القهوه"));
        assert_eq!(words("Đặng Thị Mỹ"), "dang thi my");
        assert_eq!(words("и\u{306}од"), words("йод"));
        assert_eq!(words("ＡＰＰ１２"), "app12");
        for (with, _) in PLAIN { for c in with.chars() { assert_eq!(c.to_lowercase().to_string(), c.to_string(), "{c} is never met: all is small by then") } }
    }

    #[test]
    fn a_moment_is_written_as_a_browser_does() {
        for (ms, is) in [(0, "1970-01-01T00:00:00.000Z"), (951_827_696_789, "2000-02-29T12:34:56.789Z"), (1_735_689_599_999, "2024-12-31T23:59:59.999Z"), (1_772_323_200_000, "2026-03-01T00:00:00.000Z"), (4_107_542_400_000, "2100-03-01T00:00:00.000Z")] {
            assert_eq!(written(ms), is);
        }
    }

    #[test]
    fn half_an_emoji_takes_nothing_else_with_it() {
        assert_eq!(parse(r#"["a\ud83d", "\uDE00b", "\ud83d\ude00", "\\ud83d"]"#).unwrap(), json!(["a\u{fffd}", "\u{fffd}b", "😀", "\\ud83d"]));
        assert!(parse(r#"["\ud83d"#).is_err());
    }

    #[test]
    fn what_is_no_address_is_none() {
        assert_eq!(["https://a.example/x_(y)", "HTTP://a.example", "javascript:alert(1)", "https://", "https://a b", "ftp://a"].map(link), ["https://a.example/x_(y)", "HTTP://a.example", "", "", "", ""]);
        assert_eq!((cut("أدوات", 2), cut("a", 2)), ("أد", "a"));
        assert_ne!(secret(), secret());
        assert!(secret().len() == 32 && secret().bytes().all(|b| b.is_ascii_hexdigit()));
    }
}

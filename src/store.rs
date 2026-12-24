//! The ideas: a file each, in a folder of the person's own, changed one at a time.
use crate::handover::{Brought, bare};
use crate::helpers::{flat, held, list, now, push, secret, text};
use crate::idea::{MAPPED, fills, grow, points, version};
use serde_json::{Map, Value, json};
use std::cmp::Reverse;
use std::fs::{self, File};
use std::io::{self, ErrorKind, Write};
use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt};
use std::path::PathBuf;
use std::sync::Mutex;

pub fn dir() -> PathBuf {
    let set = std::env::var_os("NOGUESS_DIR").filter(|dir| !dir.is_empty()).map(PathBuf::from);
    let dir = set.unwrap_or_else(|| std::env::home_dir().unwrap_or_default().join(".noguess"));
    std::path::absolute(&dir).unwrap_or(dir)
}

/// Makes ready to keep ideas. Gives the key to them: the same one for as long as they are there, so that a page left open goes on.
pub fn open() -> io::Result<String> {
    fs::DirBuilder::new().recursive(true).mode(0o700).create(dir())?;
    let at = dir().join(".key");
    let had = fs::read_to_string(&at).unwrap_or_default();
    if re!(r"^[0-9a-f]{32}$").is_match(&had) { return Ok(had) }
    let key = secret();
    File::options().write(true).create(true).truncate(true).mode(0o600).open(at)?.write_all(key.as_bytes())?;
    Ok(key)
}

fn file(id: &str) -> Result<PathBuf, String> {
    if re!(r"^[A-Za-z0-9_-]+$").is_match(id) { Ok(dir().join(format!("{id}.json"))) } else { Err("No such idea".into()) }
}

fn write(idea: Value) -> Result<Value, String> {
    let file = file(text(&idea["id"]))?;
    // Beside it first: a crash halfway, or a full disk, leaves the old file whole.
    let half = file.with_extension(format!("json.{}.half", secret()));
    let done = fs::write(&half, format!("{idea:#}")).and_then(|()| fs::rename(&half, &file));
    if done.is_err() { let _ = fs::remove_file(half); }
    done.map(|()| idea).map_err(|e| format!("{} cannot be saved: {e}", file.display()))
}

pub fn get(id: &str) -> Result<Value, String> {
    let file = file(id)?;
    let broken = |why: &str| format!("{} cannot be read: {why}", file.display());
    let said = fs::read_to_string(&file).map_err(|e| if e.kind() == ErrorKind::NotFound { "No such idea".into() } else { broken(&e.to_string()) })?;
    let idea: Value = serde_json::from_str(&said).map_err(|e| broken(&e.to_string()))?;
    if list(&idea["versions"]).iter().any(Value::is_object) { Ok(idea) } else { Err(broken("there is no idea in it")) }
}

/// One that is broken hides no other.
fn ideas() -> Vec<Value> {
    let names = fs::read_dir(dir()).into_iter().flatten().flatten().map(|e| e.file_name().to_string_lossy().into_owned());
    names.filter_map(|name| get(name.strip_suffix(".json")?).inspect_err(|e| eprintln!("{e}")).ok()).collect()
}

/// A row for each, the one that changed last first.
pub fn all() -> Value {
    let mut all = ideas();
    all.sort_by_cached_key(|idea| Reverse(list(&idea["versions"]).last().map(|v| text(&v["at"]).to_string())));
    all.iter().map(|idea| {
        let now = version(idea, idea["current"].as_i64().unwrap_or(0)).unwrap_or(&Value::Null);
        json!({ "id": idea["id"], "name": idea["name"], "state": idea["state"], "fills": fills(now) })
    }).collect()
}

/// The projects ideas are built in.
pub fn homes() -> Vec<String> {
    ideas().iter().filter_map(|idea| idea["map"]["folder"].as_str().map(String::from)).collect()
}

/// What was said in a language so far, of any idea: no line is asked for twice.
pub fn told(lang: &str) -> Map<String, Value> {
    ideas().iter_mut().filter_map(|idea| match idea.get_mut("told")?.get_mut(lang)?.take() { Value::Object(said) => Some(said), _ => None }).flatten().collect()
}

pub fn create(said: &str) -> Result<Value, String> {
    let name = said.split_whitespace().take(6).collect::<Vec<_>>().join(" ");
    write(json!({
        "id": &secret()[..8], "name": name, "state": "shaping", "current": 1, "open": [],
        "versions": [{ "id": 1, "parent": null, "at": now(), "title": "First thought", "change": "The idea as you first said it.", "text": said, "words": [{ "said": said }] }],
    }))
}

/// Changes an idea as it is on disk now, one change at a time: an answer that took minutes must not undo what happened meanwhile.
pub fn change(id: &str, how: impl FnOnce(&mut Value) -> Result<(), String>) -> Result<Value, String> {
    static ONE: Mutex<()> = Mutex::new(());
    let _one = held(&ONE);
    let mut idea = get(id)?;
    how(&mut idea)?;
    write(idea)
}

/// What a project's map says, as an idea: a new one, or the next version of the one that is built there.
pub fn receive(Brought { folder, name, text: says, points: all, open, next, research }: Brought) -> Result<Value, String> {
    let said = |points: &[Value]| -> Vec<Value> {
        let own: Vec<&str> = points.iter().filter(|p| p["from"] == "map").map(|p| text(&p["text"])).collect();
        if own.is_empty() { vec![] } else { vec![json!({ "asked": MAPPED, "said": own.join("\n") })] }
    };
    let made = |points: Vec<Value>, words: Vec<Value>| json!({ "title": "From its map", "change": "What the map of the project says.", "text": says, "words": words, "sheet": { "points": points, "next": next } });
    let Some(had) = ideas().into_iter().find(|idea| idea["map"]["folder"] == folder.as_str()) else {
        let mut idea = json!({ "id": &secret()[..8], "name": name, "state": "shaping", "current": 1, "open": open, "map": { "folder": folder, "v": 1 }, "versions": [{ "id": 1, "parent": null, "at": now() }] });
        let words = said(&all);
        if let (Some(first), Value::Object(made)) = (idea["versions"][0].as_object_mut(), made(all, words)) {
            first.extend(made);
            if let Some(research) = research { first.insert("research".into(), research); }
        }
        return write(idea);
    };
    change(text(&had["id"]), |idea| {
        let from = version(idea, idea["map"]["v"].as_i64().unwrap_or(0))?.clone();
        let known = points(&from);
        // What the person said here stays their own word where the map still says the same.
        let is: Vec<Value> = all.into_iter().map(|p| {
            let mine = known.iter().find(|x| x["part"] == p["part"] && bare(text(&x["text"])) == text(&p["text"]));
            mine.filter(|mine| (mine["basis"] == "guess") == (p["basis"] == "guess")).cloned().unwrap_or(p)
        }).collect();
        if flat(&says) == flat(text(&from["text"])) && is.len() == known.len() && is.iter().all(|p| known.contains(p)) { return Ok(()) }
        let words = list(&from["words"]).iter().cloned().chain(said(&is)).collect();
        grow(idea, from["id"].as_i64().unwrap_or(0), made(is, words), &name)?;
        idea["map"] = json!({ "folder": folder, "v": idea["current"] });
        for question in open {
            if !list(&idea["open"]).iter().any(|o| o["q"] == question["q"]) { push(&mut idea["open"], question) }
        }
        Ok(())
    })
}

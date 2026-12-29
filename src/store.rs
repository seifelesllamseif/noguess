//! The ideas: a file each, in a folder of the person's own, changed one at a time.
use crate::handover::{Brought, bare, heard, same, told_as, was_asked};
use crate::helpers::{flat, held, list, now, parse, push, secret, tell, text};
use crate::idea::{MAPPED, fills, grow, hold, mark, points, score, version};
use crate::local::place;
use serde_json::{Map, Value};
use std::cmp::Reverse;
use std::fs::{self, File};
use std::io::{self, ErrorKind, Write};
use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

pub fn dir() -> PathBuf {
    let set = std::env::var_os("NOGUESS_DIR").filter(|dir| !dir.is_empty()).map(PathBuf::from);
    let dir = set.unwrap_or_else(|| std::env::home_dir().unwrap_or_default().join(".noguess"));
    std::path::absolute(&dir).unwrap_or(dir)
}

/// The folder of the ideas, which nobody else on this computer can read.
pub fn make() -> io::Result<()> {
    fs::DirBuilder::new().recursive(true).mode(0o700).create(dir())
}

/// The key to the ideas: the same one for as long as they are there, so that a page left open goes on.
pub fn key() -> Option<String> {
    fs::read_to_string(dir().join(".key")).ok().filter(|key| re!(r"^[0-9a-f]{32}$").is_match(key))
}

/// Makes ready to keep ideas, for the one noguess that does: clears away what an end halfway left, and gives the key, or a new one.
pub fn open() -> io::Result<String> {
    for file in fs::read_dir(dir())?.flatten() {
        if re!(r"\.json\.[0-9a-f]{32}\.half$").is_match(&file.file_name().to_string_lossy()) { let _ = fs::remove_file(file.path()); }
    }
    if let Some(key) = key() { return Ok(key) }
    let key = secret();
    File::options().write(true).create(true).truncate(true).mode(0o600).open(dir().join(".key"))?.write_all(key.as_bytes())?;
    Ok(key)
}

fn file(id: &str) -> Result<PathBuf, String> {
    if re!(r"^[A-Za-z0-9_-]+$").is_match(id) { Ok(dir().join(format!("{id}.json"))) } else { Err("No such idea".into()) }
}

/// What went wrong with a file, by its name: guests are told too, and where the folder is would be more than they may know.
fn wrong(file: &Path, what: &str) -> String {
    format!("{} cannot be {what}", file.file_name().unwrap_or_default().display())
}

fn write(idea: Value) -> Result<Value, String> {
    let file = file(text(&idea["id"]))?;
    // Beside it first, and down to the disk: a crash halfway, a full disk or no more power leaves the old file whole.
    let half = file.with_extension(format!("json.{}.half", secret()));
    let whole = File::create(&half).and_then(|mut to| { to.write_all(format!("{idea:#}").as_bytes())?; to.sync_all() });
    let done = whole.and_then(|()| fs::rename(&half, &file));
    if done.is_err() { let _ = fs::remove_file(half); }
    done.map(|()| idea).map_err(|e| wrong(&file, &format!("saved: {e}")))
}

pub fn get(id: &str) -> Result<Value, String> {
    let file = file(id)?;
    let broken = |why: &str| wrong(&file, &format!("read: {why}"));
    let said = fs::read_to_string(&file).map_err(|e| if e.kind() == ErrorKind::NotFound { "No such idea".into() } else { broken(&e.to_string()) })?;
    let mut idea = parse(&said).map_err(|e| broken(&e.to_string()))?;
    hold(&mut idea);
    if list(&idea["versions"]).iter().any(Value::is_object) { Ok(idea) } else { Err(broken("there is no idea in it")) }
}

/// One that is broken hides no other.
fn ideas() -> Vec<Value> {
    let names = fs::read_dir(dir()).into_iter().flatten().flatten().map(|e| e.file_name().to_string_lossy().into_owned());
    names.filter_map(|name| get(name.strip_suffix(".json")?).inspect_err(|e| tell(e)).ok()).collect()
}

/// A row for each, the one that changed last first.
pub fn all() -> Value {
    let mut all = ideas();
    all.sort_by_cached_key(|idea| Reverse(list(&idea["versions"]).last().map(|v| text(&v["at"]).to_string())));
    all.iter().map(|idea| {
        let now = version(idea, idea["current"].as_i64().unwrap_or(0)).unwrap_or(&Value::Null);
        json!({ "id": idea["id"], "name": idea["name"], "state": idea["state"], "fills": fills(now), "score": score(idea, now), "folder": if idea["map"]["off"] == true { &Value::Null } else { &idea["map"]["folder"] } })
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
    let mut how = Some(how);
    changed(id, &mut |idea| how.take().map_or(Ok(()), |how| how(idea)))
}
/// One for all of them.
fn changed(id: &str, how: &mut dyn FnMut(&mut Value) -> Result<(), String>) -> Result<Value, String> {
    let _one = held(&CHANGE);
    let mut idea = get(id)?;
    how(&mut idea)?;
    hold(&mut idea);
    write(idea)
}
static CHANGE: Mutex<()> = Mutex::new(());

/// Takes an idea away for good. What was at it is over: a change that comes later finds nothing, and brings nothing back.
pub fn delete(id: &str) -> Result<(), String> {
    let (_one, file) = (held(&CHANGE), file(id)?);
    // Another page may have done so already.
    fs::remove_file(&file).or_else(|e| if e.kind() == ErrorKind::NotFound { Ok(()) } else { Err(wrong(&file, &format!("deleted: {e}"))) })
}

/// No other idea has a project where this one just made its own: there is one map in a folder, and theirs was thrown away.
pub fn alone(idea: &Value) {
    for other in ideas().iter().filter(|other| other["id"] != idea["id"] && other["map"]["folder"] == idea["map"]["folder"]) {
        let _ = change(text(&other["id"]), |other| { if let Some(other) = other.as_object_mut() { other.shift_remove("map"); } Ok(()) });
    }
}

/// The idea that is built in a folder: one that was unlinked from it only where there is no other. Where none is, it is the one of that name
/// whose own project is not there any more: the folder was moved, or is called something else now.
pub fn built(folder: &str, name: &str) -> Option<Value> {
    let gone = |idea: &Value| idea["map"]["folder"].as_str().and_then(|was| place(was).ok()).is_some_and(|was| !was.join("map").exists());
    let all = ideas().into_iter().filter(|idea| idea["map"]["folder"] == folder || idea["name"] == name && gone(idea));
    all.min_by_key(|idea| (idea["map"]["folder"] != folder, idea["map"]["off"] == true))
}

/// What a project's map says, as an idea: a new one, or the next version of the one that is built there.
pub fn receive(Brought { folder, name, text: says, points: all, open, next, research, told }: Brought) -> Result<Value, String> {
    // Two pages that bring the same one in at once get one idea.
    static ONE: Mutex<()> = Mutex::new(());
    let _one = held(&ONE);
    let said = |points: &[Value]| -> Vec<Value> {
        let own: Vec<&str> = points.iter().filter(|p| p["from"] == "map").map(|p| text(&p["text"])).collect();
        if own.is_empty() { vec![] } else { vec![json!({ "asked": MAPPED, "said": own.join("\n") })] }
    };
    let made = |points: Vec<Value>, words: Vec<Value>| json!({ "title": "From its map", "change": "What the map of the project says.", "text": says, "words": words, "sheet": mark(json!({ "points": points, "next": next }), &says) });
    let Some(had) = built(&folder, &name) else {
        let mut idea = json!({ "id": &secret()[..8], "name": name, "state": "shaping", "current": 1, "open": open, "map": { "folder": folder, "v": 1, "told": told }, "versions": [{ "id": 1, "parent": null, "at": now() }] });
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
        let there = |all: &[Value], p: &Value| all.iter().any(|x| x["part"] == p["part"] && bare(text(&x["text"])) == bare(text(&p["text"])));
        let mut is: Vec<Value> = vec![];
        // What the person said here stays their own word where the map still says the same, or nothing but what it was told before they said it.
        for p in &all {
            let (guess, mut p) = (p["basis"] == "guess", p.clone());
            // A guess that a night here took out since is no news, and what that put there (below) stays.
            if guess && told_as(idea, &p).is_some() && !there(known, &p) { continue }
            // One that somebody put into another part there is the one here whose words its own part has no more.
            let same = known.iter().filter(|x| bare(text(&x["text"])) == text(&p["text"]) && (x["part"] == p["part"] || !all.iter().any(|q| q["part"] == x["part"] && q["text"] == p["text"])));
            if let Some(here) = same.min_by_key(|x| x["part"] != p["part"]) {
                let mut mine = here.clone();
                mine["part"] = p["part"].take();
                if (mine["basis"] == "guess") == guess || told_as(idea, here) == Some(guess) { p = mine }
                // It is all that it was here, but for who knows it.
                else { for (key, is) in mine.as_object().into_iter().flatten() { if !["basis", "by", "from", "night"].contains(&key.as_str()) { p[key.as_str()] = is.clone() } } }
            }
            is.push(p);
        }
        for x in known { if (x["part"] == "hard" || x["now"] == true) && told_as(idea, x).is_none() && !there(&all, x) { is.push(x.clone()) } }
        // One that it was told of, or asked before, and that is not open any more was answered here.
        let new: Vec<Value> = open.into_iter().filter(|new| !was_asked(idea, text(&new["q"])) && !list(&idea["open"]).iter().any(|had| same(text(&had["q"]), text(&new["q"])))).collect();
        let still = flat(&says) == flat(text(&from["text"])) && is.len() == known.len() && is.iter().all(|p| known.contains(p));
        let told = heard(idea, told);
        for question in new { push(&mut idea["open"], question) }
        if !still {
            let words = list(&from["words"]).iter().cloned().chain(said(&is)).collect();
            grow(idea, from["id"].as_i64().unwrap_or(0), made(is, words), &name)?;
            idea["map"]["v"] = idea["current"].clone();
        }
        // An earlier noguess kept nothing of what was done there since, which this does not say either: that is known once it is told again.
        if !still || idea["map"]["told"].is_object() { idea["map"]["told"] = told }
        idea["map"]["folder"] = folder.into();
        if let Some(map) = idea["map"].as_object_mut() { map.shift_remove("off"); }
        Ok(())
    })
}

//! Hands an idea over to nomiss as the map of its project, and reads such a map back as an idea. A guess goes in as something to confirm,
//! never as decided, and nothing in a map that is there is written over.
use crate::helpers::{flat, list, plain, push, secret, text};
use crate::idea::{self, Since, amount, each, finds, numbers, points, research, roots, since, version};
use crate::local::{place, short};
use crate::think::sum;
use serde_json::Value;
use std::collections::VecDeque;
use std::fs;
use std::ops::Range;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant, SystemTime};

/// The step of a nomiss map each part of an idea belongs to, and the version nomiss had its guidance for that step at, as of 0.3.1: when it
/// raises one, its check only asks to read that step again.
const STEPS: [(&str, &str, u8); 6] = [
    ("problem", "01-idea/problem", 1), ("who", "01-idea/target-audience", 1), ("what", "01-idea/initial-concept", 1),
    ("instead", "01-idea/existing-alternatives", 2), ("why", "01-idea/value-proposition", 1), ("risk", "01-idea/assumptions", 1),
];
const CONCEPT: &str = "01-idea/initial-concept";
const UNKNOWN: &str = "02-discovery/unknowns";
const MARKET: &str = "02-discovery/market-research";
const TRIED: &str = "02-discovery/validation-experiments";
const SUM: &str = "02-discovery/business-feasibility";

// What is written here is what `bring` reads again: a line and its pattern belong together.
const ONLY: &str = "Only an idea so far: nothing is built, and ==what is marked to confirm is a guess==.";
const SURE: &str = "Confirm with the user: ";
const FOUND: &str = "Found on the web: ";
const MADE: &str = "A guess from what was found on the web: ";
/// What an earlier noguess wrote, which looked on no page.
const EARLIER: &str = "Found on the web, not checked: ";
const ASK: &str = "Ask the user: ";
const FIND: &str = "Find out: ";
const GAP: &str = "What nobody seems to do yet, by a web search on";
const NOW: &str = "Write in the Decision what the idea says now: ";
const MAYBE: &str = "Confirm with the user, then write in the Decision, what the idea says now: ";
const GONE: &str = "Take out of the Decision what the idea no longer says: ";
const TEXT: &str = "Say in MAP.md what the project is now: ";
const HOW_MUCH: &str = "Find out how much it really is: ";
const WENT_OVER: &str = "Go over the step's Done when lines: nobody has checked them yet.";

/// One line each: a heading, a comment or a `---` in someone's text must not become the file's own.
fn line(s: &str) -> String {
    flat(s).replace("<!--", "<! --")
}

fn step(decision: &[String], tasks: &[String], notes: &[String], guidance: u8) -> String {
    let part = |name: &str, lines: &[String]| if lines.is_empty() { String::new() } else { format!("\n## {name}\n\n{}\n", lines.iter().map(|s| format!("- {}", line(s))).collect::<Vec<_>>().join("\n")) };
    format!("---\nstatus: in-progress\nby: noguess\nguidance: {guidance}\n---\n{}{}{}", part("Decision", decision), part("Tasks", tasks), part("Notes", notes))
}

fn unknowns(idea: &Value, v: &Value) -> Vec<String> {
    list(&idea["open"]).iter().map(|o| format!("{ASK}{}", text(&o["q"]))).chain(list(&v["sheet"]["next"]).iter().map(|n| format!("{FIND}{}", text(n)))).collect()
}

/// The page of a find, the day that is from, and its own words: none where nobody looked for them, or they only say that something is not known.
fn source(f: &Value) -> String {
    let date = Some(text(&f["date"])).filter(|date| !date.is_empty()).map_or(String::new(), |date| format!(" from {date}"));
    let quote = Some(text(&f["quote"])).filter(|quote| !quote.is_empty() && f["unknown"] != true).map_or(String::new(), |quote| format!(": \"{quote}\""));
    format!("({}){date}{quote}", text(&f["url"]))
}

/// The same read again: what the line says before that, and the find.
fn sourced(line: &str) -> Option<(&str, Value)> {
    let at = re!(r#"(?i)^(.+?) \((https?://\S+)\)(?: from (\d{4}-\d\d-\d\d))?(?:: "(.+)")?$"#).captures(line)?;
    let mut find = json!({ "url": at[2] });
    for (key, n) in [("date", 3), ("quote", 4)] { if let Some(is) = at.get(n) { find[key] = is.as_str().into() } }
    Some((at.get(1)?.as_str(), find))
}

fn noted((kind, f): (&str, &Value)) -> String {
    format!("{} {}", idea::line(kind, f), source(f))
}

/// Where a point comes from, for the notes of its step: nothing where that is the person, or nobody.
fn shown(p: &Value) -> Option<String> {
    let (says, by) = (text(&p["text"]), text(&p["by"]));
    match text(&p["basis"]) {
        "said" if by.is_empty() => None,
        "said" => Some(format!("{by} said so: {says}")),
        "found" => Some(format!("{FOUND}{says} {}", source(p))),
        _ if p["url"].is_null() => None,
        _ => Some(format!("{MADE}{says} {}", source(p))),
    }
}

fn day(at: &Value) -> &str {
    text(at).get(..10).unwrap_or("")
}

/// What was tried out in the real world, and what is being tried: what counts as yes and as no stands there before anyone knows which it is.
fn tried(idea: &Value, v: &Value) -> Option<String> {
    let is = |what: &Value, of: &Value, was: &str| format!("\"{}\", to see whether this is right: \"{}\". Yes {was} \"{}\", no {was} \"{}\".", text(what), text(&of["about"]), text(&of["yes"]), text(&of["no"]));
    let mut all: Vec<String> = list(&v["words"]).iter().filter(|w| w["tried"] == true)
        .map(|w| format!("Tried out: {} What came of it: {}", is(&w["asked"], w, "was"), text(&w["said"]))).collect();
    let mut tasks = vec![WENT_OVER.to_string()];
    let it = &idea["try"];
    if !it["since"].is_null() {
        all.push(format!("Being tried out since {}: {}", day(&it["since"]), is(&it["do"], it, "is")));
        tasks.insert(0, format!("Write in the Decision what came of it: {}", text(&it["do"])));
    }
    (!all.is_empty()).then(|| step(&all, &tasks, &[], 1))
}

/// The idea as a sum: its lines, which of its numbers are a guess still, and the page of each that has one.
fn summed(idea: &Value, v: &Value) -> Option<String> {
    let of = numbers(idea, v)?;
    let mut all: Vec<&Value> = vec![];
    for n in each(of) { if !all.iter().any(|had| had["name"] == n["name"]) { all.push(n) } }
    let decision = [format!("A sum to see what it hangs on, not what it will be: {} ({}). ==What is marked guess is one==.", text(&of["title"]), text(&of["unit"]))].into_iter().chain(sum(of));
    let tasks = all.iter().filter(|n| n["basis"] == "guess").map(|n| format!("{HOW_MUCH}{}. {}", amount(n), text(&n["how"]))).chain([WENT_OVER.into()]);
    let notes = all.iter().filter(|n| !n["url"].is_null()).map(|n| format!("{}{}: {} {}", if n["basis"] == "guess" { MADE } else { FOUND }, amount(n), text(&n["says"]), source(n)));
    Some(step(&decision.collect::<Vec<_>>(), &tasks.collect::<Vec<_>>(), &notes.collect::<Vec<_>>(), 1))
}

/// The nomiss map an idea starts with: its files, each by its path. Every step stays open.
fn map(idea: &Value, v: &Value) -> Result<Vec<(String, String)>, String> {
    if !v["sheet"].is_object() { return Err("This version was not read yet".into()) }
    let about: Vec<String> = text(&v["text"]).lines().map(line).filter(|p| !p.is_empty()).map(|p| if ["#", "```", "~~~"].iter().any(|mark| p.starts_with(mark)) { format!("\\{p}") } else { p }).collect();
    let mut files = vec![("MAP.md".to_string(), format!("---
stage: 1   # the furthest phase reached; raise it as the project moves
steps: all   # every step counts; fit: only those that fit the lines below, and the others join as the project grows
types: []   # what it ships; nomiss scan has the list
situation: ask   # who uses it and what hangs on it: nomiss scan has the questions for the user
review: all   # every done step counts once someone who did not do the work checks it; key or none to relax
auto: true   # agents decide in place of asking and list what they decided for you to go over; false: they ask you
---

# {}

{}

{ONLY}
", line(text(&idea["name"])), about.join("\n\n")))];
    for (part, path, guidance) in STEPS {
        let own: Vec<&Value> = points(v).iter().filter(|p| p["part"] == part).collect();
        if own.is_empty() { continue }
        let tasks: Vec<String> = own.iter().filter(|p| p["basis"] == "guess").map(|p| format!("{SURE}{}", text(&p["text"]))).chain([WENT_OVER.into()]).collect();
        files.push((path.into(), step(&own.iter().map(|p| text(&p["text"]).to_string()).collect::<Vec<_>>(), &tasks, &own.iter().filter_map(|p| shown(p)).collect::<Vec<_>>(), guidance)));
    }
    let open = unknowns(idea, v);
    if !open.is_empty() { files.push((UNKNOWN.into(), step(&[], &open, &[], 1))) }
    if let Some(found) = research(idea, v) {
        let (gap, at) = (text(&found["gap"]), day(&found["at"]));
        let decision = if gap.is_empty() { format!("A web search was made on {at}; what it found is under Notes.") } else { format!("{GAP} {at}: {gap}") };
        files.push((MARKET.into(), step(&[decision], &["Confirm with the user: they agree with what the search found.".into(), "Use the closest of these by hand: nobody has yet.".into()], &finds(found).map(noted).collect::<Vec<_>>(), 1)));
    }
    for (path, body) in [(TRIED, tried(idea, v)), (SUM, summed(idea, v))] { if let Some(body) = body { files.push((path.into(), body)) } }
    for (path, _) in &mut files[1..] { path.push_str(".md") }
    Ok(files)
}

/// A file of the project's own map, or none where there is none. One that a link leads elsewhere is not the project's.
fn own(at: &Path, path: &str) -> Result<Option<String>, String> {
    let (map, file) = (at.join("map"), at.join("map").join(path));
    let there = file.ancestors().find(|part| part.symlink_metadata().is_ok()).unwrap_or(&file);
    if !there.starts_with(&map) { return Ok(None) }
    if !there.canonicalize().is_ok_and(|real| real.starts_with(&map)) { return Err(format!("{} leads out of the project. Nothing was changed.", file.display())) }
    if there != file { return Ok(None) }
    // A cloned project can hold, under any name, a device that never ends or a file larger than memory.
    let whole = fs::metadata(&file).ok().filter(|is| is.is_file() && is.len() < 16 << 20).and_then(|_| fs::read_to_string(&file).ok());
    whole.map(Some).ok_or(format!("{} cannot be read", file.display()))
}

fn is_fence(row: &str) -> bool {
    ["```", "~~~"].iter().any(|mark| row.trim_start().starts_with(mark))
}

/// Which lines begin a section: none in a code sample.
fn heads(rows: &[impl AsRef<str>]) -> Vec<usize> {
    let mut code = false;
    rows.iter().enumerate().filter(|(_, row)| { let row = row.as_ref(); if is_fence(row) { code = !code } !code && row.starts_with("## ") }).map(|(at, _)| at).collect()
}

fn named(row: &str) -> &str {
    row.get(3..).unwrap_or("").trim()
}

/// Where a section's lines are.
fn section(rows: &[impl AsRef<str>], name: &str) -> Option<Range<usize>> {
    let all = heads(rows);
    let i = all.iter().rposition(|&at| named(rows[at].as_ref()) == name)?;
    Some(all[i] + 1..all.get(i + 1).copied().unwrap_or(rows.len()))
}

/// A text without the marks a map writes it with.
pub fn bare(s: &str) -> String {
    let s = re!(r"!?\[([^\]]*)\]\([^)\s]*\)").replace_all(s, "$1");
    let s = flat(&re!(r"==|\*\*|`").replace_all(&s, ""));
    s.strip_prefix('\\').map(|s| s.trim().to_string()).unwrap_or(s)
}

struct Said {
    text: String,
    done: bool,
    at: usize,
}

/// What the lines of a file say, one by one: each item of a list, each paragraph, and what each row of a table is about.
fn statements(rows: &[impl AsRef<str>], within: Range<usize>) -> Vec<Said> {
    let mut out: Vec<Said> = vec![];
    let (mut open, mut code, mut hidden) = (false, false, false);
    for at in within {
        // A comment is no part of what it says, on one line or on many.
        let mut row = re!(r"<!--.*?-->").replace_all(rows[at].as_ref(), "").into_owned();
        if hidden {
            let Some((_, rest)) = row.split_once("-->") else { continue };
            (row, hidden) = (rest.to_string(), false);
        }
        if let Some((before, _)) = row.split_once("<!--") { (row, hidden) = (before.to_string(), true) }
        if is_fence(&row) { (code, open) = (!code, false); continue }
        if code { continue }
        if let Some(item) = re!(r"^\s*(?:[-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?").captures(&row) {
            out.push(Said { text: row[item[0].len()..].into(), done: item.get(1).is_some_and(|mark| mark.as_str() != " "), at });
            open = true;
        } else if row.trim().is_empty() || row.starts_with('#') {
            open = false;
        } else if row.trim_start().starts_with('|') {
            open = false;
            // The line under the names of the columns: they say nothing by themselves.
            if row.chars().all(|c| c.is_whitespace() || "|:-".contains(c)) { out.pop(); } else { out.push(Said { text: row.split('|').nth(1).unwrap_or("").into(), done: false, at }) }
        } else if open && let Some(last) = out.last_mut() {
            last.text += " ";
            last.text += &row;
        } else {
            out.push(Said { text: row, done: false, at });
            open = true;
        }
    }
    // What only leads into a list says nothing by itself.
    out.into_iter().map(|said| Said { text: bare(&said.text), ..said }).filter(|said| !said.text.is_empty() && !said.text.ends_with(':')).collect()
}

/// A file of a map, read the way nomiss reads it.
struct File {
    head: String,
    rows: Vec<String>,
}

fn parse(raw: &str) -> File {
    let raw = raw.replace("\r\n", "\n").replace('\r', "\n");
    let rest = raw.strip_prefix('\u{feff}').unwrap_or(&raw).strip_prefix("---\n").unwrap_or("");
    let end = rest.match_indices("\n---").map(|(at, _)| at).find(|at| matches!(rest.as_bytes().get(at + 4), None | Some(b'\n')));
    let (head, body) = end.map_or(("", ""), |at| (&rest[..at], rest.get(at + 5..).unwrap_or("")));
    File { head: head.into(), rows: body.split('\n').map(String::from).collect() }
}

impl File {
    fn has(&self, key: &str) -> &str {
        self.head.lines().find_map(|line| line.strip_prefix(key)?.strip_prefix(':')).and_then(|value| value.split('#').next()).unwrap_or("").trim()
    }
    fn says(&self, name: &str) -> Vec<Said> {
        section(&self.rows, name).map_or(vec![], |within| statements(&self.rows, within))
    }
    /// What is still to do in it.
    fn tasks(&self) -> Vec<String> {
        self.says("Tasks").into_iter().filter(|task| !task.done).map(|task| task.text).collect()
    }
    fn before(&self) -> usize {
        heads(&self.rows).first().copied().unwrap_or(self.rows.len())
    }
    fn title(&self) -> String {
        self.rows[..self.before()].iter().find_map(|row| row.strip_prefix('#').filter(|row| row.starts_with([' ', '\t']))).map_or(String::new(), bare)
    }
}

/// What a map says of the idea behind its project.
pub struct Brought {
    pub folder: String,
    pub name: String,
    pub text: String,
    pub points: Vec<Value>,
    pub open: Vec<Value>,
    pub next: Vec<String>,
    pub research: Option<Value>,
}

/// What nobody could answer yet: "Ask the user: Who pays?", "Question for the owner: …" and "Ask the user whether …".
fn asks(open: &mut Vec<Value>, tasks: &[String]) {
    for task in tasks {
        let Some(found) = re!(r"(?i)^(?:ask|questions? for) the (?:user|owner|person)\b[:,]?\s*(.+)$").captures(task) else { continue };
        let mut q = found[1].chars();
        let q: String = q.next().into_iter().flat_map(char::to_uppercase).chain(q).collect();
        if !open.iter().any(|o| text(&o["q"]).to_lowercase() == q.to_lowercase()) { open.push(json!({ "q": q, "how": "later" })) }
    }
}

/// What the nomiss map in a project's folder says of the idea behind it. It reads, and asks no AI.
pub fn bring(folder: &str) -> Result<Brought, String> {
    let mut at = place(folder)?;
    if at.ends_with("map") && at.join("MAP.md").exists() { at.pop(); }
    let main = parse(&own(&at, "MAP.md")?.ok_or(format!("No nomiss map in {}", short(&at)))?);
    let product = main.has("product");
    if !product.is_empty() { return Err(format!("Bring in {}, which has its main map", short(&place(&at.join(product).to_string_lossy())?))) }

    let (mut all, mut open) = (vec![], vec![]);
    let about: Vec<String> = statements(&main.rows, 0..main.before()).into_iter().map(|s| s.text).filter(|s| *s != bare(ONLY) && s != "What this project is, in two or three sentences.").collect();
    let mut says = about.join("\n\n");
    for (part, path, _) in STEPS {
        let Some(raw) = own(&at, &format!("{path}.md"))? else { continue };
        let file = parse(&raw);
        let tasks = file.tasks();
        asks(&mut open, &tasks);
        // What was put off or does not apply has a reason for a decision, not a part of the idea.
        if ["not-started", "deferred", "n/a"].iter().any(|status| file.has("status").starts_with(status)) { continue }
        // What the idea said last that nobody has worked into the map yet.
        let after = |start: &str| tasks.iter().filter_map(|t| t.strip_prefix(start).map(String::from)).collect::<Vec<_>>();
        let (sure, maybe, gone) = (after(NOW), after(MAYBE), after(GONE));
        let now: Vec<String> = [sure.clone(), maybe.clone()].concat();
        if let Some(is) = after(TEXT).into_iter().next() { says = is }
        let decided = file.says("Decision").into_iter().map(|s| s.text).filter(|s| !gone.contains(s) && !now.contains(s));
        let lines: Vec<String> = decided.chain(now.clone()).collect();
        let confirms: Vec<&String> = tasks.iter().filter(|t| !t.starts_with(MAYBE) && re!(r"(?i)\bconfirm\b.{0,30}\bwith the (user|owner|person)\b").is_match(t)).collect();
        let confirmed = |line: &str| confirms.iter().any(|t| t.strip_prefix(SURE) == Some(line));
        // Where something is still to be confirmed and nothing says which line it is, none of them passes for known. Nor does what a map
        // assumes: only what was written here says of each line whether someone knows it.
        let none = !file.says("For now").is_empty() || confirms.iter().any(|t| !lines.iter().any(|line| t.strip_prefix(SURE) == Some(line))) || part == "risk" && file.has("by") != "noguess";
        let notes = file.says("Notes");
        for line in &lines {
            let from = |start: &str| notes.iter().find_map(|n| sourced(n.text.strip_prefix(start)?).filter(|(says, _)| says == line)).map(|(_, find)| find);
            let find = from(FOUND).or(from(EARLIER));
            // What nobody looked for on its page is a guess, whatever it was called when it was written down.
            let guess = maybe.contains(line) || !sure.contains(line) && (none || confirmed(line)) || find.as_ref().is_some_and(|find| find["quote"].is_null());
            let basis = if guess { "guess" } else if find.is_some() { "found" } else { "said" };
            let mut point = if guess { find.or(from(MADE)) } else { find }.unwrap_or(json!({}));
            (point["part"], point["text"], point["basis"]) = (part.into(), line.as_str().into(), basis.into());
            if basis == "said" { point["from"] = "map".into() }
            all.push(point);
        }
    }
    if says.is_empty() {
        let of = |part: &str| all.iter().filter(|p| p["part"] == part).map(|p| text(&p["text"])).collect::<Vec<_>>().join(" ");
        says = Some(of("what")).filter(|s| !s.is_empty()).unwrap_or(of("problem"));
    }
    if says.is_empty() { return Err(format!("The map in {} is still empty", short(&at))) }

    let left = parse(&own(&at, &format!("{UNKNOWN}.md"))?.unwrap_or_default()).tasks();
    asks(&mut open, &left);
    let next = left.iter().filter(|t| !re!(r"(?i)^(ask|questions? for) the ").is_match(t)).map(|t| t.strip_prefix(FIND).unwrap_or(t).to_string()).take(3).collect();
    let name = Some(main.title()).filter(|title| !title.is_empty()).unwrap_or_else(|| at.file_name().unwrap_or_default().to_string_lossy().into_owned());
    Ok(Brought { folder: short(&at), name, text: says, points: all, open, next, research: seen(&parse(&own(&at, &format!("{MARKET}.md"))?.unwrap_or_default())) })
}

/// What an earlier search found, where it is written the way it is written here.
fn seen(file: &File) -> Option<Value> {
    let mut found = json!({ "at": "", "others": [], "support": [], "against": [], "gap": "", "answers": [] });
    let mut some = false;
    for said in file.says("Notes") {
        let Some((says, mut find)) = sourced(&said.text) else { continue };
        let Some(is) = re!(r#"^(Does this already|For it|Against it|Looked up)(?:, "(.+?)")?: (.+)$"#).captures(says) else { continue };
        let kind = match &is[1] { "For it" => "support", "Against it" => "against", "Looked up" => "answers", _ => "others" };
        find["text"] = is[3].into();
        // One against it can be the answer to a question.
        match (kind, is.get(2).map_or("", |name| name.as_str())) { ("others", name) => find["name"] = name.into(), ("support", _) | ("against", "") => {}, (_, q) => find["q"] = q.into() }
        push(&mut found[kind], find);
        some = true;
    }
    let decision = file.says("Decision").into_iter().next()?.text;
    let made = re!(r"by a web search on (\d{4}-\d\d-\d\d): (.+)$").captures(&decision).or_else(|| re!(r"was made on (\d{4}-\d\d-\d\d)()").captures(&decision))?;
    (found["at"], found["gap"]) = (format!("{}T12:00:00.000Z", &made[1]).into(), made[2].into());
    some.then_some(found)
}

/// Lines at the end of a section, which is made where there is none: before the first of `later`, or last. Each line there is stays as it is.
fn add(raw: String, name: &str, later: &[&str], says: &[String]) -> String {
    let end = if raw.contains("\r\n") { "\r" } else { "" };
    let mut rows: Vec<String> = raw.trim_end_matches('\n').split('\n').map(String::from).collect();
    let item = |row: &str| re!(r"^[-*+]\s+(?:\[[ xX]\]\s+)?").replace(row.trim(), "").into_owned();
    let have: Vec<String> = rows.iter().map(|row| item(row)).collect();
    let mut new: Vec<String> = says.iter().map(|s| format!("- {}", line(s))).filter(|row| !have.contains(&item(row))).map(|row| row + end).collect();
    if new.is_empty() { return raw }
    if let Some(last) = rows.last_mut().filter(|last| !last.ends_with(end)) { last.push_str(end) }
    let empty = end.to_string();
    if let Some(within) = section(&rows, name) {
        let at = rows[within.clone()].iter().rposition(|row| !row.trim().is_empty()).map_or(within.start, |last| within.start + last + 1);
        if at == within.start { new.insert(0, empty) }
        rows.splice(at..at, new);
    } else {
        let next = heads(&rows).into_iter().find(|&at| later.contains(&named(&rows[at])));
        new.splice(0..0, [format!("## {name}{end}"), empty.clone()]);
        match next { Some(_) => new.push(empty), None => new.insert(0, empty) }
        let at = next.unwrap_or(rows.len());
        rows.splice(at..at, new);
    }
    rows.join("\n") + "\n"
}

/// Work reopens a step, as nomiss does it. One that waits for something goes on waiting.
fn reopen(file: &str) -> String {
    let mut head = file.starts_with("---") || file.starts_with("\u{feff}---");
    let mut rows = vec![];
    for (at, row) in file.split('\n').enumerate() {
        if at > 0 && row.starts_with("---") { head = false }
        let Some(value) = row.strip_prefix("status:").filter(|_| head) else { rows.push(row.to_string()); continue };
        let word = value.trim_start_matches([' ', '\t']);
        let closed = ["done", "deferred", "n/a", "not-started"].iter().find(|status| word.strip_prefix(**status).is_some_and(|rest| rest.is_empty() || rest.starts_with(char::is_whitespace)));
        rows.push(closed.map_or(row.to_string(), |status| format!("status:{}in-progress{}", &value[..value.len() - word.len()], &word[status.len()..])));
        head = false;
    }
    rows.join("\n")
}

/// Tells a map that is there what the idea says by now, as work for the step it belongs to. Nothing in it is written over: an agent works each
/// line in, next to all that was decided since.
fn tell(idea: &Value, v: &Value, at: &Path, files: &[(String, String)]) -> Result<(), String> {
    let was = version(idea, idea["map"]["v"].as_i64().unwrap_or(0))?;
    let (Since { fresh, sure, gone }, found, old) = (since(was, v), research(idea, v), roots(idea, was));
    let why: Vec<&str> = roots(idea, v).into_iter().filter(|x| !old.iter().any(|y| y["id"] == x["id"])).map(|x| text(&x["change"])).collect();
    let why = if why.is_empty() { "It went back to an earlier version.".into() } else { why.into_iter().rev().collect::<Vec<_>>().join(" ") };
    let other = line(text(&was["text"])) != line(text(&v["text"]));
    // What it says already is nothing to tell it again. A question may stand in any of its steps.
    let has = bring(&at.to_string_lossy())?;
    let fresh: Vec<&Value> = fresh.into_iter().filter(|p| !has.points.iter().any(|had| had["part"] == p["part"] && had["text"] == bare(text(&p["text"])) && (had["basis"] == "guess") == (p["basis"] == "guess"))).collect();
    let asked: Vec<String> = has.open.iter().map(|o| format!("{ASK}{}", text(&o["q"]))).chain(has.next.iter().map(|n| format!("{FIND}{n}"))).collect();
    let was_told = |line: &str| list(&idea["map"]["told"]).iter().any(|told| told == line);
    let mut out = vec![];
    for step_ in STEPS.map(|(_, path, _)| path).into_iter().chain([UNKNOWN, MARKET, TRIED, SUM]) {
        let path = format!("{step_}.md");
        let there = own(at, &path)?;
        let given = files.iter().find(|(file, _)| *file == path).map(|(_, body)| body.clone());
        // What the whole file would say now that the one there does not, and that it was not told before: somebody may have put it right since.
        let news = |name: &str| -> Vec<String> {
            let had: Vec<String> = there.as_deref().map(all_of).unwrap_or_default();
            given.as_deref().map(parse).iter().flat_map(|file| file.says(name)).map(|s| s.text).filter(|s| !was_told(s) && !had.iter().any(|had| had.ends_with(s))).collect()
        };
        let mine = |p: &&&Value| STEPS.iter().any(|(part, path, _)| p["part"] == *part && *path == step_);
        let says = |start: &str, p: &Value| format!("{start}{}", text(&p["text"]));
        let (mut tasks, mut notes): (Vec<String>, Vec<String>) = (vec![], vec![]);
        if let Some(there) = &there {
            match step_ {
                UNKNOWN => tasks = unknowns(idea, v).into_iter().filter(|s| !asked.contains(&bare(s))).collect(),
                MARKET => {
                    notes = found.into_iter().flat_map(finds).filter(|(_, f)| !there.contains(text(&f["url"]))).map(noted).collect();
                    if !notes.is_empty() { tasks.push("Go over what the last web search found, under Notes.".into()) }
                }
                TRIED | SUM => {
                    tasks = news("Decision").into_iter().map(|s| format!("{NOW}{s}")).chain(news("Tasks")).collect();
                    notes = news("Notes");
                }
                _ => {
                    tasks.extend(fresh.iter().filter(mine).map(|p| says(if p["basis"] == "guess" { MAYBE } else { NOW }, p)));
                    tasks.extend(gone.iter().filter(mine).map(|p| says(GONE, p)));
                    notes = fresh.iter().chain(&sure).filter(mine).filter_map(|p| shown(p)).collect();
                }
            }
        }
        if other && step_ == CONCEPT {
            tasks.insert(0, format!("{TEXT}{}", text(&v["text"])));
            notes.push(format!("The idea changed on {}: {why}", day(&v["at"])));
        }
        let mut now = there.clone().or(given.clone()).unwrap_or_default();
        if now.is_empty() && !tasks.is_empty() { now = step(&[], &[], &[], 1) }
        let more = add(now.clone(), "Tasks", &["Evidence", "Notes", "For the blueprint"], &tasks.iter().map(|t| format!("[ ] {t}")).collect::<Vec<_>>());
        now = add(if more == now { now } else { reopen(&more) }, "Notes", &["Evidence", "For the blueprint"], &notes);
        // What the person said is right by now is nothing to ask them again, nor is a number that is another one by now. A task that somebody
        // else wrote there, or wrote something to, is theirs.
        let mut rows: Vec<String> = now.split('\n').map(String::from).collect();
        let open = given.as_deref().map(parse).map_or(vec![], |file| file.tasks());
        for task in section(&rows, "Tasks").map_or(vec![], |within| statements(&rows, within)) {
            if !task.done && (sure.iter().filter(mine).any(|p| task.text == bare(&says(SURE, p))) || task.text.starts_with(HOW_MUCH) && was_told(&task.text) && !open.contains(&task.text)) { rows[task.at] = re!(r"^(\s*[-*+]\s+)(?:\[ \]\s+)?").replace(&rows[task.at], "${1}[x] ").into_owned() }
        }
        let now = rows.join("\n");
        if now != there.unwrap_or_default() { out.push((path, now)) }
    }
    for (path, now) in out {
        let file = at.join("map").join(path);
        let half = file.with_extension(format!("md.{}.half", secret()));
        let done = fs::create_dir_all(file.parent().unwrap_or(at)).and_then(|()| fs::write(&half, now)).and_then(|()| fs::rename(&half, &file));
        if done.is_err() { let _ = fs::remove_file(half); }
        done.map_err(|e| format!("{} cannot be saved: {e}", file.display()))?;
    }
    Ok(())
}

/// All that a file says, line by line.
fn all_of(file: &str) -> Vec<String> {
    let file = parse(file);
    ["Decision", "Tasks", "Notes"].iter().flat_map(|name| file.says(name)).map(|said| said.text).collect()
}

/// Writes the map into a project's folder, whole or not at all. One that is there is only added to, and only when it is this idea's. Gives what
/// the idea keeps of it: where it is, the version it is from, and what it was told of the numbers and of what was tried, which change within one.
pub fn hand(idea: &Value, v: &Value, at: &Path) -> Result<Value, String> {
    let (files, to) = (map(idea, v)?, at.join("map"));
    let told: Vec<String> = files.iter().filter(|(path, _)| [TRIED, SUM].iter().any(|step| path.starts_with(step))).flat_map(|(_, body)| all_of(body)).collect();
    let is = |at: &Path| json!({ "folder": short(at), "v": v["id"], "told": told });
    if to.exists() {
        // A project that was moved is where they say, once there is no map any more where it was.
        let was = idea["map"]["folder"].as_str().map(place).transpose()?;
        if was.is_none_or(|was| was != at && was.join("map").exists()) { return Err(format!("{} is there already", short(&to))) }
        return tell(idea, v, at, &files).map(|()| is(at));
    }
    let half = at.join(format!(".map-{}", secret()));
    let write = || {
        fs::create_dir_all(&half)?;
        for (path, body) in &files {
            let file = half.join(path);
            fs::create_dir_all(file.parent().unwrap_or(&half))?;
            fs::write(file, body)?;
        }
        fs::rename(&half, &to)
    };
    write().map_err(|e| { let _ = fs::remove_dir_all(&half); format!("{}: {e}", short(&to)) })?;
    Ok(is(&at.canonicalize().unwrap_or(at.into())))
}

/// The names in a folder, and which of them are folders.
fn inside(at: &Path) -> Vec<(String, bool)> {
    fs::read_dir(at).into_iter().flatten().flatten().map(|e| (e.file_name().to_string_lossy().into_owned(), e.file_type().is_ok_and(|kind| kind.is_dir()))).collect()
}

/// How long it looks for projects.
const PATIENCE: Duration = Duration::from_secs(1);

/// The projects with a map, the one that was worked on last first: a few folders deep in the person's own, and beside those that are known.
pub fn projects(known: &[String]) -> Value {
    // Where no project is, and on a Mac where it asks the person before a program may look.
    let is_not = |name: &str| re!(r"^(\.|(node_modules|Library|AppData|Applications|Desktop|Documents|Downloads|Pictures|Movies|Music|Public)$)").is_match(name);
    let near = known.iter().filter_map(|folder| Some((place(folder).ok()?.parent()?.to_path_buf(), 1, true)));
    // Near ones first, wherever it is by the end of its time.
    let mut left: VecDeque<(PathBuf, u8, bool)> = near.chain(place("~").ok().map(|home| (home, 4, true))).collect();
    let (mut found, since) = (vec![], Instant::now());
    while since.elapsed() < PATIENCE && let Some((at, deep, top)) = left.pop_front() {
        let all = inside(&at);
        let has = |name: &str| all.iter().any(|(is, _)| is == name);
        if has("map") && at.join("map/MAP.md").exists() {
            if !found.contains(&at) { found.push(at) }
        } else if deep > 0 && (top || !has(".git") && !has("package.json")) { // a project without a map holds no other
            left.extend(all.iter().filter(|(name, folder)| *folder && !is_not(name)).map(|(name, _)| (at.join(name), deep - 1, false)));
        }
    }
    let mut all: Vec<(SystemTime, Value)> = found.into_iter().filter_map(|at| {
        let map = parse(&own(&at, "MAP.md").ok().flatten().unwrap_or_default());
        // What says that its product has another map is no idea of its own.
        if !map.has("product").is_empty() { return None }
        let when = [".git/index", "map/MAP.md"].iter().filter_map(|file| fs::metadata(at.join(file)).ok()?.modified().ok()).max().unwrap_or(SystemTime::UNIX_EPOCH);
        let name = Some(map.title()).filter(|title| !title.is_empty()).unwrap_or_else(|| at.file_name().unwrap_or_default().to_string_lossy().into_owned());
        Some((when, json!({ "folder": short(&at), "name": name })))
    }).collect();
    all.sort_by_key(|(when, _)| std::cmp::Reverse(*when));
    all.into_iter().map(|(_, project)| project).collect()
}

/// A folder's name, as every tool can read it.
fn slug(name: &str) -> String {
    let name = plain(name).split(|c: char| !c.is_ascii_alphanumeric()).filter(|word| !word.is_empty()).collect::<Vec<_>>().join("-");
    if name.is_empty() { "my-idea".into() } else { name }
}

/// Where an idea is built, or would be, and whether that is there: its own project; or what they picked, which is the project itself unless it
/// only holds others; or a new folder beside the project that was worked on last.
pub fn spot(idea: &Value, picked: &str, known: &[String]) -> Result<Value, String> {
    if picked.is_empty() && let Some(folder) = idea["map"]["folder"].as_str() {
        return Ok(json!({ "folder": folder, "there": place(folder)?.join("map/MAP.md").exists() }));
    }
    let home = place("~")?;
    let at = if picked.is_empty() { beside(idea, known)? } else { place(picked)? };
    let all = inside(&at);
    let seen: Vec<_> = all.iter().filter(|(name, _)| !name.starts_with('.')).collect();
    let holds = picked.is_empty() || at == home || !seen.is_empty() && seen.iter().all(|(name, folder)| *folder && name != "map") && !all.iter().any(|(name, _)| name == ".git");
    if !holds { return Ok(json!({ "folder": short(&at), "there": true })) }
    let name = slug(text(&idea["name"]));
    let free = (1..).map(|n| at.join(if n > 1 { format!("{name}-{n}") } else { name.clone() })).find(|folder| !folder.exists()).unwrap_or(at);
    Ok(json!({ "folder": short(&free), "there": false }))
}

/// The folder its project is in, or the one that was worked on last, or their own.
pub fn beside(idea: &Value, known: &[String]) -> Result<PathBuf, String> {
    let last = || projects(known)[0]["folder"].as_str().map(String::from);
    let project = idea["map"]["folder"].as_str().map(String::from).or_else(last).map(|folder| place(&folder)).transpose()?;
    project.and_then(|at| at.parent().map(Path::to_path_buf)).map_or_else(|| place("~"), Ok)
}

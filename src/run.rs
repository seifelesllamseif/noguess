//! Runs other programs: Claude Code, with web search or with no tools at all, and what else this computer has. None goes on once nobody
//! waits for it, also when noguess itself ends.
use crate::helpers::{cut, held, list, parse, tell, text};
use serde_json::Value;
use std::cell::Cell;
use std::collections::HashSet;
use std::env;
use std::io::{self, BufRead, BufReader, Read, Write};
use std::os::unix::fs::PermissionsExt;
use std::os::unix::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{RecvTimeoutError, Sender, channel};
use std::thread;
use std::time::{Duration, Instant};

/// Said to the page, which answers it with where to get it.
pub const NO_CLAUDE: &str = "Get Claude Code first";
/// For work nobody can stop.
pub static NEVER: AtomicBool = AtomicBool::new(false);

/// How often it is asked whether to go on while a program is silent.
const TICK: Duration = Duration::from_millis(100);
/// What one said last may still be on its way when it is gone.
const LAST_WORDS: Duration = Duration::from_secs(2);
/// A longer line comes in pieces: no event is this long, and memory has an end.
const LONGEST_LINE: u64 = 8 << 20;

/// Where a program is. A file of its name that cannot be run is not it.
pub fn find(program: &str) -> Option<PathBuf> {
    let runs = |file: &PathBuf| file.metadata().is_ok_and(|is| is.is_file() && is.permissions().mode() & 0o111 > 0);
    if program.contains('/') { return Some(program.into()).filter(runs) }
    env::split_paths(&env::var_os("PATH")?).map(|dir| dir.join(program)).find(runs)
}

/// Held while a program starts, one at a time: a pipe that is just being made for one would be left open in the other.
pub static STARTS: Mutex<()> = Mutex::new(());

/// Starts a program with a group of its own, so that what it starts itself ends with it, and a helper that ends them all once the pipe to it
/// closes: when it is stopped, and when noguess ends in any way.
pub fn start(program: &mut Command) -> io::Result<(Child, Child)> {
    let _one = held(&STARTS);
    let mut it = program.process_group(0).spawn()?;
    let leash = Command::new("/bin/sh").process_group(0).stdin(Stdio::piped()).stdout(Stdio::null()).stderr(Stdio::null())
        .args(["-c", r#"read _; kill -TERM "-$0" || exit; for i in 1 2 3; do sleep 1; kill -0 "-$0" || exit; done; kill -9 "-$0""#, &it.id().to_string()]).spawn();
    if leash.is_err() { let _ = it.kill(); }
    leash.map(|leash| (it, leash))
}

#[derive(Default)]
struct Said {
    out: String,
    err: String,
    code: Option<i32>,
}

/// Runs a program to its end, and gives what it said. `heard` gets each line as it comes. None where there is no such program.
fn talk(program: &str, args: &[&str], input: &str, at: &Path, within: Duration, gone: &AtomicBool, heard: &mut dyn FnMut(&str)) -> Result<Option<Said>, String> {
    let (Some(file), since) = (find(program), Instant::now()) else { return Ok(None) };
    let name = name(program);
    let failed = |e: io::Error| format!("{name}: {e}");
    let (mut it, mut leash) = start(Command::new(file).args(args).current_dir(at).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped())
        // An agent that started noguess has these, and they would tie this one to that session.
        .env_remove("CLAUDECODE").env_remove("CLAUDE_CODE_SESSION_ID").env_remove("CLAUDE_CODE_CHILD_SESSION")).map_err(failed)?;
    let (mut stdin, input, (send, lines)) = (it.stdin.take(), input.to_string(), channel());
    thread::spawn(move || stdin.as_mut().map(|stdin| stdin.write_all(input.as_bytes())));
    if let Some(out) = it.stdout.take() { listen(out, true, send.clone()) }
    if let Some(err) = it.stderr.take() { listen(err, false, send) }
    let (mut said, mut closed, mut ended) = (Said::default(), false, None::<Instant>);
    let stopped = loop {
        if gone.load(Ordering::Relaxed) { break Some("cancelled".into()) }
        if since.elapsed() > within { break Some(format!("{name} took longer than {}s", within.as_secs())) }
        match lines.recv_timeout(TICK) {
            Ok((true, line)) => { heard(line.trim_end()); said.out += &line }
            Ok((false, line)) => said.err += &line,
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => { closed = true; thread::sleep(TICK / 10) }
        }
        // It is over once it is gone, not once the pipe closes: a program it left running can hold that open and talk on.
        if ended.is_none() && it.try_wait().map_err(failed)?.is_some() { ended = Some(Instant::now()) }
        if ended.is_some_and(|at| closed || at.elapsed() > LAST_WORDS) { break None }
    };
    drop(leash.stdin.take());
    said.code = it.wait().map_err(failed)?.code();
    thread::spawn(move || leash.wait());
    stopped.map_or(Ok(Some(said)), Err)
}

fn listen(from: impl Read + Send + 'static, out: bool, send: Sender<(bool, String)>) {
    thread::spawn(move || {
        let mut from = BufReader::new(from);
        loop {
            let mut line = vec![];
            if !from.by_ref().take(LONGEST_LINE).read_until(b'\n', &mut line).is_ok_and(|read| read > 0) || send.send((out, String::from_utf8_lossy(&line).into_owned())).is_err() { break }
        }
    });
}

fn name(program: &str) -> &str {
    program.rsplit('/').next().unwrap_or(program)
}

/// What a program printed by its end, where that is a good one.
pub fn run(program: &str, args: &[&str], input: &str, within: Duration, gone: &AtomicBool, heard: &mut dyn FnMut(&str)) -> Result<String, String> {
    let said = talk(program, args, input, &env::temp_dir(), within, gone, heard)?.ok_or(format!("`{program}` is not installed, or not on PATH."))?;
    if said.code == Some(0) { Ok(said.out) } else { Err(reason(&said, name(program))) }
}

/// What a program printed, however it ended, for as long as that takes. None where there is no such program.
pub fn says(program: &str, args: &[&str], at: Option<&Path>, gone: &AtomicBool) -> Result<Option<String>, String> {
    let said = talk(program, args, "", at.unwrap_or(&env::temp_dir()), Duration::MAX, gone, &mut |_| {})?;
    Ok(said.map(|said| said.out.strip_suffix('\n').unwrap_or(&said.out).to_string()))
}

/// What Claude Code says, one event to a line.
fn events(out: &str) -> impl Iterator<Item = Value> {
    out.lines().filter_map(|line| parse(line).ok())
}

/// The line of a failed program's output that says what went wrong, not its banner.
fn reason(said: &Said, name: &str) -> String {
    // Claude's own words for it are in its last event: no login, or no more of the plan for now.
    if let Some(end) = events(&said.out).find(|e| e["type"] == "result") && let own = text(&end["result"]) && !own.is_empty() {
        return if re!(r"/login\b").is_match(own) { "Run claude in a terminal to log in".into() } else { cut(&re!(r"\s+·\s+").replace_all(own, ", "), 220).into() };
    }
    let lines: Vec<&str> = said.err.lines().chain(said.out.lines()).map(str::trim).filter(|line| !line.is_empty()).collect();
    let is_error = |line: &&&str| re!(r"(?i)^(error|fatal)\b").is_match(line);
    // npm says it in the middle, with the system's name for it: EACCES, ENOTFOUND.
    let npm = |line: &&&str| re!(r"^npm .+\bE[A-Z]{3,}\b\S*\s\S").is_match(line);
    let pick = lines.iter().rfind(is_error).or_else(|| lines.iter().find(npm)).or_else(|| lines.iter().rfind(|line| line.contains(|c| c != '-')));
    let clean = re!(r"(?i)^(npm (error|ERR!) (network )?)?((error|fatal):?\s*)?").replace(pick.unwrap_or(&""), "");
    match said.code {
        _ if !clean.is_empty() => format!("{name}: {}", cut(&clean, 220)),
        Some(code) => format!("{name} exited {code}"),
        None => format!("{name} was stopped"),
    }
}

/// What can be seen of an answer while it is made: each search with the pages it brought back, null until then, and what is written so far.
#[derive(Default)]
pub struct Seen {
    pub searched: Vec<Value>,
    pub wrote: Value,
}
/// What says that nobody waits for it any more, who is told how far it is, and how many tokens it took so far.
pub struct On<'a> {
    pub gone: &'a AtomicBool,
    pub seen: Option<&'a dyn Fn(&Seen)>,
    pub spent: &'a Cell<u64>,
}

/// Asks the Claude Code CLI you are logged into. It gets web search or no tools at all, and none of your own settings: what it reads on the
/// web must not reach your files. With the answer come the links its searches really brought back.
pub fn ask(system: &str, prompt: &str, on: &On, web: bool) -> Result<(Value, HashSet<String>), String> {
    let mut args = vec!["-p", "--output-format", "stream-json", "--verbose"];
    if on.seen.is_some() { args.push("--include-partial-messages") }
    args.extend(["--model", "sonnet", "--system-prompt", system, "--strict-mcp-config", "--setting-sources", "", "--no-session-persistence", "--tools", if web { "WebSearch" } else { "" }]);
    if web { args.extend(["--allowed-tools", "WebSearch"]) }
    // Without the first, each answer has another model write a title for a session nobody opens. The second leaves out where to keep files, and a search then takes the large model for what the small one does.
    args.extend(["--settings", if web { r#"{"env":{"CLAUDE_CODE_DISABLE_TERMINAL_TITLE":"1"}}"# } else { r#"{"env":{"CLAUDE_CODE_DISABLE_TERMINAL_TITLE":"1","CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC":"1"}}"# }]);
    let claude = env::var("CLAUDE_BIN").ok().filter(|at| !at.is_empty()).unwrap_or("claude".into());
    if find(&claude).is_none() { return Err(NO_CLAUDE.into()) }
    let mut watch = watch(on.seen);
    let out = run(&claude, &args, prompt, Duration::from_secs(if web { 420 } else { 180 }), on.gone, &mut watch)?;
    let said: Vec<Value> = events(&out).collect();
    let end = said.iter().find(|e| e["type"] == "result").ok_or("claude ended without an answer")?;
    // What was read for the first time and what was written, by each model that took part: a search has one of its own.
    let used = |model: &Value| ["inputTokens", "cacheCreationInputTokens", "outputTokens"].iter().filter_map(|key| model[key].as_u64()).sum::<u64>();
    on.spent.set(on.spent.get() + end["modelUsage"].as_object().map_or(0, |models| models.values().map(used).sum()));
    if end["is_error"] == true { return Err(reason(&Said { out, code: Some(1), ..Said::default() }, "claude")) }
    // What a tool gave back comes as the user's turn; the model's own words do not count.
    let found: String = said.iter().filter(|e| e["type"] == "user").map(|e| e["message"]["content"].to_string()).collect();
    Ok((object(text(&end["result"]))?, addresses(&found).map(|at| bare(at).to_string()).collect()))
}

/// Reads along, line by line, and says what there is to see.
fn watch<'a>(seen: Option<&'a dyn Fn(&Seen)>) -> impl FnMut(&str) + 'a {
    let (mut asked, mut wrote, mut now) = (vec![], String::new(), Seen::default());
    move |line| {
        let (Some(seen), Ok(e)) = (seen, parse(line)) else { return };
        if e["type"] == "stream_event" {
            let e = &e["event"];
            if e["type"] == "message_start" { (wrote, now.wrote) = (String::new(), Value::Null) } // what it says between two searches is no answer yet
            let Some(more) = e["delta"]["text"].as_str().filter(|_| e["delta"]["type"] == "text_delta") else { return };
            wrote += more;
            if let Some(read) = sofar(&wrote) { now.wrote = read }
        }
        for c in list(&e["message"]["content"]) {
            let at = |id: &Value| asked.iter().position(|had| had == id);
            if c["type"] == "tool_use" && at(&c["id"]).is_none() && let Some(words) = c["input"]["query"].as_str() {
                asked.push(c["id"].clone());
                now.searched.push(json!({ "words": words, "pages": null }));
            } else if c["type"] == "tool_result" && let Some(at) = at(&c["tool_use_id"]) {
                now.searched[at]["pages"] = sites(&c["content"].to_string());
            }
        }
        seen(&now);
    }
}

fn addresses(said: &str) -> impl Iterator<Item = &str> {
    re!(r#"https?://[^\s"\\<>]+"#).find_iter(said).map(|at| at.as_str())
}

/// A link without what may trail it, so that the same page compares equal.
pub fn bare(url: &str) -> &str {
    url.trim_end_matches([')', '.', ',', ';', '/'])
}

/// The pages a search brought back, by the site they are on: each site once.
fn sites(said: &str) -> Value {
    let mut all: Vec<Value> = vec![];
    for at in addresses(said) {
        let site = at.split('/').nth(2).unwrap_or("").split(['?', '#']).next().unwrap_or("").to_lowercase();
        let name = site.strip_prefix("www.").unwrap_or(&site);
        if !name.is_empty() && all.iter().all(|had| had["name"] != name) { all.push(json!({ "name": name, "url": bare(at) })) }
    }
    all.into()
}

/// An object as far as it is written: what is cut off ends there. None where that is in the middle of a name or a number.
fn sofar(said: &str) -> Option<Value> {
    let said = &said[said.find('{').unwrap_or(0)..];
    let (bytes, mut ends, mut quoted, mut at, mut upto) = (said.as_bytes(), vec![], false, 0, said.len());
    while at < bytes.len() {
        match bytes[at] {
            b'\\' if quoted => {
                // A letter that is written as \u00e9 is there once all of it is.
                let long = if bytes.get(at + 1) == Some(&b'u') { 6 } else { 2 };
                if at + long > bytes.len() { upto = at; break }
                at += long - 1;
            }
            b'"' => quoted = !quoted,
            b'{' if !quoted => ends.push('}'),
            b'[' if !quoted => ends.push(']'),
            b'}' | b']' if !quoted => { ends.pop(); }
            _ => {}
        }
        at += 1;
    }
    let mut whole = if quoted { format!("{}\"", &said[..upto]) } else { said.trim_end().trim_end_matches(',').to_string() };
    whole.extend(ends.iter().rev());
    serde_json::from_str(&whole).ok()
}

/// The object in an answer, with or without a fence or a sentence around it.
fn object(said: &str) -> Result<Value, String> {
    let whole = said.find('{').and_then(|from| said.get(from..=said.rfind('}')?));
    whole.and_then(|whole| parse(whole).ok()).ok_or_else(|| {
        tell(&format!("an answer that cannot be read, its end: {}", &said[said.char_indices().nth_back(399).map_or(0, |(at, _)| at)..]));
        "The answer was not readable".into()
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_failed_program_says_why() {
        let why = |err: &str, out: &str, name: &str, code| reason(&Said { out: out.into(), err: err.into(), code }, name);
        assert_eq!(why("", "banner\n-----\nERROR: out of credits", "claude", Some(1)), "claude: out of credits");
        assert_eq!((why("", "", "claude", Some(127)), why("", "---", "claude", None)), ("claude exited 127".into(), "claude was stopped".into()));
        let own = |result: &str| why("", &format!("{}\n{}", json!({ "type": "system" }), json!({ "usage": {}, "type": "result", "is_error": true, "result": result })), "claude", Some(1));
        assert_eq!(own("Not logged in · Please run /login"), "Run claude in a terminal to log in");
        assert_eq!(own("You've hit your limit · resets 3pm"), "You've hit your limit, resets 3pm");
        let npm = |lines: &[&str]| why(&lines.iter().chain(&["A complete log of this run can be found in: /tmp/x.log"]).map(|l| format!("npm error {l}\n")).collect::<String>(), "", "npm", Some(1));
        assert_eq!(npm(&["code EACCES", "syscall mkdir", "errno -13", "Error: EACCES: permission denied, mkdir '/usr/lib/node_modules/nomiss'"]), "npm: EACCES: permission denied, mkdir '/usr/lib/node_modules/nomiss'");
        assert_eq!(npm(&["code ENOTFOUND", "errno ENOTFOUND", "network request to https://registry.npmjs.org/nomiss failed, reason: getaddrinfo ENOTFOUND registry.npmjs.org"]), "npm: request to https://registry.npmjs.org/nomiss failed, reason: getaddrinfo ENOTFOUND registry.npmjs.org");
    }

    #[test]
    fn a_program_can_be_stopped_and_what_it_started_ends_with_it() {
        let (gone, dir) = (AtomicBool::new(false), env::temp_dir().join(format!("run-{}", crate::helpers::secret())));
        std::fs::create_dir(&dir).unwrap();
        let slow = |line: &str| std::fs::write(dir.join("pid"), line).unwrap();
        let since = Instant::now();
        thread::scope(|scope| {
            scope.spawn(|| { while !dir.join("pid").exists() { thread::sleep(TICK / 10) } gone.store(true, Ordering::Relaxed) });
            assert_eq!(run("sh", &["-c", "sleep 30 & echo $!; wait"], "", Duration::from_secs(20), &gone, &mut |line| slow(line)), Err("cancelled".into()));
        });
        assert_eq!(run("sh", &["-c", "sleep 30"], "", Duration::from_secs(1), &NEVER, &mut |_| {}), Err("sh took longer than 1s".into()));
        assert!(since.elapsed() < Duration::from_secs(10));
        let pid = std::fs::read_to_string(dir.join("pid")).unwrap();
        for _ in 0..50 { if !is_there(&pid) { break } thread::sleep(TICK) }
        assert!(!is_there(&pid));
        assert_eq!(run("no-such-program", &[], "", TICK, &NEVER, &mut |_| {}).unwrap_err(), "`no-such-program` is not installed, or not on PATH.");
        assert_eq!(says("sh", &["-c", "cat; echo 'é a'; exit 3"], None, &NEVER), Ok(Some("é a".into())), "it waits for nothing to read");
        std::fs::remove_dir_all(dir).unwrap();
    }
    fn is_there(pid: &str) -> bool {
        Command::new("/bin/kill").args(["-0", pid]).stderr(Stdio::null()).status().unwrap().success()
    }

    #[test]
    fn an_answer_can_be_read_while_it_is_written_and_never_says_what_it_does_not() {
        let whole = json!({ "title": "Only \"tools\"", "lang": "ar", "text": "A list, with {a brace},\na line, \\ and é 🔧 الأدوات.", "points": [{ "part": "what", "replaces": null, "basis": "guess" }, { "n": 12, "on": true }], "next": ["Ask, twice."] });
        let as_letters: String = whole.to_string().encode_utf16().map(|u| if (32..127).contains(&u) { char::from(u as u8).to_string() } else { format!("\\u{u:04x}") }).collect();
        for said in [whole.to_string(), format!("{whole:#}"), format!("Here it is:\n```json\n{as_letters}")] {
            let (mut seen, mut last) = (0, None);
            for end in (0..=said.len()).filter(|&at| said.is_char_boundary(at)) {
                let Some(now) = sofar(&said[..end]) else { continue };
                let text = now["text"].as_str().unwrap_or("");
                assert!(whole["text"].as_str().unwrap().starts_with(text) && text.len() >= seen, "{text:?} at {end}");
                seen = text.len();
                for basis in list(&now["points"]).iter().filter_map(|p| p["basis"].as_str()) { assert!("guess".starts_with(basis)) }
                last = Some(now);
            }
            assert_eq!(last.as_ref(), Some(&whole));
        }
        assert_eq!(object("Here:\n```json\n{\"a\":1}\n```"), Ok(json!({ "a": 1 })));
        for broken in ["{\"a\":", "no", "} {"] { assert_eq!(object(broken), Err("The answer was not readable".into())) }
    }

    #[test]
    fn a_page_is_known_by_its_address_and_named_by_its_site() {
        assert_eq!(bare("https://a.example/x/)."), "https://a.example/x");
        let said = r#"Links: [{"url":"https://www.One.example/a"},{"url":"https://one.example/b"},{"url":"https://two.example/"}] {"url":"nonsense"} https://?"#;
        assert_eq!(sites(said), json!([{ "name": "one.example", "url": "https://www.One.example/a" }, { "name": "two.example", "url": "https://two.example" }]));
    }
}

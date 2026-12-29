//! What answers this computer's own browser, and the command that starts it.
mod common;
use common::{Ours, ask, folder, noguess, put, runs, soon};
use serde_json::{Value, json};
use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::process::{Command, Stdio};
use std::thread;

fn says(at: &Path, args: &[&str]) -> (i32, String) {
    let out = noguess(at, args).output().unwrap();
    (out.status.code().unwrap(), String::from_utf8([out.stdout, out.stderr].concat()).unwrap().trim().into())
}

#[test]
fn it_says_what_it_can_and_leaves_nothing_behind_for_a_question() {
    let at = folder("asked");
    assert_eq!(says(&at, &["--version"]), (0, format!("noguess {}", env!("CARGO_PKG_VERSION"))));
    let (code, help) = says(&at, &["-h"]);
    assert!(code == 0 && help.contains("--port <n>") && help.contains(at.join("ideas").to_str().unwrap()), "{help}");
    assert_eq!(says(&at, &["--port", "x"]), (1, "noguess: x is no port".into()));
    assert_eq!(says(&at, &["--port"]), (1, "noguess: --port needs a number".into()));
    assert!(says(&at, &["--nope"]).1.starts_with("noguess: Unknown option '--nope'"));
    assert_eq!(fs::read_dir(at).unwrap().count(), 0);
}

#[test]
fn a_folder_of_ideas_has_one_noguess_and_one_link() {
    let mut ours = Ours::new("one");
    let link = format!("http://127.0.0.1:{}/#k={}", ours.port, ours.key);
    assert_eq!(says(&ours.at, &["--port", "6000"]), (0, format!("noguess is open already: {link}")), "a second one on the same ideas would write over them");
    let mode = |path: &str| fs::metadata(ours.at.join(path)).unwrap().permissions().mode() & 0o777;
    assert_eq!((mode("ideas"), mode("ideas/.key")), (0o700, 0o600), "others on this computer cannot read them");
    // One that was cut off is not taken for one that runs, and a page that was left open goes on.
    ours.it.kill().unwrap();
    ours.it.wait().unwrap();
    let left = ["0a1b2c3d.json.00112233445566778899aabbccddeeff.half", "mine.half"].map(|name| ours.at.join("ideas").join(name));
    for file in &left { put(file, "{") }
    let again = Ours::on(ours.at.clone());
    assert_eq!((again.key.as_str(), left.map(|file| file.exists())), (ours.key.as_str(), [false, true]), "it clears away what it left halfway, and nothing else");
    // Where the port is taken, the next one is tried.
    let (taken, other) = (TcpListener::bind(("127.0.0.1", 0)).unwrap(), folder("another"));
    let port = taken.local_addr().unwrap().port();
    let mut it = noguess(&other, &[&format!("--port={port}")]).stdout(Stdio::piped()).spawn().unwrap();
    let mut said = String::new();
    while !said.contains("#k=") { let mut some = [0; 200]; let n = it.stdout.as_mut().unwrap().read(&mut some).unwrap(); said += &String::from_utf8_lossy(&some[..n]) }
    it.kill().unwrap();
    it.wait().unwrap();
    assert!(said.starts_with(&format!("port {port} is in use, trying the next one\n")) && !said.contains(&ours.key), "{said}");
}

#[test]
fn the_folder_of_a_project_goes_along_in_the_link() {
    let ours = Ours::new("from");
    let link = format!("noguess is open already: http://127.0.0.1:{}/#k={}&from=~/Mia%20%26%20Co/caf%C3%A9", ours.port, ours.key);
    let at = ours.home("Mia & Co/café");
    put(&at.join("map/MAP.md"), "---\nstage: 1\n---\n# Café\n\nCoffee that is brought to a desk.\n");
    let from = |inside: &str, args: &[&str]| { let out = noguess(&ours.at, args).current_dir(at.join(inside)).output().unwrap(); String::from_utf8([out.stdout, out.stderr].concat()).unwrap().trim().to_string() };
    let there = |args: &[&str]| from("", args);
    for args in [["."], ["map"], [at.to_str().unwrap()]] { assert_eq!(there(&args), link, "{args:?}") }
    // Whoever is in a project comes for that one, but not from another repository inside it, nor where its map says nothing yet.
    let (inside, alone) = ("src/menu", link.split("&from=").next().unwrap());
    fs::create_dir_all(at.join(inside)).unwrap();
    assert_eq!([from("", &[]), from(inside, &[])], [link.as_str(), &link]);
    fs::create_dir(at.join("src/.git")).unwrap();
    assert_eq!(from(inside, &[]), alone);
    put(&at.join("src/map/MAP.md"), "---\nstage: 1\n---\n# Menu\n");
    assert_eq!(from(inside, &[]), alone);
    // What cannot be brought in is said where they wrote it, and nothing is started for it.
    assert_eq!(says(&ours.at, &[ours.home("").to_str().unwrap()]), (1, "noguess: No nomiss map in ~".into()));
    assert!(there(&[".", "map"]).starts_with("noguess: Unknown option 'map'"));
    assert_eq!(ours.ask("GET /api/ideas", None).unwrap(), json!([]), "the page brings it in, not the command");
    // One that is started for it says it too.
    let new = folder("from-new");
    let mut it = noguess(&new, &[at.to_str().unwrap(), "--port", "0"]).stdout(Stdio::piped()).spawn().unwrap();
    let mut line = String::new();
    BufReader::new(it.stdout.take().unwrap()).read_line(&mut line).unwrap();
    it.kill().unwrap();
    it.wait().unwrap();
    assert!(line.starts_with("noguess: http://127.0.0.1:") && line.trim().ends_with(&format!("&from={}", at.display().to_string().replace(' ', "%20").replace('&', "%26").replace('é', "%C3%A9"))), "{line}");
}

#[test]
fn the_page_can_stop_it() {
    let mut ours = Ours::new("stop");
    assert_eq!(ours.ask("POST /api/stop", Some(json!({}))), Ok(Value::Null));
    assert!(ours.it.wait().unwrap().success());
}

#[test]
fn started_many_times_at_once_there_is_one_and_every_link_opens_it() {
    let at = folder("once");
    let mut all: Vec<_> = (0..8).map(|_| noguess(&at, &["--port", "0"]).stdout(Stdio::piped()).spawn().unwrap()).collect();
    let links: Vec<String> = all.iter_mut().map(|it| { let mut line = String::new(); BufReader::new(it.stdout.take().unwrap()).read_line(&mut line).unwrap(); line.split_once("http").map_or(line.clone(), |(_, link)| link.into()) }).collect();
    for it in &mut all { it.kill().unwrap(); it.wait().unwrap(); }
    assert!(links[0].contains("/#k=") && links.iter().all(|link| *link == links[0]), "{links:?}");
}

#[test]
fn it_goes_on_when_nobody_reads_along_any_more() {
    let at = folder("alone");
    put(&at.join("ideas/half.json"), "{");
    let mut it = noguess(&at, &["--port", "0"]).stdout(Stdio::piped()).stderr(Stdio::piped()).spawn().unwrap();
    let mut line = String::new();
    BufReader::new(it.stdout.take().unwrap()).read_line(&mut line).unwrap();
    drop(it.stderr.take());
    let (port, key) = line.trim().rsplit_once(':').and_then(|(_, rest)| rest.split_once("/#k=")).unwrap();
    let got = ["GET /api/ideas"; 2].map(|what| ask(port.parse().unwrap(), what, &[("Authorization", &format!("Bearer {key}"))], None).text());
    it.kill().unwrap();
    it.wait().unwrap();
    assert_eq!(got, [r#"{"data":[]}"#; 2]);
}

#[test]
fn a_request_is_as_long_as_it_says() {
    let ours = Ours::new("length");
    let said = r#"{"said": "A shop"}"#;
    let got = ask(ours.port, "POST /api/ideas", &[("Authorization", &format!("Bearer {}", ours.key)), ("Content-Length", &format!("{}\r\n\r\n{said}", said.len()))], None);
    assert_eq!(got.code, 200, "what comes after it is read along: {}", got.text());
}

#[test]
fn whoever_only_holds_the_door_does_not_keep_the_page_from_it() {
    let ours = Ours::new("silent");
    let mut held: Vec<_> = (0..100).map(|_| TcpStream::connect(("127.0.0.1", ours.port)).unwrap()).collect();
    assert_eq!(ours.ask("GET /api/ideas", None).unwrap(), json!([]));
    held[0].set_read_timeout(Some(std::time::Duration::from_secs(5))).unwrap();
    assert_eq!(held[0].read(&mut [0]).unwrap(), 0, "the one who has held it longest gives way: all a program may have open would be theirs");
}

#[test]
fn without_the_key_there_is_the_page_and_nothing_in_it() {
    let ours = Ours::new("key");
    let (id, own) = (ours.create("MY IDEA"), format!("Bearer {}", ours.key));
    let short = format!("Bearer {}", &ours.key[1..]);
    let strangers: [&[(&str, &str)]; 5] = [&[], &[("Authorization", "Bearer ")], &[("Authorization", &short)], &[("Authorization", &own), ("Origin", "https://evil.example")], &[("Authorization", &own), ("Host", "evil.example")]];
    for what in ["GET /api/ideas", &format!("GET /api/ideas/{id}"), &format!("POST /api/ideas/{id}"), "POST /api/ideas", "GET /api/projects", "POST /api/projects", &format!("GET /api/share?id={id}"), "POST /api/share", "POST /api/stop", "GET /api", "GET /api/nothing"] {
        for headers in strangers {
            let got = ask(ours.port, what, headers, what.starts_with("POST").then_some(&json!({})));
            assert!(got.code == 401 && !got.text().contains("MY IDEA"), "{what} {headers:?}");
        }
    }
    assert_eq!(common::all(&ours.ask("GET /api/ideas", None).unwrap(), "id"), [&id]);
    for what in ["GET /api/nothing", "GET /api", "DELETE /api/ideas", "GET /api/ideas/x/y"] { assert_eq!(ask(ours.port, what, &[("Authorization", &own)], None).code, 404, "{what}") }
    let page = ask(ours.port, "GET /", &[], None);
    assert!(page.code == 200 && page.header("X-Frame-Options") == "DENY" && page.header("Cache-Control") == "no-store" && page.header("Content-Security-Policy").starts_with("default-src 'none'; script-src 'self' 'nonce-"));
}

#[test]
fn it_gives_the_files_of_the_page_and_no_other() {
    let ours = Ours::new("files");
    for file in fs::read_dir(Path::new(env!("CARGO_MANIFEST_DIR")).join("ui/dist/assets")).unwrap().flatten() {
        let got = ask(ours.port, &format!("GET /assets/{}", file.file_name().display()), &[], None);
        let mut body = got.body.clone();
        if got.header("Content-Encoding") == "gzip" {
            let mut unpack = Command::new("gunzip").arg("-c").stdin(Stdio::piped()).stdout(Stdio::piped()).spawn().unwrap();
            let mut to = unpack.stdin.take().unwrap();
            thread::spawn(move || to.write_all(&got.body).unwrap());
            body = unpack.wait_with_output().unwrap().stdout;
        }
        assert!(got.code == 200 && body == fs::read(file.path()).unwrap(), "{}", file.path().display());
    }
    for what in ["GET /index.html", "GET /assets", "GET /assets/../index.html", "GET /assets/%2e%2e/index.html", "GET /../ideas/.key", "GET /.key", "GET //assets/a-1.js", "GET /idea", "GET /licenses.md"] { assert_eq!(ask(ours.port, what, &[], None).code, 404, "{what}") }
}

#[test]
fn changes_at_the_same_time_all_stay() {
    let ours = Ours::new("changes");
    let id = ours.create("An app that finds lost socks");
    thread::scope(|scope| for n in 0..20 { let (ours, id) = (&ours, &id); scope.spawn(move || ours.act(id, json!({ "do": "answer", "v": 1, "answers": [{ "q": format!("q{n}"), "how": "later" }] })).unwrap()); });
    assert_eq!(ours.get(&id)["open"].as_array().unwrap().len(), 20);
    // One that fails leaves the idea as it was.
    let before = ours.get(&id);
    for body in [json!({ "do": "state", "state": "best" }), json!({ "do": "go", "v": 9 }), json!({ "do": "nope", "v": 1 }), json!({ "do": "confirm", "v": 1, "n": 0, "text": "x" }), json!([])] { assert!(ours.act(&id, body.clone()).is_err(), "{body}") }
    assert_eq!(ours.get(&id), before);
    let left: Vec<_> = fs::read_dir(ours.at.join("ideas")).unwrap().flatten().map(|file| file.file_name().into_string().unwrap()).filter(|name| name.ends_with(".half")).collect();
    assert!(left.is_empty(), "{left:?}");
}

#[test]
fn an_idea_that_is_deleted_is_gone_and_nothing_that_comes_later_brings_it_back() {
    let ours = Ours::new("deleted");
    let (stays, delete) = (ours.create("One that stays"), |id: &str| ours.act(id, json!({ "do": "delete" })));
    fs::write(ours.at.join("secret.json"), "{}").unwrap();
    for _ in 0..12 {
        let id = ours.create("An app that finds lost socks");
        thread::scope(|scope| {
            for n in 0..8 { let (ours, id) = (&ours, &id); scope.spawn(move || { let _ = ours.act(id, json!({ "do": "answer", "v": 1, "answers": [{ "q": format!("q{n}"), "how": "later" }] })); }); }
            // Another page may have done so already.
            for _ in 0..2 { assert_eq!(delete(&id), Ok(Value::Null)) }
        });
        assert_eq!((ours.at.join(format!("ideas/{id}.json")).exists(), ours.act(&id, json!({ "do": "state", "v": 1, "state": "parked" })).unwrap_err()), (false, "No such idea".into()));
    }
    for id in ["..%2fsecret", "../secret"] { assert!(delete(id).is_err(), "{id}") }
    assert!(ours.at.join("secret.json").exists());
    assert_eq!(common::all(&ours.ask("GET /api/ideas", None).unwrap(), "id"), [stays.as_str()]);
}

#[test]
fn an_id_leads_nowhere_else_and_a_broken_file_hides_no_other() {
    let ours = Ours::new("broken");
    ours.create("One");
    fs::write(ours.at.join("secret.json"), r#"{"id":"secret","versions":[{}]}"#).unwrap();
    for id in ["..%2fsecret", "../secret", "%2e%2e/secret", ""] { assert!(ask(ours.port, &format!("GET /api/ideas/{id}"), &[("Authorization", &format!("Bearer {}", ours.key))], None).code == 404, "{id}") }
    assert_eq!(ours.ask("POST /api/share", Some(json!({ "do": "invite", "id": "../secret" }))).unwrap_err(), "No such idea");
    for (name, says) in [("half", "{"), ("none", r#"{"id":"none"}"#), ("list", "[]"), ("odd", r#"{"id":"odd","versions":[7,{"id":1,"sheet":{"points":[3,{"part":"who"}]}}],"open":"x"}"#), ("cut", r#"{"id":"cut","name":"Socks \ud83d","versions":[{"id":1}]}"#)] { fs::write(ours.at.join(format!("ideas/{name}.json")), says).unwrap() }
    let rows = ours.ask("GET /api/ideas", None).unwrap();
    assert!(["One", "Socks \u{fffd}"].iter().all(|name| common::all(&rows, "name").contains(name)), "{rows}");
    assert!(ours.ask("GET /api/ideas/half", None).unwrap_err().contains("cannot be read"));
}

#[test]
fn an_idea_an_earlier_noguess_saved_opens_and_what_it_called_found_by_a_link_alone_is_a_guess() {
    let ours = Ours::new("earlier-idea");
    let old = json!({ "id": "old", "name": "Lend", "state": "shaping", "current": 1, "open": [], "versions": [{ "id": 1, "parent": null, "at": "2026-12-20T09:00:00.000Z", "title": "First thought", "change": "", "text": "Lend tools", "words": [{ "said": "Lend tools" }],
        "sheet": { "next": [], "points": [{ "part": "who", "text": "Neighbours", "basis": "said" }, { "part": "risk", "text": "Free users must be able to use it, which is unconfirmed", "basis": "found", "url": "https://a.example/" }] },
        "research": { "at": "2026-12-20T09:00:00.000Z", "others": [{ "name": "Peerby", "text": "Lends", "url": "https://a.example/" }], "support": [], "against": [], "gap": "", "answers": [] } }], "of a later one": true });
    fs::write(ours.at.join("ideas/old.json"), old.to_string()).unwrap();
    let mut is = old.clone();
    is["versions"][0]["sheet"]["points"][1]["basis"] = "guess".into();
    assert_eq!(ours.get("old"), is, "its link is still there, and so is all else");
    let row = || ours.ask("GET /api/ideas", None).unwrap()[0].take();
    assert_eq!((&row()["fills"], &row()["score"]), (&json!([null, 0.5, null, null, null, 0.0, null]), &Value::Null), "what was found is not worked in yet");
    ours.work("old", json!({ "do": "use", "v": 1 }), json!({ "text": "t", "points": [] })).unwrap();
    assert_eq!(row()["score"], 7);
    assert_eq!(ours.act("old", json!({ "do": "confirm", "v": 2, "n": 1, "text": old["versions"][0]["sheet"]["points"][1]["text"], "on": true })).unwrap()["versions"][1]["sheet"]["points"][1]["basis"], "said");
    assert_eq!(row()["score"], 14);
}

#[test]
fn what_is_too_long_says_so() {
    let ours = Ours::new("long");
    assert_eq!(ours.ask("POST /api/ideas", Some(json!({ "said": "x".repeat(3 << 20) }))).unwrap_err(), "That is too long");
    assert_eq!(ours.ask("POST /api/ideas", Some(json!({ "said": " " }))).unwrap_err(), "Write the idea first");
}

#[test]
fn what_claude_cannot_do_says_why() {
    let ours = Ours::new("fails");
    let id = ours.create("One");
    let says = |what: &str| { ours.does("claude", what); ours.act(&id, json!({ "do": "say", "v": 1, "said": "more" })).unwrap_err() };
    assert_eq!(says("echo 'ERROR: out of credits' >&2; exit 1"), "claude: out of credits");
    assert_eq!(says(r#"echo '{"type":"result","is_error":true,"result":"Not logged in · Please run /login"}'; exit 1"#), "Run claude in a terminal to log in");
    assert_eq!(says(r#"echo '{"type":"result","is_error":true,"result":"You have hit your limit · resets 3pm"}'"#), "You have hit your limit, resets 3pm");
    assert_eq!(says("exit 0"), "claude ended without an answer");
    assert_eq!(says(r#"echo '{"type":"result","result":"{\"text\":"}'"#), "The answer was not readable");
    fs::remove_file(ours.at.join("bin/claude")).unwrap();
    fs::write(ours.at.join("bin/claude"), "one that cannot be run").unwrap();
    assert_eq!(ours.act(&id, json!({ "do": "read", "v": 1 })).unwrap_err(), "Get Claude Code first");
    assert_eq!(ours.get(&id)["versions"].as_array().unwrap().len(), 1);
}

#[test]
fn what_is_made_for_a_page_ends_when_the_page_goes() {
    let ours = Ours::new("gone");
    let id = ours.create("One");
    ours.does("claude", r#"echo '{"type":"stream_event","event":{"type":"message_start"}}'
echo '{"type":"stream_event","event":{"type":"content_block_delta","delta":{"type":"text_delta","text":"{\"title\": \"Only to"}}}'
sleep 60 & echo $! > "$HERE/child"; echo $$ > "$HERE/pid.half"; mv "$HERE/pid.half" "$HERE/pid"; wait"#);
    let mut page = TcpStream::connect(("127.0.0.1", ours.port)).unwrap();
    let body = json!({ "do": "say", "v": 1, "said": "more" }).to_string();
    write!(page, "POST /api/ideas/{id} HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nAuthorization: Bearer {}\r\nContent-Length: {}\r\n\r\n{body}", ours.port, ours.key, body.len()).unwrap();
    let mut said = String::new();
    while !said.contains("title") { let mut some = [0; 400]; let n = page.read(&mut some).unwrap(); assert!(n > 0, "{said}"); said += &String::from_utf8_lossy(&some[..n]) }
    let last: Value = serde_json::from_str(said.lines().last().unwrap()).unwrap();
    assert_eq!(last["live"]["at"], "title", "it shows while it is made");
    assert!(soon(|| !ours.read("pid").is_empty()));
    let (pid, child) = (ours.read("pid"), ours.read("child"));
    assert!(runs(&pid) && runs(&child));
    drop(page);
    assert!(soon(|| !runs(&pid) && !runs(&child)), "it goes on for nobody");
}

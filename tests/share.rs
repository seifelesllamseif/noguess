//! Whoever is let in to an idea: what they get, what they can say, and that nothing else is open to them.
mod common;
use common::{Got, Ours, all, runs, send, soon};
use serde_json::{Value, json};
use std::fs;
use std::io::{Read, Write};
use std::net::TcpStream;
use std::thread::{self, sleep};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

/// A noguess whose way in from the internet leads nowhere. Like the real one, what opens it goes where the settings of this computer say, unless
/// it is told to use none. It writes down who it is and which port it leads to.
fn open(name: &str) -> Ours {
    let ours = Ours::new(name);
    ours.does("cloudflared", r#"case "$*" in *"--config /dev/null "*) ;; *) exit 1;; esac
for a; do :; done
echo "$$ ${a##*:}" >> "$HERE/dug"
echo "Your tunnel will expire in 60 minutes. Upgrade" >&2
echo "INF |  https://made-up.free.pinggy.net  |" >&2
exec sleep 60"#);
    ours
}
/// The ways in there were: who holds each, and the port here it leads to.
fn ways(ours: &Ours) -> Vec<(String, u16)> {
    ours.read("dug").lines().map(|way| way.split_once(' ').unwrap()).map(|(pid, port)| (pid.into(), port.parse().unwrap())).collect()
}

fn slowly(ours: &Ours, what: &str, token: &str, body: &str, meanwhile: impl FnOnce()) -> Got {
    send(ways(ours).last().unwrap().1, what, &[("Authorization", &format!("Bearer {token}"))], body, meanwhile)
}
/// Asked at the guests' door.
fn door(ours: &Ours, what: &str, token: &str, body: Value) -> Got {
    slowly(ours, what, token, &if body.is_null() { String::new() } else { body.to_string() }, || {})
}
fn code(ours: &Ours, token: &str) -> u16 {
    door(ours, "GET /data", token, Value::Null).code
}
fn data(ours: &Ours, token: &str) -> Value {
    door(ours, "GET /data", token, Value::Null).json()["data"].take()
}

fn share(ours: &Ours, id: &str, what: &str, name: &str, answers: bool) -> Result<Value, String> {
    ours.ask("POST /api/share", Some(json!({ "id": id, "do": what, "name": name, "answers": answers })))
}
fn remove(ours: &Ours, id: &str, name: &str) {
    share(ours, id, "remove", name, false).unwrap();
}
fn around(ours: &Ours, id: &str) -> Value {
    ours.ask(&format!("GET /api/share?id={id}"), None).unwrap()
}
/// The key of a new link, or of the one there is.
fn invite(ours: &Ours, id: &str) -> String {
    let link = share(ours, id, "invite", "", true).unwrap();
    let key = link.as_str().unwrap().strip_prefix("https://made-up.free.pinggy.net/idea?i=").unwrap_or_else(|| panic!("{link}"));
    assert!(key.len() == 32 && key.bytes().all(|byte| byte.is_ascii_hexdigit()));
    key.into()
}
/// Someone comes by the link and says who they are.
fn signs(ours: &Ours, link: &str, name: &str, face: Value) -> Result<String, String> {
    let came = door(ours, "POST /join", link, json!({ "name": name, "face": face })).json();
    came["data"]["token"].as_str().map(String::from).ok_or(came["error"].as_str().unwrap_or("").into())
}
fn enter(ours: &Ours, link: &str, name: &str) -> String {
    signs(ours, link, name, Value::Null).unwrap()
}

/// An idea with much in it that no guest may know.
fn lending(ours: &Ours) -> String {
    let id = ours.create("MY OWN WORDS");
    ours.change(&id, |idea| {
        (idea["name"], idea["state"], idea["current"]) = ("Lend tools".into(), "parked".into(), 2.into());
        idea["open"] = json!([{ "q": "Who pays?", "how": "look up" }]);
        idea["map"] = json!({ "folder": "~/secret/place", "v": 1 });
        idea["told"] = json!({ "ar": { "x": "TOLD" } });
        idea["heard"] = json!([{ "by": "Omar", "about": "", "said": "OMAR SAID", "at": "1" }]);
        idea["try"] = json!({ "do": "WHAT IS TRIED", "since": "2026-12-20T09:00:00.000Z", "who": [] });
        idea["versions"][0]["text"] = "THE FIRST TEXT".into();
        idea["versions"].as_array_mut().unwrap().push(json!({ "id": 2, "parent": 1, "at": "2026-12-20T09:00:00.000Z", "title": "Drills only", "change": "WHY IT CHANGED", "text": "Neighbours lend each other drills.",
            "words": [{ "said": "MY OTHER WORDS" }, { "said": "BEFORE", "by": "Mia" }], "directions": [{ "title": "A DIRECTION", "change": "", "text": "", "cost": "" }],
            "sheet": { "next": ["Count the drills"], "points": [{ "part": "who", "text": "Neighbours", "basis": "guess", "mark": "Neighbours" }, { "part": "why", "text": "It is free", "basis": "guess" }, { "part": "what", "text": "Drills only", "basis": "said", "from": "map" }, { "part": "risk", "text": "They come back", "basis": "said", "by": "Omar" },
                { "part": "problem", "text": "Drills stand unused", "basis": "said", "quote": "MY OWN WORDS" }, { "part": "instead", "text": "They ask around", "basis": "found", "url": "https://a.example/", "date": "2020-02-16", "quote": "we ask around", "now": true }] },
            "now": { "at": "2026-12-20T09:00:00.000Z", "land": "de", "typed": ["TYPED"] }, "numbers": { "title": "THE SUM", "unit": "", "lines": [] }, "brief": [{ "of": "first", "text": "THE BRIEF", "basis": "guess" }], "copy": { "at": "2026-12-20T09:00:00.000Z", "prompt": "THE PROMPT", "morning": ["BY MORNING"], "lacks": [{ "text": "THE LACK", "takes": "A YEAR", "first": "ASK ONE" }] }, "cost": 0.31, "tokens": 40100, "research": { "at": "2026-12-20T09:00:00.000Z", "others": [], "support": [], "against": [{ "text": "Few lend", "url": "https://g.example", "quote": "few do" }], "answers": [], "gap": "", "searches": 9, "tokens": 40000, "cost": 0.28, "land": "de", "typed": ["TYPED"] } }));
    });
    id
}

#[test]
fn a_guest_gets_the_idea_as_it_is_now_and_nothing_else_there_is() {
    let ours = open("guest");
    let (id, other) = (lending(&ours), ours.create("ANOTHER IDEA"));
    let sara = enter(&ours, &invite(&ours, &id), "Sara");
    let got = door(&ours, "GET /data", &sara, Value::Null);
    let seen = got.json()["data"].take();
    assert_eq!((got.code, &seen["me"], &seen["idea"]["name"], all(&seen["idea"]["versions"], "title")), (200, &json!({ "name": "Sara", "answers": true }), &json!("Lend tools"), vec!["Drills only"]));
    assert_eq!(seen["idea"]["versions"][0]["sheet"]["points"][3], json!({ "part": "risk", "text": "They come back", "basis": "guess" }), "that someone else said so is not theirs to know");
    assert_eq!(seen["idea"]["versions"][0]["sheet"]["points"][5], json!({ "part": "instead", "text": "They ask around", "basis": "found", "url": "https://a.example/", "date": "2020-02-16", "quote": "we ask around" }), "the words of a page are anyone's to read");
    assert_eq!(seen["idea"]["versions"][0]["sheet"]["points"][0]["mark"], "Neighbours", "it is in the text they have");
    assert_eq!(seen["idea"]["versions"][0]["research"]["against"][0]["quote"], "few do");
    for secret in ["cost", "tokens", "\"now\"", "IS TRIED", "THE SUM", "THE BRIEF", "copy", "THE PROMPT", "MORNING", "THE LACK", "A YEAR", "ASK ONE", "searches", "land", "TYPED", "MY OWN", "MY OTHER", "FIRST TEXT", "WHY IT", "TOLD", "OMAR", "Omar", "BEFORE", "Mia", "secret", "map", "DIRECTION", "parked", "look up", "ANOTHER"] { assert!(!got.text().contains(secret), "{secret}: {}", got.text()) }
    assert_eq!((got.header("Strict-Transport-Security"), got.header("X-Robots-Tag"), got.header("Server")), ("max-age=31536000", "noindex", ""));
    let tag = seen["tag"].as_str().unwrap();
    assert_eq!(door(&ours, &format!("GET /data?tag={tag}"), &sara, Value::Null).code, 204, "what they have is not sent again");

    for what in ["GET /api/ideas", &format!("GET /api/ideas/{id}"), &format!("GET /api/ideas/{other}"), &format!("POST /api/ideas/{id}"), "POST /api/projects", "GET /assets", "GET /assets/", "GET /licenses.md", "GET /index.html", "GET /assets/../licenses.md", "GET /assets/%2e%2e/licenses.md", "GET //evil.example/assets/a-1.js", "POST /idea", "DELETE /data", "GET /answer", "GET /join"] {
        let got = door(&ours, what, &sara, if what.starts_with("POST") { json!({ "do": "go", "v": 1 }) } else { Value::Null });
        assert_eq!((got.code, got.body.len()), (404, 0), "{what}");
    }
    assert_eq!(ours.get(&id)["current"], 2);
    // The key of this computer's own page opens nothing here, and a guest's nothing there.
    assert_eq!(code(&ours, &ours.key), 403);
    assert_eq!(common::ask(ours.port, "GET /api/ideas", &[("Authorization", &format!("Bearer {sara}"))], None).code, 401);

    let page = door(&ours, "GET /idea", "", Value::Null);
    assert!(page.code == 200 && page.text().contains("<title>An idea</title>") && !page.text().contains("Lend"), "whoever gets the link in a chat sees that and not whose page it is");
    assert!(page.header("Content-Security-Policy").contains("script-src 'self' 'nonce-") && !page.header("Content-Security-Policy").split("style-src").next().unwrap().contains("unsafe"));
    let script = page.text().split("src=\"").nth(1).unwrap().split('"').next().unwrap().to_string();
    assert_eq!(door(&ours, &format!("GET {script}"), "", Value::Null).header("Content-Type"), "text/javascript; charset=utf-8");
    assert_eq!(door(&ours, "GET /", "", Value::Null).header("Location"), "/idea");
    let clear = |what: &str, host: &str| { let got = common::ask(ways(&ours)[0].1, &format!("GET /idea{what}"), &[("X-Forwarded-Proto", "http"), ("Host", host)], None); (got.code, got.header("Location").to_string()) };
    let key = format!("?i={}", "0".repeat(32));
    assert_eq!(clear(&key, "made-up.free.pinggy.net"), (301, format!("https://made-up.free.pinggy.net/idea{key}")));
    assert_eq!(clear("?i=x", "made-up.free.pinggy.net"), (301, "https://made-up.free.pinggy.net/idea".into()));
    assert_eq!(clear("", "evil.example/@x"), (404, String::new()));

    fs::write(ours.at.join(format!("ideas/{id}.json")), "{").unwrap();
    let broken = door(&ours, "GET /data", &sara, Value::Null);
    assert!(broken.code == 400 && !broken.text().contains(ours.at.to_str().unwrap()), "where the ideas are is not theirs to know: {}", broken.text());
}

#[test]
fn whoever_is_put_out_is_out_at_once_and_does_not_come_back_by_the_link_and_the_others_stay() {
    let ours = open("out");
    let (id, codes) = (lending(&ours), |tokens: &[&str]| tokens.iter().map(|token| code(&ours, token)).collect::<Vec<_>>());
    let link = invite(&ours, &id);
    assert_eq!((invite(&ours, &id), &around(&ours, &id)["link"]["fresh"]), (link.clone(), &json!(false)), "it is the same link for as long as it works");
    let left = around(&ours, &id)["until"].as_u64().unwrap() / 1000 - SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_secs();
    assert!((3500..=3600).contains(&left), "{left}");
    assert_eq!(share(&ours, "nowhere", "invite", "", true).unwrap_err(), "No such idea");
    let (sara, omar) = (enter(&ours, &link, "Sara"), enter(&ours, &link, "Omar"));
    assert_eq!(codes(&[&sara, &omar, &link, "", &"0".repeat(32), &sara[1..]]), [200, 200, 401, 403, 403, 403]);
    remove(&ours, &id, "Sara");
    assert_eq!((codes(&[&sara, &omar, &link]), signs(&ours, &link, "Sara 2", Value::Null).unwrap_err()), (vec![403, 200, 403], "This link is over".into()));
    assert_eq!(around(&ours, &id)["link"]["fresh"], true);
    let next = invite(&ours, &id);
    assert_ne!(next, link);
    enter(&ours, &next, "Lena");
    for name in ["Omar", "Lena"] { remove(&ours, &id, name) }
    let left = around(&ours, &id);
    assert_eq!((&left["link"], &left["people"], codes(&[&next, &omar])), (&Value::Null, &json!([]), vec![403, 403]), "nobody is left");
}

#[test]
fn nobody_is_left_in_an_idea_that_is_deleted() {
    let ours = open("deleted-share");
    let (id, other) = (lending(&ours), lending(&ours));
    let (link, stays) = (invite(&ours, &id), invite(&ours, &other));
    let sara = enter(&ours, &link, "Sara");
    ours.act(&id, json!({ "do": "delete" })).unwrap();
    assert_eq!([&sara, &link, &stays].map(|token| code(&ours, token)), [403, 403, 401], "only that one is over");
    assert_eq!(share(&ours, &id, "invite", "", true).unwrap_err(), "No such idea");
}

#[test]
fn whoever_has_the_link_says_a_name_first_one_that_nobody_else_there_has() {
    let ours = open("names");
    let id = lending(&ours);
    let link = invite(&ours, &id);
    let said = door(&ours, "GET /data", &link, Value::Null);
    assert_eq!((said.code, said.json()), (401, json!({ "error": "What is your name?", "name": "Lend tools" })), "all they know of it is what it is called");
    assert_eq!(door(&ours, "POST /answer", &link, json!({ "about": "", "said": "x" })).code, 401);
    for name in ["", "<b>", "\u{200d}", " . ", &"x".repeat(41)] { assert_eq!(signs(&ours, &link, name, Value::Null).unwrap_err(), "Use a name of up to 40 letters", "{name}") }
    let lena = signs(&ours, &link, " Lena  H ", "https://evil.example/x.png".into()).unwrap();
    assert_eq!(data(&ours, &lena)["me"], json!({ "name": "Lena H", "answers": true }), "a picture from anywhere is none");
    for name in ["lena h", "LENA H", "Léna H", "Le\u{200d}na H"] { assert_eq!(signs(&ours, &link, name, Value::Null).unwrap_err(), "Someone here has that name", "{name}") }
    assert_eq!(around(&ours, &id)["people"], json!([{ "name": "Lena H", "answers": true, "here": true }]));
    let told = around(&ours, &id).to_string();
    assert!(![&link, &lena].iter().any(|key| told.contains(*key)), "any program on this computer can read that, and could come in by it");
    for n in 0..49 { enter(&ours, &link, &format!("Guest {n}")); }
    assert_eq!(signs(&ours, &link, "One more", Value::Null).unwrap_err(), "There is no more room here");
    share(&ours, &id, "allow", "Guest 1", false).unwrap();
    let people = around(&ours, &id)["people"].take();
    assert_eq!(people.as_array().unwrap().iter().filter(|one| one["answers"] == false).map(|one| &one["name"]).collect::<Vec<_>>(), ["Guest 1"]);
    share(&ours, &id, "allow", "", false).unwrap();
    assert_eq!(data(&ours, &lena)["me"]["answers"], false);
    remove(&ours, &id, "Guest 1");
    let max = enter(&ours, &invite(&ours, &id), "Max");
    assert_eq!(data(&ours, &max)["me"]["answers"], false, "what one may do holds for who comes next, also by another link");
    remove(&ours, &id, "");
    assert_eq!((code(&ours, &lena), signs(&ours, &link, "Tom", Value::Null).unwrap_err()), (403, "This link is over".into()));
}

#[test]
fn what_a_guest_says_waits_and_changes_nothing() {
    let ours = open("says");
    let id = lending(&ours);
    let (link, face) = (invite(&ours, &id), "https://avatars.githubusercontent.com/sara?s=64");
    let sara = signs(&ours, &link, "Sara", face.into()).unwrap();
    let say = |who: &str, body: Value| {
        sleep(Duration::from_millis(2)); // no two at the same moment
        let got = door(&ours, "POST /answer", who, body).json();
        match got["error"].as_str() { Some(why) => Err(why.to_string()), None => Ok(got["data"]["idea"]["heard"].clone()) }
    };
    let before = ours.get(&id)["versions"].take();
    say(&sara, json!({ "about": "Neighbours", "said": "" })).unwrap();
    say(&sara, json!({ "about": "It is free", "said": "I would pay" })).unwrap();
    say(&sara, json!({ "about": "It is free", "said": "  I would pay a little " })).unwrap();
    say(&sara, json!({ "about": "Who pays?", "said": "The landlord" })).unwrap();
    let mine = say(&sara, json!({ "about": "", "said": "x".repeat(3000) })).unwrap();
    assert_eq!((all(&mine, "about"), all(&mine, "said")), (vec!["Neighbours", "It is free", "Who pays?", ""], vec!["", "I would pay a little", "The landlord", &"x".repeat(2000)]), "said again takes the place of what they said before");
    for (body, why) in [(json!({ "about": "Drills only", "said": "no" }), "That line changed meanwhile"), (json!({ "about": "Who pays?", "said": "" }), "Write it first"), (json!({ "about": "", "said": " " }), "Write it first"), (json!("nonsense"), "Write it first"), (json!({ "about": "", "said": "y".repeat(20_000) }), "That is too long")] {
        assert_eq!(say(&sara, body).unwrap_err(), why);
    }
    let heard = ours.get(&id)["heard"].take();
    assert_eq!((all(&heard, "by"), &heard[1]["face"]), (vec!["Omar", "Sara", "Sara", "Sara", "Sara"], &json!(face)));
    assert_eq!(say(&sara, json!({ "drop": heard[4]["at"] })).unwrap().as_array().unwrap().len(), 3);
    assert_eq!(say(&sara, json!({ "drop": "1" })).unwrap().as_array().unwrap().len(), 3);
    assert!(all(&ours.get(&id)["heard"], "said").contains(&"OMAR SAID"), "nobody takes back what someone else said");
    // Whoever comes under the name of someone who was here before is let in, and is not taken for them.
    let omar = enter(&ours, &link, "Omar");
    say(&omar, json!({ "about": "Who pays?", "said": "Me" })).unwrap();
    ours.change(&id, |idea| idea["heard"].as_array_mut().unwrap().push(json!({ "by": "Omar", "about": "Neighbours", "said": "BEFORE", "at": "2" })));
    assert_eq!(all(&say(&omar, json!({ "drop": "1" })).unwrap(), "said"), ["Me"]);
    assert_eq!(all(&say(&omar, json!({ "about": "Neighbours", "said": "Mine" })).unwrap(), "said"), ["Me", "Mine"]);
    let heard = ours.get(&id)["heard"].take();
    assert_eq!(heard.as_array().unwrap().iter().filter(|h| h["by"] == "Omar").map(|h| h["said"].as_str().unwrap()).collect::<Vec<_>>(), ["OMAR SAID", "Me", "BEFORE", "Mine"]);
    assert_eq!(ours.get(&id)["versions"], before);
    for n in 0..20 { say(&sara, json!({ "about": "", "said": n.to_string() })).unwrap(); }
    assert_eq!(say(&sara, json!({ "about": "", "said": "more" })).unwrap_err(), "Take one of yours back first");
    share(&ours, &id, "allow", "Sara", false).unwrap();
    assert_eq!(say(&sara, json!({ "about": "Who pays?", "said": "me" })).unwrap_err(), "You can only look at this one");
}

#[test]
fn each_is_asked_for_themselves_and_everyone_who_says_yes_counts() {
    let ours = open("each");
    let id = lending(&ours);
    let link = invite(&ours, &id);
    let who = ["Sara", "Lena"].map(|name| enter(&ours, &link, name));
    let is = |token: &str| { let point = data(&ours, token)["idea"]["versions"][0]["sheet"]["points"][0].clone(); (point["basis"].as_str().unwrap().to_string(), point["by"].clone()) };
    for token in &who {
        assert_eq!(is(token), ("guess".into(), Value::Null), "it is nobody's yet, for all they know");
        assert_eq!(door(&ours, "POST /answer", token, json!({ "about": "Neighbours", "said": "" })).code, 200);
        ours.act(&id, json!({ "do": "hear", "v": 2 })).unwrap_err(); // Omar wrote words, and there is no Claude here
        assert_eq!(is(token).0, "said");
    }
    let v = ours.get(&id)["versions"][1].take();
    assert_eq!((&v["sheet"]["points"][0]["basis"], &v["sheet"]["points"][0]["by"]), (&json!("said"), &json!("Sara")));
    let yes: Vec<&Value> = v["words"].as_array().unwrap().iter().filter(|w| w["asked"] == "Is this right?").collect();
    assert_eq!(yes, [&json!({ "asked": "Is this right?", "said": "Neighbours", "by": "Sara" }), &json!({ "asked": "Is this right?", "said": "Neighbours", "by": "Lena" })]);
    // Said twice it counts once, and what someone else is known for is still a guess to whoever comes.
    door(&ours, "POST /answer", &who[0], json!({ "about": "Neighbours", "said": "" }));
    let _ = ours.act(&id, json!({ "do": "hear", "v": 2 }));
    assert_eq!(ours.get(&id)["versions"][1]["words"], v["words"]);
    let tom = enter(&ours, &link, "Tom");
    assert_eq!(is(&tom).0, "guess");
    // The person says it is a guess after all, then that it is right: who else says so goes on saying it, one who did meanwhile too.
    let right = |on: bool| ours.act(&id, json!({ "do": "confirm", "v": 2, "n": 0, "text": "Neighbours", "on": on })).unwrap()["versions"][1].take();
    let says = |v: &Value| v["words"].as_array().unwrap().iter().filter(|w| w["asked"] == "Is this right?").map(|w| w["by"].as_str().unwrap_or("me").to_string()).collect::<Vec<_>>();
    let v = right(false);
    assert_eq!((&v["sheet"]["points"][0]["basis"], says(&v)), (&json!("guess"), vec!["Sara".to_string(), "Lena".into()]));
    door(&ours, "POST /answer", &tom, json!({ "about": "Neighbours", "said": "" }));
    right(true);
    let _ = ours.act(&id, json!({ "do": "hear", "v": 2 }));
    let v = ours.get(&id)["versions"][1].take();
    assert_eq!((&v["sheet"]["points"][0], says(&v)), (&json!({ "part": "who", "text": "Neighbours", "basis": "said", "mark": "Neighbours" }), vec!["Sara".to_string(), "Lena".into(), "me".into(), "Tom".into()]));
}

#[test]
fn what_waits_in_an_idea_has_an_end_and_goes_at_once() {
    let ours = open("fills");
    let id = lending(&ours);
    let link = invite(&ours, &id);
    let said = json!({ "about": "", "said": "😀".repeat(2000) });
    let all: Vec<Value> = ["One", "Two"].iter().flat_map(|name| { let who = enter(&ours, &link, name); (0..20).map(|_| door(&ours, "POST /answer", &who, said.clone()).json()["error"].take()).collect::<Vec<_>>() }).collect();
    assert!(all[..20].iter().all(Value::is_null) && all[39] == "There is no more room here", "one person can say all they may");
    let size = fs::metadata(ours.at.join(format!("ideas/{id}.json"))).unwrap().len();
    assert!(size < 300_000, "{size}");
    let sara = enter(&ours, &link, "Sara");
    let heard = ours.get(&id)["heard"].take();
    assert_eq!(ours.act(&id, json!({ "do": "unhear", "v": 1, "heard": heard })).unwrap()["heard"], json!([]));
    assert_eq!(door(&ours, "POST /answer", &sara, json!({ "about": "", "said": "Me" })).code, 200);
}

#[test]
fn whoever_is_put_out_while_they_are_still_writing_is_not_heard_and_does_not_come_in() {
    let ours = open("writing");
    let id = lending(&ours);
    let link = invite(&ours, &id);
    let lena = enter(&ours, &link, "Lena");
    enter(&ours, &link, "Sara");
    let late = slowly(&ours, "POST /answer", &lena, &json!({ "about": "", "said": "too late" }).to_string(), || remove(&ours, &id, "Lena"));
    assert_eq!((late.code, late.json()["error"].as_str()), (403, Some("This link is over")));
    let next = invite(&ours, &id);
    enter(&ours, &next, "Tom");
    let max = json!({ "name": "Max" }).to_string();
    assert_eq!(slowly(&ours, "POST /join", &next, &max, || remove(&ours, &id, "Tom")).code, 403);
    assert_eq!((all(&around(&ours, &id)["people"], "name"), all(&ours.get(&id)["heard"], "by")), (vec!["Sara"], vec!["Omar"]));
    let last = invite(&ours, &id);
    assert_eq!(slowly(&ours, "POST /join", &last, &max, || remove(&ours, &id, "")).code, 403);
}

#[test]
fn whoever_only_holds_the_door_keeps_nobody_out() {
    let ours = open("crowd");
    let id = lending(&ours);
    let sara = enter(&ours, &invite(&ours, &id), "Sara");
    let port = ways(&ours)[0].1;
    let come = || TcpStream::connect(("127.0.0.1", port)).unwrap();
    let held: Vec<_> = (0..200).map(|n| { let mut one = come(); if n % 2 > 0 { one.write_all(b"GET /data HTTP/1.1\r\nAuthorization: Bearer 0").unwrap() } one }).collect();
    assert_eq!((code(&ours, &sara), ours.get(&id)["name"].as_str()), (200, Some("Lend tools")));
    drop(held);
    // Nor does someone who was let in, or who only has the link, with much that never ends.
    let (link, omar) = { let link = invite(&ours, &id); let omar = enter(&ours, &link, "Omar"); (link, omar) };
    let _held: Vec<_> = (0..200).map(|n| { let mut one = come(); let (what, key) = if n % 2 > 0 { ("answer", &omar) } else { ("join", &link) }; write!(one, "POST /{what} HTTP/1.1\r\nAuthorization: Bearer {key}\r\nContent-Length: 9\r\n\r\n").unwrap(); one }).collect();
    sleep(Duration::from_millis(200));
    let (mut hers, _next) = (come(), [come(), come(), come()]);
    sleep(Duration::from_millis(200));
    let mut said = String::new();
    write!(hers, "GET /data HTTP/1.1\r\nAuthorization: Bearer {sara}\r\n\r\n").and_then(|()| hers.read_to_string(&mut said)).unwrap();
    assert!(said.starts_with("HTTP/1.1 200"), "{said}");
}

#[test]
fn the_way_in_opens_for_the_first_one_and_shuts_behind_the_last() {
    let ours = open("ways");
    let (one, two) = (lending(&ours), lending(&ours));
    let links = thread::scope(|scope| [&one, &one, &two].map(|id| scope.spawn(|| invite(&ours, id))).map(|link| link.join().unwrap()));
    assert!(ways(&ours).len() == 1 && links[0] == links[1] && links[1] != links[2], "one way for all of them");
    let pid = ways(&ours)[0].0.clone();
    remove(&ours, &one, "");
    assert!(runs(&pid) && around(&ours, &two)["open"] == true);
    let sara = enter(&ours, &links[2], "Sara");
    remove(&ours, &two, "Sara");
    // Her page hears that it is over, for as long as it may take to ask.
    assert_eq!((code(&ours, &sara), runs(&pid)), (403, true));
    assert!(soon(|| !runs(&pid)), "it is still open");
    assert_eq!(around(&ours, &two)["open"], false);
    // The next link gets a new one.
    invite(&ours, &one);
    assert!(ways(&ours).len() == 2 && around(&ours, &one)["open"] == true);
}

#[test]
fn a_link_that_is_made_while_the_way_in_is_about_to_shut_keeps_it_open() {
    let ours = open("kept");
    let id = lending(&ours);
    let first = invite(&ours, &id);
    remove(&ours, &id, "");
    let link = invite(&ours, &id);
    assert_ne!(first, link);
    sleep(Duration::from_millis(8500));
    assert!(runs(&ways(&ours)[0].0) && code(&ours, &enter(&ours, &link, "Sara")) == 200);
}

#[test]
fn a_way_in_that_ends_by_itself_is_opened_again_and_none_stays_open_without_us() {
    let mut ours = open("ends");
    let id = lending(&ours);
    let link = invite(&ours, &id);
    let sara = enter(&ours, &link, "Sara");
    let first = ways(&ours)[0].0.clone();
    std::process::Command::new("/bin/kill").arg(&first).status().unwrap();
    assert!(soon(|| around(&ours, &id)["open"] == false));
    assert_eq!((invite(&ours, &id), ways(&ours).len(), ways(&ours)[0].1), (link.clone(), 2, ways(&ours)[1].1), "the same link, and it leads to the same place");
    // A new way in has a new address, where no browser holds what it was given at the last one.
    assert_ne!(enter(&ours, &link, "Sara"), sara, "she comes back as herself");
    assert_eq!((code(&ours, &sara), around(&ours, &id)["people"].as_array().unwrap().len()), (403, 1));
    let last = ways(&ours)[1].0.clone();
    assert!(runs(&last));
    ours.it.kill().unwrap(); // without a word
    assert!(soon(|| !runs(&last)), "it goes on without us");
}

#[test]
fn where_no_way_in_can_be_opened_it_says_so_and_lets_nobody_in() {
    let ours = Ours::new("none");
    let id = lending(&ours);
    let nobody = json!({ "people": [], "link": null, "open": false, "until": null, "heard": [{ "by": "Omar", "about": "", "said": "OMAR SAID", "at": "1" }] });
    assert_eq!(share(&ours, &id, "invite", "", true).unwrap_err(), "Check your connection, or install cloudflared", "there is no program for it");
    ours.does("ssh", "echo 'no route to host' >&2; exit 255");
    assert_eq!(share(&ours, &id, "invite", "", true).unwrap_err(), "Check your connection, or install cloudflared");
    assert!(ours.read("said").contains("no link: ssh said no route to host"));
    assert_eq!(around(&ours, &id), nobody);
    // ssh is told nothing of the person's, and keeps what it learns with the ideas.
    ours.does("ssh", r#"printf '%s\n' "$*" > "$HERE/told-ssh"; echo https://made-up.free.pinggy.net; exec sleep 60"#);
    invite(&ours, &id);
    let told = ours.read("told-ssh");
    assert!(told.contains("-F /dev/null") && told.contains("IdentityFile=/dev/null") && told.contains(" -l noguess ") && told.contains(&format!("UserKnownHostsFile=\"{}\"", ours.at.join("ideas/known_hosts").display())), "{told}");
}

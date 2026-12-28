//! What this computer's own browser talks to. It starts programs and writes files, so it answers on this computer only, and only to the page
//! that was opened by the link noguess gave: the key at its end is in a file nobody else here can read.
use crate::act::{act, project};
use crate::helpers::{held, text};
use crate::http::{Answer, Door, Request, head};
use crate::{handover, local, page, share, store, update};
use serde_json::Value;
use std::io::{self, ErrorKind, Write};
use std::net::{Shutdown, TcpListener, TcpStream};
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::process::exit;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::thread;
use std::time::Duration;

const OURS: &str = "Server: noguess\r\n";
/// More than anyone writes at once.
const MOST: usize = 1 << 20;
/// How often it is asked whether the page is still there.
const TICK: Duration = Duration::from_millis(200);
/// macOS lets a program hold 256 things open, the guests' door among them.
static DOOR: Door = Door::new(64, 32);
/// How much is being worked on.
static WORK: AtomicUsize = AtomicUsize::new(0);
/// Two updates at once would write over each other, and the first to end would end the other half way.
static UPDATE: Mutex<()> = Mutex::new(());

/// What opens the page, on the idea behind the project in the folder `from` where there is one.
pub fn link(port: u16, key: &str, from: &str) -> String {
    let coded: String = from.bytes().map(|b| if b.is_ascii_alphanumeric() || b"/~._-".contains(&b) { char::from(b).to_string() } else { format!("%{b:02X}") }).collect();
    format!("http://127.0.0.1:{port}/#k={key}{}{coded}", if from.is_empty() { "" } else { "&from=" })
}

pub fn serve(listener: TcpListener, key: String) -> ! {
    let key: &'static str = key.leak();
    DOOR.open(&listener, Box::leak(Box::new(move |stream: &TcpStream, known: &dyn Fn(&str)| handle(stream, key, known))))
}

/// Another site open in the browser can reach a local port too: its host or its origin gives it away.
fn is_own_page(host: &str, origin: &str) -> bool {
    re!(r"^(localhost|127\.0\.0\.1)(:\d+)?$").is_match(host) && (origin.is_empty() || origin.strip_prefix("http://") == Some(host))
}

fn handle(stream: &TcpStream, key: &str, known: &dyn Fn(&str)) -> io::Result<()> {
    let Some(request) = Request::read(stream)? else { return Ok(()) };
    let path: Vec<&str> = request.path.split('/').skip(1).collect();
    if path[..].first() != Some(&"api") {
        let answer = if request.path == "/" { Some(page::html("noguess", update::VERSION)) } else { page::file(&request.path) };
        return answer.unwrap_or(nothing()).send(stream, OURS);
    }
    if !is_own_page(request.header("host"), request.header("origin")) || request.header("authorization") != format!("Bearer {key}") {
        return Answer::said(Err("Open the link that noguess printed".into()), 401).send(stream, OURS);
    }
    known(key);
    let body = if request.method == "POST" { request.json(stream, MOST) } else { Ok(Value::Null) };
    let body = match body { Ok(body) => body, Err(why) => return Answer::said(Err(why), 400).send(stream, OURS) };
    let (id, word) = (request.asks("id"), |key: &str| text(&body[key]));
    let answer = match (request.method.as_str(), &path[1..]) {
        ("GET", ["ideas"]) => Answer::said(Ok(store::all()), 400),
        ("GET", ["ideas", id]) => Answer::said(store::get(id), 404),
        ("GET", ["projects"]) if id.is_empty() => Answer::said(Ok(handover::projects(&store::homes())), 400),
        ("GET", ["projects"]) => Answer::said(store::get(id).and_then(|idea| handover::spot(&idea, "", &store::homes())), 400),
        ("GET", ["share"]) => Answer::said(share::around(id), 404),
        // A new idea: what the person says, or what the nomiss map in a folder says.
        ("POST", ["ideas"]) => Answer::said(match (word("folder"), word("said")) {
            ("", "") => Err("Write the idea first".into()),
            ("", said) => store::create(said),
            (folder, _) => handover::bring(folder, &store::built).and_then(store::receive),
        }, 400),
        // With whoever was let in to it.
        ("POST", ["ideas", id]) if word("do") == "delete" => Answer::said(store::delete(id).map(|()| { share::remove(id, ""); Value::Null }), 400),
        ("POST", ["ideas", id]) => return stream_of(stream, &|gone, say| act(id, &body, gone, say)),
        // The page says all that is on it, and gets the file.
        ("POST", ["pdf"]) => match local::pdf(word("html")) {
            Ok(file) => Answer::new(200, "application/pdf", file).with("Cache-Control", "no-store"),
            Err(why) => Answer::said(Err(why), 400),
        },
        ("POST", ["projects"]) => return stream_of(stream, &|gone, _| project(&body, gone)),
        // Gives the link to it, or changes what someone may do, or puts them out. Without a name that goes for whoever has the link.
        ("POST", ["share"]) => Answer::said(match word("do") {
            "invite" => share::invite(word("id"), body["answers"] == true).map(Value::from),
            "allow" => { share::allow(word("id"), body["answers"] == true, word("name")); Ok(Value::Null) }
            "remove" => { share::remove(word("id"), word("name")); Ok(Value::Null) }
            _ => Err("Nothing here does that".into()),
        }, 400),
        ("GET", ["update"]) => Answer::said(update::status(request.asks("fresh") == "1"), 400),
        // The answer goes out first: from then on the new one is here.
        ("POST", ["update"]) => {
            let _one = held(&UPDATE);
            match if WORK.load(Ordering::Relaxed) > 0 { Err("The AI is at work: update once it is done".into()) } else { update::update() } {
                Ok(new) => {
                    // What was begun meanwhile comes to its end first.
                    while WORK.load(Ordering::Relaxed) > 0 { thread::sleep(TICK) }
                    let port = stream.local_addr()?.port();
                    Answer::said(Ok(Value::Null), 400).send(stream, OURS)?;
                    let _drawn = held(&local::DRAWS);
                    update::becomes(&new, port);
                    return Ok(());
                }
                Err(why) => Answer::said(Err(why), 400),
            }
        }
        // Whatever it started ends with it. A PDF comes to its end first: what it was drawn from is taken away again.
        ("POST", ["stop"]) => { Answer::said(Ok(Value::Null), 400).send(stream, OURS)?; let _drawn = held(&local::DRAWS); exit(0) }
        _ => nothing(),
    };
    answer.send(stream, OURS)
}

fn nothing() -> Answer {
    Answer::said(Err("Nothing here".into()), 404)
}

/// It is told when nobody waits any more, and says what it is at.
type Work<'a> = &'a dyn Fn(&AtomicBool, &dyn Fn(Value)) -> Result<Value, String>;

/// Does work whose answer takes minutes, and stops it when the page goes away. What it says of itself meanwhile goes ahead, a line each time;
/// the last line is the answer.
fn stream_of(stream: &TcpStream, work: Work) -> io::Result<()> {
    let (gone, to) = (AtomicBool::new(false), Mutex::new(stream));
    held(&to).write_all(head(200, &format!("{OURS}Content-Type: application/x-ndjson\r\nCache-Control: no-store\r\n")).as_bytes())?;
    stream.set_read_timeout(Some(TICK))?;
    let say = |line: Value| { let _ = held(&to).write_all(format!("{line}\n").as_bytes()); };
    thread::scope(|scope| {
        scope.spawn(|| loop {
            match stream.peek(&mut [0]) {
                Ok(1..) => thread::sleep(TICK), // more than was asked for
                Err(e) if matches!(e.kind(), ErrorKind::WouldBlock | ErrorKind::TimedOut) => {}
                _ => return gone.store(true, Ordering::Relaxed),
            }
        });
        WORK.fetch_add(1, Ordering::Relaxed);
        let came = catch_unwind(AssertUnwindSafe(|| work(&gone, &|now| say(json!({ "live": now })))));
        WORK.fetch_sub(1, Ordering::Relaxed);
        say(match came {
            Ok(Ok(data)) => json!({ "data": data }),
            Ok(Err(why)) => json!({ "error": why }),
            Err(_) => json!({ "error": "That went wrong here. The terminal says more" }),
        });
        stream.shutdown(Shutdown::Both) // and the watch over it ends
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_this_apps_own_page_may_call_it() {
        assert!(is_own_page("127.0.0.1:3200", "") && is_own_page("localhost:3200", "http://localhost:3200"));
        for (host, origin) in [("localhost:3200", "https://evil.example"), ("evil.example:3200", "http://evil.example:3200"), ("localhost:3200", "http://localhost:9999"), ("localhost:3200", "null"), ("", ""), ("localhost.evil.example", "")] {
            assert!(!is_own_page(host, origin), "{host} {origin}");
        }
    }
}

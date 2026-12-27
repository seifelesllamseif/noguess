//! Other people at one idea over the internet, let in by the person whose it is: to look, or to say what they know of its guesses. They come
//! in by a door of their own, a second listener that only a tunnel leads to, so nothing a guest sends can pass for the person at this
//! computer. One link shows one idea, to whoever has it, and they say themselves who they are. Links end with noguess.
use crate::helpers::{cut, flat, held, list, now, secret, text, words};
use crate::http::{Answer, Door, Request};
use crate::idea::{PARTS, agrees, points, research, version};
use crate::tunnel::{Way, dig};
use crate::{page, store};
use serde_json::Value;
use std::hash::{DefaultHasher, Hash, Hasher};
use std::io;
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Mutex, OnceLock};
use std::thread;
use std::time::{Duration, Instant};

#[derive(Clone)]
struct Guest {
    name: String,
    face: Option<String>,
    token: String,
    answers: bool,
    /// When they came in.
    since: String,
    seen: Instant,
}

/// An idea someone is let in to.
struct Shown {
    id: String,
    link: String,
    /// Nobody was given that link yet.
    fresh: bool,
    /// What whoever has the link may do.
    answers: bool,
    guests: Vec<Guest>,
}

/// Held for as long as one is being opened. Whoever takes both takes this one first.
static WAY: Mutex<Option<Way>> = Mutex::new(None);
static SHOWN: Mutex<Vec<Shown>> = Mutex::new(vec![]);
/// A page asks every few seconds, for one thing at a time: MOST of them leave room for whoever comes next.
static DOOR: Door = Door::new(128, 2);
static PORT: OnceLock<u16> = OnceLock::new();

/// More than this are not asked what they think, they are a crowd.
const MOST: usize = 50;
const THOUGHTS: usize = 20;
/// So many bytes wait in one idea, whoever said them: it is read and written whole each time.
const WAITS: usize = 256 << 10;
/// The longest thing a guest can say, and send.
const LONG: usize = 2000;
const LONGEST: usize = 16_000;
/// A page that has not asked for this long is closed, or asleep.
const HERE_FOR: Duration = Duration::from_secs(15);
/// An open page asks again within this.
const HEARS: Duration = Duration::from_secs(8);

/// The link to an idea, for whoever has it: the same one for as long as it lets someone in.
pub fn invite(id: &str, answers: bool) -> Result<String, String> {
    store::get(id)?;
    let mut way = held(&WAY);
    if way.is_none() {
        *way = Some(dig(door().map_err(|e| e.to_string())?, &store::dir(), |id| drop(held(&WAY).take_if(|way| way.id == id)))?);
        // It has another address, and what their browsers hold belongs to the last one: they come in anew, under the name they had.
        held(&SHOWN).iter_mut().for_each(|here| here.guests.clear());
    }
    let url = way.as_ref().map_or("", |way| &way.url);
    let mut shown = held(&SHOWN);
    let at = shown.iter().position(|here| here.id == id).unwrap_or_else(|| {
        shown.push(Shown { id: id.into(), link: secret(), fresh: true, answers, guests: vec![] });
        shown.len() - 1
    });
    shown[at].fresh = false;
    // No server gets to see what comes after a #. Pinggy shows a page of its own first, whose button does nothing at an address with one.
    let mark = if url.ends_with("pinggy.net") { '?' } else { '#' };
    Ok(format!("{url}/idea{mark}i={}", shown[at].link))
}

/// What someone may do from now on. Without a name, whoever has the link, and those who came by it.
pub fn allow(id: &str, answers: bool, name: &str) {
    for here in held(&SHOWN).iter_mut().filter(|here| here.id == id) {
        if name.is_empty() { here.answers = answers }
        for guest in here.guests.iter_mut().filter(|guest| name.is_empty() || guest.name == name) { guest.answers = answers }
    }
}

/// Puts someone out at once, and ends the link, or they would be back by it: the others stay in by what they were given as they came.
/// Without a name everyone is out.
pub fn remove(id: &str, name: &str) {
    static TURN: AtomicUsize = AtomicUsize::new(0);
    let mut shown = held(&SHOWN);
    shown.retain_mut(|here| {
        if here.id != id { return true }
        here.guests.retain(|guest| !name.is_empty() && guest.name != name);
        (here.link, here.fresh) = (secret(), true);
        !here.guests.is_empty()
    });
    if !shown.is_empty() { return }
    // The way in closes behind the last one, once their page could hear that it is over: until then it still shows the idea.
    let turn = TURN.fetch_add(1, Ordering::Relaxed) + 1;
    thread::spawn(move || {
        thread::sleep(HEARS);
        let mut way = held(&WAY);
        if held(&SHOWN).is_empty() && TURN.load(Ordering::Relaxed) == turn { way.take(); }
    });
}

/// Who came in, what whoever has the link may do, whether it leads here and until when, and what was said. Never the link: any program on
/// this computer can read this.
pub fn around(id: &str) -> Result<Value, String> {
    let heard = store::get(id)?["heard"].take();
    // Held while one is being opened: then none is open.
    let until = WAY.try_lock().ok().and_then(|way| way.as_ref().map(|way| way.until));
    let shown = held(&SHOWN);
    let here = shown.iter().find(|here| here.id == id);
    let people: Vec<Value> = here.iter().flat_map(|here| &here.guests).map(|guest| { let mut one = me(guest); one["here"] = (guest.seen.elapsed() < HERE_FOR).into(); one }).collect();
    Ok(json!({ "people": people, "link": here.map(|here| json!({ "answers": here.answers, "fresh": here.fresh })), "open": until.is_some(), "until": until.flatten(), "heard": list(&heard) }))
}

fn me(guest: &Guest) -> Value {
    let mut me = json!({ "name": guest.name, "answers": guest.answers });
    if let Some(face) = &guest.face { me["face"] = face.as_str().into() }
    me
}

/// Our side of the way in, opened once: whoever calls this holds WAY.
fn door() -> io::Result<u16> {
    if let Some(port) = PORT.get() { return Ok(*port) }
    let listener = TcpListener::bind(("127.0.0.1", 0))?;
    let port = listener.local_addr()?.port();
    thread::spawn(move || DOOR.open(&listener, &handle));
    Ok(*PORT.get_or_init(|| port))
}

/// With each answer. A browser that was here once comes by https only: said at this door alone, since on localhost it would hold for every
/// other program there.
const HEADERS: &str = "Strict-Transport-Security: max-age=31536000\r\nX-Robots-Tag: noindex\r\n";

fn no(code: u16, why: &str) -> Answer {
    Answer::said(Err(why.into()), code)
}
fn over() -> Answer {
    no(403, "This link is over")
}

/// Everything a guest can ask for. What is not here does not exist for them: no other idea, no agent, no file.
fn handle(stream: &TcpStream, known: &dyn Fn(&str)) -> io::Result<()> {
    let Some(request) = Request::read(stream)? else { return Ok(()) };
    let host = request.header("host");
    // The tunnel says how a request came to it. One in the clear is sent to the safe address, and nothing of it is read.
    let answer = if request.header("x-forwarded-proto") == "http" {
        let key = Some(request.asks("i")).filter(|key| re!(r"^[0-9a-f]{32}$").is_match(key)).map_or(String::new(), |key| format!("?i={key}"));
        if re!(r"^[A-Za-z0-9.-]+$").is_match(host) { Answer::bare(301).with("Location", &format!("https://{host}/idea{key}")) } else { Answer::bare(404) }
    } else {
        match (request.method.as_str(), request.path.as_str()) {
            ("GET", "/") => Answer::bare(302).with("Location", "/idea"),
            ("GET", "/idea") => page::html("An idea", ""),
            ("GET", "/data") | ("POST", "/join" | "/answer") => given(&request, stream, known).unwrap_or_else(|why| no(400, &why)),
            ("GET", path) => page::file(path).unwrap_or(Answer::bare(404)),
            _ => Answer::bare(404),
        }
    };
    answer.send(stream, HEADERS)
}

/// Whose key it is: the idea it leads to, and who they are there, unless it is that of the link alone.
fn who(token: &str) -> Option<(String, Option<Guest>)> {
    held(&SHOWN).iter().find_map(|here| {
        let guest = here.guests.iter().find(|guest| guest.token == token);
        (guest.is_some() || here.link == token).then(|| (here.id.clone(), guest.cloned()))
    })
}

fn given(request: &Request, stream: &TcpStream, known: &dyn Fn(&str)) -> Result<Answer, String> {
    // Who sends it comes first: nobody waits for what a stranger has to say, but for the word of a link.
    let token = request.header("authorization").strip_prefix("Bearer ").filter(|token| token.len() == 32).unwrap_or("");
    let Some((id, guest)) = who(token) else { return Ok(over()) };
    if guest.is_none() && request.path == "/join" { return join(&request.json(stream, LONGEST)?, token) }
    let Some(guest) = guest else { return Ok(Answer::json(401, &json!({ "error": "What is your name?", "name": store::get(&id)?["name"] }))) };
    known(token);
    let mut heard = Ok(());
    if request.path == "/answer" {
        let body = request.json(stream, LONGEST)?;
        heard = store::change(&id, |idea| {
            // Whoever was put out while this waited says nothing more.
            if !who(token).and_then(|(_, guest)| guest).is_some_and(|guest| guest.answers) { return Err("You can only look at this one".into()) }
            hear(idea, &guest, &body)
        }).map(drop);
    }
    let guest = held(&SHOWN).iter_mut().flat_map(|here| &mut here.guests).find(|guest| guest.token == token).map(|guest| { guest.seen = Instant::now(); guest.clone() });
    let Some(guest) = guest else { return Ok(over()) };
    heard?;
    let mut seen = json!({ "idea": view(&store::get(&id)?, &guest)?, "me": me(&guest) });
    let mut tag = DefaultHasher::new();
    seen.to_string().hash(&mut tag);
    let tag = format!("{:016x}", tag.finish());
    if request.asks("tag") == tag { return Ok(Answer::bare(204)) }
    seen["tag"] = tag.into();
    Ok(Answer::said(Ok(seen), 200))
}

/// Someone comes by the link and says who they are. They are given a key of their own.
fn join(body: &Value, link: &str) -> Result<Answer, String> {
    let name = named(text(&body["name"])).ok_or("Use a name of up to 40 letters")?;
    let mut shown = held(&SHOWN);
    let Some(here) = shown.iter_mut().find(|here| here.link == link) else { return Ok(over()) }; // it ended meanwhile
    // Two of one name would be one person to whoever reads what they say.
    if here.guests.iter().any(|guest| words(&guest.name) == words(&name)) { return Err("Someone here has that name".into()) }
    if here.guests.len() >= MOST { return Err("There is no more room here".into()) }
    // A picture is GitHub's or Gravatar's: every page of the idea loads it.
    let face = Some(text(&body["face"])).filter(|at| re!(r"^https://(avatars\.githubusercontent\.com/[A-Za-z0-9-]{1,39}\?s=64|gravatar\.com/avatar/[0-9a-f]{64}\?s=64&d=404)$").is_match(at)).map(String::from);
    let token = secret();
    here.guests.push(Guest { name, face, token: token.clone(), answers: here.answers, since: now(), seen: Instant::now() });
    Ok(Answer::said(Ok(json!({ "token": token })), 200))
}

/// A name as people have them. What cannot be seen in one would make it look like somebody else's.
fn named(name: &str) -> Option<String> {
    // Signs that join letters, keep them apart or pick how one looks are in names as Persian, Sinhala or Japanese is typed: the name is read without them.
    let name = flat(&name.replace(|c| matches!(c, '\u{200c}' | '\u{200d}' | '\u{180b}'..='\u{180f}' | '\u{fe00}'..='\u{fe0f}' | '\u{e0100}'..='\u{e01ef}'), ""));
    let fine = |c: char| match c {
        '\0'..='\x7f' => c.is_ascii_alphanumeric() || " '._-".contains(c),
        '’' | '·' | 'ª' | 'º' => true,
        // Signs, blanks, and what shows nothing or turns the words around it.
        '\u{80}'..='\u{bf}' | '×' | '÷' | '\u{2000}'..='\u{2bff}' | '\u{3000}'..='\u{3004}' | '\u{3008}'..='\u{3020}' | '\u{fe00}'..='\u{fe6f}' | '\u{e000}'..='\u{f8ff}' => false,
        '\u{34f}' | '\u{600}'..='\u{605}' | '\u{70f}' | '\u{890}' | '\u{891}' | '\u{8e2}' | '\u{17b4}' | '\u{17b5}' | '\u{110bd}' | '\u{110cd}' | '\u{13430}'..='\u{1343f}' | '\u{1bca0}'..='\u{1bca3}' | '\u{1d173}'..='\u{1d17a}' => false,
        '\u{61c}' | '\u{115f}' | '\u{1160}' | '\u{3164}' | '\u{feff}' | '\u{ffa0}' | '\u{fff0}'..='\u{ffff}' | '\u{1f000}'..='\u{1faff}' | '\u{e0000}'.. => false,
        _ => !c.is_whitespace() && !c.is_control(),
    };
    (name.chars().count() <= 40 && name.chars().all(fine) && name.chars().any(char::is_alphanumeric)).then_some(name)
}

/// What they said since they came in. Under their name someone may have been here before, who need not be them.
fn is_theirs(heard: &Value, guest: &Guest) -> bool {
    heard["by"] == guest.name && text(&heard["at"]) >= guest.since.as_str()
}

/// What a guest may know: the idea as it is now. Not how it got here, what the person said word for word, what others said or that they said it,
/// its numbers, its brief, what is being tried, nor where on this computer it is built.
fn view(idea: &Value, guest: &Guest) -> Result<Value, String> {
    let v = version(idea, idea["current"].as_i64().unwrap_or(0))?;
    let shown = |p: &Value| {
        let mut point = json!({});
        for key in ["part", "text", "basis", "url", "date", "mark"] { if !p[key].is_null() { point[key] = p[key].clone() } }
        // The words of a page are anyone's to read, those of the person are not.
        if !p["url"].is_null() && !p["quote"].is_null() { point["quote"] = p["quote"].clone() }
        // Each is asked for themselves: what is known from others alone is a guess to whoever has not said so too.
        if !p["by"].is_null() { if p["by"] == guest.name || agrees(v, &guest.name, &p["text"]) { point["by"] = guest.name.as_str().into() } else { point["basis"] = "guess".into() } }
        point
    };
    let mut now = json!({ "id": v["id"], "parent": null, "at": v["at"], "title": v["title"], "change": "", "text": v["text"], "words": [] });
    if v["sheet"].is_object() { now["sheet"] = json!({ "next": v["sheet"]["next"], "points": points(v).iter().map(shown).collect::<Vec<_>>() }) }
    if let Some(mut found) = research(idea, v).cloned() {
        // What it took is between the person and their plan, and what else it was asked for only the page of theirs has a use for.
        if let Some(found) = found.as_object_mut() { for key in ["searches", "tokens", "cost", "land", "typed"] { found.shift_remove(key); } }
        now["research"] = found;
    }
    let open: Vec<Value> = list(&idea["open"]).iter().map(|o| json!({ "q": o["q"], "how": "later" })).collect();
    let mut seen = json!({ "id": idea["id"], "name": idea["name"], "current": idea["current"], "state": "shaping", "open": open, "heard": list(&idea["heard"]).iter().filter(|h| is_theirs(h, guest)).collect::<Vec<_>>(), "versions": [now] });
    if !idea["lang"].is_null() { seen["lang"] = idea["lang"].clone() }
    Ok(seen)
}

/// What a guest says, or takes back, waits for the person whose idea it is. They can say something about a line by its words: a guess, what
/// nobody knows yet, or a part nothing is said about; or about all of it.
fn hear(idea: &mut Value, guest: &Guest, body: &Value) -> Result<(), String> {
    let mut all = list(&idea["heard"]).to_vec();
    if let Some(at) = body["drop"].as_str().filter(|at| !at.is_empty()) {
        all.retain(|h| !is_theirs(h, guest) || h["at"] != at);
    } else {
        let v = version(idea, idea["current"].as_i64().unwrap_or(0))?;
        let (about, said) = (text(&body["about"]), cut(text(&body["said"]), LONG));
        let guess = points(v).iter().any(|p| p["text"] == about && (p["basis"] == "guess" || !p["by"].is_null()));
        let asked = list(&v["sheet"]["next"]).iter().any(|next| next == about) || list(&idea["open"]).iter().any(|o| o["q"] == about)
            || PARTS.iter().any(|(part, name)| *name == about && !points(v).iter().any(|p| p["part"] == *part));
        if !about.is_empty() && !guess && !asked { return Err("That line changed meanwhile".into()) }
        if said.is_empty() && !guess { return Err("Write it first".into()) }
        if about.is_empty() && all.iter().filter(|h| is_theirs(h, guest) && h["about"] == "").count() >= THOUGHTS { return Err("Take one of yours back first".into()) }
        all.retain(|h| about.is_empty() || !is_theirs(h, guest) || h["about"] != about);
        let mut word = json!({ "by": guest.name });
        if let Some(face) = &guest.face { word["face"] = face.as_str().into() }
        (word["about"], word["said"], word["at"]) = (about.into(), said.into(), now().into());
        all.push(word);
        if all.iter().map(|h| h.to_string().len()).sum::<usize>() > WAITS { return Err("There is no more room here".into()) }
    }
    idea["heard"] = all.into();
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_name_is_as_people_have_them() {
        for name in ["Lena", " Lena  H ", "O’Brien-Smith Jr.", "محمد أحمد", "प्रिया", "สมศักดิ์", "Adébáyọ̀", "李雷", "Zoë_2", "Mª Carmen", "José Mª"] { assert_eq!(named(name), Some(flat(name)), "{name}") }
        for name in ["Ali\u{200c}reza", "\u{200d}Alireza", "Alireza\u{fe0f} ", "Alireza\u{180b}", "Alireza\u{e0100}"] { assert_eq!(named(name).as_deref(), Some("Alireza"), "{name:?}") }
        for name in ["", " ", "<b>", "\u{200d}", "\u{202e}anel", " . ", "\u{3164}", "👍 yes", "a\nb,c", "Sara\u{34f}", "Sara\u{1d173}", &"x".repeat(41)] { assert_eq!(named(name), None, "{name:?}") }
    }
}

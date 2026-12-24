//! As much of the web's language as the page needs: a door with so many places, one request to a connection, and its answer.
use crate::helpers::{held, parse};
use serde_json::{Value, json};
use std::borrow::Cow;
use std::collections::HashMap;
use std::io::{self, Read, Write};
use std::net::{Shutdown, TcpListener, TcpStream};
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

const LONGEST_HEAD: usize = 64 << 10;
/// For a whole request to come, and for each piece of its answer to go: whoever sends a byte now and then, or reads none, holds a place for
/// nothing.
const PATIENCE: Duration = Duration::from_secs(10);
const GOODBYE: Duration = Duration::from_secs(1);

/// Where others come in. A page sends what it asks for at once, with its key: whoever showed none only holds a place.
pub struct Door {
    most: usize,
    own: usize,
    /// The how-manieth each of them is, their connection, and the key they showed.
    inside: Mutex<Vec<(usize, Arc<TcpStream>, String)>>,
}

impl Door {
    /// With room for `most` at once. So many places of `own` are a key's: what it takes beyond them is held like a stranger's.
    pub const fn new(most: usize, own: usize) -> Door {
        Door { most, own, inside: Mutex::new(vec![]) }
    }

    /// Lets in whoever comes. Where there is no room, the one who has held a place longest gives way. `answer` says whose key it was shown.
    pub fn open(&'static self, listener: &TcpListener, answer: impl Fn(&TcpStream, &dyn Fn(&str)) -> io::Result<()> + Copy + Send + 'static) -> ! {
        let mut from = 0;
        loop {
            from += 1;
            let Ok((stream, _)) = listener.accept() else { thread::sleep(Duration::from_millis(200)); continue }; // this computer has no more to give for now
            let stream = Arc::new(stream);
            let mut inside = held(&self.inside);
            if inside.len() >= self.most {
                let at = inside.iter().position(|(.., key)| key.is_empty()).unwrap_or(0);
                let _ = inside.remove(at).1.shutdown(Shutdown::Both);
            }
            inside.push((from, stream.clone(), String::new()));
            drop(inside);
            let left = move || held(&self.inside).retain(|(other, ..)| *other != from);
            let known = move |key: &str| {
                let mut inside = held(&self.inside);
                if inside.iter().filter(|(.., of)| of == key).count() < self.own { inside.iter_mut().filter(|(other, ..)| *other == from).for_each(|place| place.2 = key.into()) }
            };
            if thread::Builder::new().spawn(move || { let _ = catch_unwind(AssertUnwindSafe(|| answer(&stream, &known))); left() }).is_err() { left() }
        }
    }
}

pub struct Request {
    pub method: String,
    pub path: String,
    pub query: String,
    headers: HashMap<String, String>,
    start: Vec<u8>,
    until: Instant,
}

/// The next piece of a request, or nothing once its time is up.
fn some(mut stream: &TcpStream, until: Instant, chunk: &mut [u8]) -> io::Result<usize> {
    let left = until.saturating_duration_since(Instant::now());
    if left.is_zero() { return Ok(0) }
    stream.set_read_timeout(Some(left))?;
    stream.read(chunk)
}

impl Request {
    pub fn read(stream: &TcpStream) -> io::Result<Option<Request>> {
        stream.set_write_timeout(Some(PATIENCE))?;
        let (until, mut start, mut chunk) = (Instant::now() + PATIENCE, vec![], [0; 4096]);
        let end = loop {
            let n = some(stream, until, &mut chunk)?;
            if n == 0 || start.len() > LONGEST_HEAD { return Ok(None) }
            start.extend_from_slice(&chunk[..n]);
            if let Some(at) = start.windows(4).position(|w| w == b"\r\n\r\n") { break at }
        };
        let head = String::from_utf8_lossy(&start[..end]).into_owned();
        let mut lines = head.split("\r\n");
        let mut first = lines.next().unwrap_or("").split(' ');
        let (method, url) = (first.next().unwrap_or("").into(), first.next().unwrap_or(""));
        let (path, query) = url.split_once('?').unwrap_or((url, ""));
        let headers = lines.filter_map(|line| line.split_once(':')).map(|(name, value)| (name.trim().to_ascii_lowercase(), value.trim().into())).collect();
        Ok(Some(Request { method, path: path.into(), query: query.into(), headers, start: start.split_off(end + 4), until }))
    }

    pub fn header(&self, name: &str) -> &str {
        self.headers.get(name).map_or("", String::as_str)
    }

    /// What its address says after the question mark. Nothing here is asked for by a name that would have to be unpacked first.
    pub fn asks(&self, name: &str) -> &str {
        self.query.split('&').find_map(|pair| pair.strip_prefix(name)?.strip_prefix('=')).unwrap_or("")
    }

    /// What is sent along, or null where that cannot be read.
    pub fn json(&self, stream: &TcpStream, most: usize) -> Result<Value, String> {
        let long = self.header("content-length").parse().unwrap_or(0);
        if long > most { return Err("That is too long".into()) }
        let (mut body, mut chunk) = (self.start.clone(), [0; 4096]);
        while body.len() < long {
            match some(stream, self.until, &mut chunk) { Ok(n @ 1..) => body.extend_from_slice(&chunk[..n]), _ => break }
        }
        body.truncate(long); // what comes after it is no part of it
        Ok(parse(&String::from_utf8_lossy(&body)).unwrap_or_default())
    }
}

pub struct Answer {
    code: u16,
    pub headers: String,
    pub body: Cow<'static, [u8]>,
}

impl Answer {
    pub fn new(code: u16, kind: &str, body: impl Into<Cow<'static, [u8]>>) -> Answer {
        Answer { code, headers: String::new(), body: body.into() }.with("Content-Type", kind)
    }

    /// One without a word, or with a header alone.
    pub fn bare(code: u16) -> Answer {
        Answer { code, headers: String::new(), body: Cow::default() }.with("Cache-Control", "no-store")
    }

    pub fn json(code: u16, body: &Value) -> Answer {
        Answer::new(code, "application/json", body.to_string().into_bytes()).with("Cache-Control", "no-store")
    }

    /// What came of it, or what went wrong, as the page reads it.
    pub fn said(came: Result<Value, String>, wrong: u16) -> Answer {
        match came {
            Ok(data) => Answer::json(200, &json!({ "data": data })),
            Err(why) => Answer::json(wrong, &json!({ "error": why })),
        }
    }

    pub fn with(mut self, name: &str, value: &str) -> Answer {
        self.headers += &format!("{name}: {value}\r\n");
        self
    }

    /// `more` are the headers whoever gives it says with each.
    pub fn send(&self, mut stream: &TcpStream, more: &str) -> io::Result<()> {
        let long = if self.code == 204 { String::new() } else { format!("Content-Length: {}\r\n", self.body.len()) };
        stream.write_all(&[head(self.code, &[more, &self.headers, &long].concat()).as_bytes(), &self.body].concat())?;
        // What else was sent is read and forgotten: a connection that is closed on it takes the answer back.
        stream.shutdown(Shutdown::Write)?;
        let until = Instant::now() + GOODBYE;
        while some(stream, until, &mut [0; 4096])? > 0 {}
        Ok(())
    }
}

/// How any answer begins, whoever it goes to.
pub fn head(code: u16, headers: &str) -> String {
    let reason = match code { 200 => "OK", 204 => "No Content", 301 => "Moved Permanently", 302 => "Found", 400 => "Bad Request", 401 => "Unauthorized", 403 => "Forbidden", _ => "Not Found" };
    format!("HTTP/1.1 {code} {reason}\r\nX-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\nReferrer-Policy: no-referrer\r\n{headers}Connection: close\r\n\r\n")
}

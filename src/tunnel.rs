//! The way in from the internet, as nomiss opens it: a program that carries what comes to its address to a port here.
use crate::helpers::{cut, now_ms, tell};
use crate::run::{find, start};
use std::io::{self, BufRead, BufReader};
use std::net::UdpSocket;
use std::path::Path;
use std::process::{ChildStdin, Command, Stdio};
use std::sync::mpsc::channel;
use std::thread;
use std::time::{Duration, Instant};

/// It shuts once this is dropped, and when noguess ends in any way, so that none stays open where nobody sees it.
pub struct Way {
    pub url: String,
    pub id: u32,
    /// When it closes by itself, if it said so.
    pub until: Option<u64>,
    _leash: Option<ChildStdin>,
}

const PATIENCE: Duration = Duration::from_secs(20);
/// A new name is there after half a minute, or after two and a half.
const NAMED_BY: Duration = Duration::from_secs(180);
/// Where nobody can be asked whether it is.
const UNHEARD: Duration = Duration::from_secs(60);

/// Opens one to `port`. Which computers ssh knows by then stays in `ours`. `gone` is told when it ends by itself.
pub fn dig(port: u16, ours: &Path, gone: fn(u32)) -> Result<Way, String> {
    let words = |line: &str| line.split(' ').map(String::from).collect::<Vec<_>>();
    // The best first. Neither needs an account, and neither is given anything of the person's: no settings, no keys, no name. ssh is on
    // nearly every computer, but its way in closes after an hour.
    let cloudflared = words(&format!("tunnel --no-autoupdate --config /dev/null --url http://127.0.0.1:{port}"));
    let mut ssh = words("-T -F /dev/null -o BatchMode=yes -o IdentitiesOnly=yes -o IdentityFile=/dev/null -o StrictHostKeyChecking=accept-new -o ExitOnForwardFailure=yes -o ConnectTimeout=15 -o ServerAliveInterval=30 -o");
    // One argument, with the quotes ssh asks for around a path with a space in it.
    ssh.push(format!("UserKnownHostsFile=\"{}\"", ours.join("known_hosts").display()));
    ssh.extend(words(&format!("-p 443 -l noguess -R 0:127.0.0.1:{port} a.pinggy.io")));
    for (program, args) in [("cloudflared", cloudflared), ("ssh", ssh)] {
        let Some(file) = find(program) else { continue };
        match open(Command::new(file).args(args), gone) {
            Ok(way) => return Ok(way),
            Err(why) => tell(&format!("no link: {program} said {why}")), // for the terminal: the page says what to do about it
        }
    }
    Err("Check your connection, or install cloudflared".into())
}

fn open(program: &mut Command, gone: fn(u32)) -> Result<Way, String> {
    let failed = |error: io::Error| error.to_string();
    let (reader, writer) = io::pipe().map_err(failed)?;
    // What it reads from stays open, or ssh takes the end of it for a goodbye.
    let started = start(program.stdin(Stdio::piped()).stdout(writer.try_clone().map_err(failed)?).stderr(writer));
    program.stdout(Stdio::null()).stderr(Stdio::null()); // it holds our end of the pipe, which would never close
    let (mut it, mut leash) = started.map_err(failed)?;
    let (id, held, (send, lines)) = (it.id(), leash.stdin.take(), channel());
    thread::spawn(move || {
        // To the end, so that the program never waits for room to write. It sends what `listen` in run.rs does: one more kind is 4 KB.
        for line in BufReader::new(reader).split(b'\n').map_while(Result::ok) { let _ = send.send((true, String::from_utf8_lossy(&line).trim().to_string())); }
        drop(send);
        let _ = it.wait();
        gone(id);
        let _ = leash.wait();
    });
    let (since, mut url, mut until, mut last) = (Instant::now(), None, None, "it said nothing".to_string());
    while let Ok((_, line)) = lines.recv_timeout(PATIENCE.saturating_sub(since.elapsed())) {
        until = until.or_else(|| re!(r"expire in (\d{1,4}) minutes").captures(&line)?[1].parse::<u64>().ok().map(|minutes| now_ms() + minutes * 60_000));
        url = url.or_else(|| address(&line));
        // cloudflared has its address before anything answers there.
        if let Some(url) = url.take_if(|url| !url.ends_with("trycloudflare.com") || line.contains("Registered tunnel connection")) {
            if url.ends_with("trycloudflare.com") && !named(&url, ("kevin.ns.cloudflare.com", 53)) { return Err("that its new address did not come to be known".into()) }
            return Ok(Way { url, id, until, _leash: held });
        }
        if !line.is_empty() { last = line }
    }
    Err(cut(&last, 200).into())
}

fn address(line: &str) -> Option<String> {
    re!(r"https://[a-z0-9-]+(\.trycloudflare\.com|\.free\.pinggy\.net)").find(line).map(|found| found.as_str().to_string()).filter(|url| !url.contains("//api."))
}

/// Waits until the new name is known, and says whether it is. Whoever asks for it before that is told for a minute that there is no such
/// place, so its own server is asked, which nobody else hears of.
fn named(url: &str, server: (&str, u16)) -> bool {
    // One question for its address, as RFC 1035 has it.
    let mut question = vec![7, 7, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0];
    for part in url.trim_start_matches("https://").split('.') {
        question.push(part.len() as u8);
        question.extend(part.bytes());
    }
    question.extend([0, 0, 1, 0, 1]);
    let is_there = || -> io::Result<bool> {
        let socket = UdpSocket::bind(("0.0.0.0", 0))?;
        socket.set_read_timeout(Some(Duration::from_secs(1)))?;
        socket.connect(server)?;
        socket.send(&question)?;
        let mut answer = [0; 512];
        // The seventh and eighth byte count the answers.
        Ok(socket.recv(&mut answer)? > 12 && answer[6..8] != [0, 0])
    };
    let (since, mut heard) = (Instant::now(), false);
    loop {
        let there = is_there();
        if matches!(there, Ok(true)) { return true }
        heard |= there.is_ok();
        if since.elapsed() > if heard { NAMED_BY } else { UNHEARD } { return !heard }
        thread::sleep(Duration::from_millis(500));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_new_name_is_asked_for_until_it_is_there() {
        let server = UdpSocket::bind("127.0.0.1:0").unwrap();
        let port = server.local_addr().unwrap().port();
        let answers = thread::spawn(move || {
            let mut packet = [0; 512];
            for known in [0, 1] {
                let (read, from) = server.recv_from(&mut packet).unwrap();
                assert_eq!(&packet[12..read], b"\x0aquiet-tree\x07example\0\0\x01\0\x01");
                packet[7] = known;
                server.send_to(&packet[..read], from).unwrap();
            }
        });
        assert!(named("https://quiet-tree.example", ("127.0.0.1", port)));
        answers.join().unwrap();
    }
}

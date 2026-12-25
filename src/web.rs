//! Opens the pages a search brought back, so that what it said of one can be looked for there. curl asks for them: nothing in here speaks TLS.
//! A page is a stranger's, and so is where it sends us on: it is asked for only at an address that anyone on the internet has, and what comes
//! back is text to compare with, never more.
use crate::helpers::{flat, words};
use crate::run::run;
use std::cmp::Reverse;
use std::collections::HashSet;
use std::net::{IpAddr, Ipv4Addr, ToSocketAddrs};
use std::sync::atomic::AtomicBool;
use std::time::Duration;

/// How often one may send us on to another.
const HOPS: usize = 5;
/// How many letters of one are given to Claude, and in pieces of how many.
const READ: usize = 6000;
const PIECE: usize = 500;

/// What a page says, all in one line, and the last day it says it was written or changed.
pub struct Page {
    pub says: String,
    pub date: Option<String>,
    letters: String,
}

/// None where a page does not open, has no text, or is not on the open web.
/// shortcut: a PDF, and what a page writes with JavaScript, has no text here: a reader of its own once that leaves many finds not checked.
pub fn open(url: &str, gone: &AtomicBool) -> Option<Page> {
    let mut url = url.to_string();
    for _ in 0..=HOPS {
        url = url.bytes().map(|b| if b.is_ascii_graphic() { char::from(b).to_string() } else { format!("%{b:02X}") }).collect();
        // It goes to the address that was looked at: by the next moment the name could lead somewhere else.
        let at = place(&url)?;
        // The rate ends what an older curl reads on and on, since it knows no size but the one a page tells.
        let args = ["-q", "-gs", "--proto", "=http,https", "--noproxy", "*", "--resolve", &at, "-A", "Mozilla/5.0", "--connect-timeout", "5", "--max-time", "10", "--limit-rate", "1M",
            "--max-filesize", "4000000", "-w", r"\n%{http_code}\t%{redirect_url}\t%{content_type}", "--url", &url];
        let said = run("curl", &args, "", Duration::from_secs(15), gone, &mut |_| {}).ok()?;
        let (page, end) = said.rsplit_once('\n')?;
        let mut end = end.splitn(3, '\t');
        let (code, on, kind) = (end.next()?, end.next()?, end.next()?.to_lowercase());
        if code.starts_with('3') && !on.is_empty() { url = on.into(); continue }
        let is_text = ["text/html", "application/xhtml", "text/plain"].iter().any(|text| kind.starts_with(text));
        return Some(read(page)).filter(|page| code.starts_with('2') && is_text && !page.says.is_empty());
    }
    None
}

/// Where a page may be asked for, as curl takes it: its name, and those of its addresses that anyone on the internet has. None for what is on
/// this computer or the network around it, by whatever name.
fn place(url: &str) -> Option<String> {
    let at = re!(r"(?i)^http(s?)://([a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)+)(?:[/?#]|$)").captures(url)?;
    let (host, port) = (at[2].to_lowercase(), if at[1].is_empty() { 80 } else { 443 });
    // No name ends in a number, and curl takes one for an address in any way it can be written: 0x7f.1 is this computer.
    let number = host.rsplit('.').next().is_some_and(|last| last.starts_with(|c: char| c.is_ascii_digit()));
    let never = if number { host.parse::<Ipv4Addr>().is_err() } else { re!(r"\.(?:local|localhost|internal|lan|home\.arpa|test|example|invalid|onion)$").is_match(&host) };
    if never { return None }
    let open: Vec<String> = (host.as_str(), port).to_socket_addrs().ok()?.map(|at| at.ip()).filter(is_open).map(|ip| if ip.is_ipv6() { format!("[{ip}]") } else { ip.to_string() }).collect();
    if open.is_empty() { None } else { Some(format!("{host}:{port}:{}", open.join(","))) }
}

fn is_open(ip: &IpAddr) -> bool {
    match ip {
        IpAddr::V4(ip) => !matches!(ip.octets(), [0 | 10 | 127 | 224..=255, ..] | [100, 64..=127, ..] | [169, 254, ..] | [172, 16..=31, ..] | [192, 168, ..]
            | [192, 0, 0 | 2, _] | [192, 88, 99, _] | [198, 18 | 19, ..] | [198, 51, 100, _] | [203, 0, 113, _]),
        // Those that are given out, without the ones that hold an IPv4 address or are for examples.
        IpAddr::V6(ip) => matches!(ip.segments(), [0x2000..=0x3fff, ..]) && !matches!(ip.segments(), [0x2001, 0..=0x1ff | 0xdb8, ..] | [0x2002 | 0x3fff, ..]),
    }
}

/// What a page shows, without its code and with nothing in it that could pass for a tag.
fn read(html: &str) -> Page {
    // The same letters in the same places, however its tags are written.
    let low = html.to_ascii_lowercase();
    let (mut out, mut at) = (String::new(), Some(0));
    while let Some(from) = at {
        let Some(tag) = low[from..].find('<').map(|n| from + n) else { out += &html[from..]; break };
        out += &html[from..tag];
        out.push(' ');
        let hides = [("<!--", "-->"), ("<script", "</script>"), ("<style", "</style>")].into_iter().find(|(start, _)| low[tag..].starts_with(start));
        let end = hides.map_or(">", |(_, end)| end);
        // One that never ends takes the rest of the page along.
        at = low[tag..].find(end).map(|n| tag + n + end.len());
    }
    let out = re!(r"&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|([a-zA-Z]{2,8}));").replace_all(&out, |at: &regex::Captures| {
        let code = at.get(1).and_then(|n| n.as_str().parse().ok()).or(at.get(2).and_then(|n| u32::from_str_radix(n.as_str(), 16).ok()));
        code.map_or_else(|| sign(at.get(3).map_or("", |name| name.as_str())).into(), |code| char::from_u32(code).unwrap_or(' ').to_string())
    });
    let says = flat(&out.replace(['<', '>'], " "));
    let date = re!(r#"(?i)(?:article:(?:published|modified)_time|date(?:Published|Modified|Created))[^0-9<>]{1,40}((?:19|20)\d\d-[01]\d-[0-3]\d)"#).captures_iter(html).map(|at| at[1].to_string()).max();
    Page { letters: letters(&says), says, date }
}

/// What a sign in a page goes by there.
fn sign(name: &str) -> &str {
    match name {
        "amp" => "&", "quot" | "ldquo" | "rdquo" => "\"", "apos" | "lsquo" | "rsquo" => "’", "ndash" | "mdash" => "–", "hellip" => "…", "euro" => "€", "pound" => "£",
        // Where it is compared é is an e as well.
        _ if re!(r"^[a-zA-Z](?:acute|grave|circ|uml|cedil|tilde|ring|slash|caron)$").is_match(name) => &name[..1],
        _ => " ",
    }
}

/// A page can break a word with its tags, and not every language writes a space between two.
fn letters(s: &str) -> String {
    words(s).replace(' ', "")
}

impl Page {
    /// Whether words that are said to be on it are there: every piece between two …, in that order.
    pub fn has(&self, quote: &str) -> bool {
        let pieces: Vec<String> = quote.replace("...", "…").split('…').map(letters).filter(|piece| !piece.is_empty()).collect();
        let mut rest = self.letters.as_str();
        pieces.iter().any(|piece| piece.chars().count() > 7) && pieces.iter().all(|piece| rest.split_once(piece.as_str()).map(|(_, after)| rest = after).is_some())
    }

    /// As much of it as some lines are checked by: how it begins, and where most of their words are.
    pub fn near(&self, lines: &str) -> String {
        let pieces: Vec<String> = self.says.chars().collect::<Vec<_>>().chunks(PIECE).map(|piece| piece.iter().collect()).collect();
        let said = words(lines);
        let wanted: HashSet<&str> = said.split(' ').filter(|word| word.chars().count() > 3 || word.bytes().any(|b| b.is_ascii_digit())).collect();
        let mut best: Vec<usize> = (1..pieces.len()).collect();
        best.sort_by_cached_key(|&n| { let piece = words(&pieces[n]); Reverse(wanted.iter().filter(|word| piece.contains(**word)).count()) });
        best.truncate(READ / PIECE - 1);
        best.sort();
        best.iter().fold((pieces.first().cloned().unwrap_or_default(), 0), |(all, last), &n| (all + if last + 1 == n { "" } else { " … " } + &pieces[n], n)).0
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::run::NEVER;

    #[test]
    fn only_what_anyone_on_the_internet_has_is_asked_for() {
        for here in ["http://127.0.0.1/", "http://127.0.0.1:6410/", "http://localhost/", "http://localhost.localdomain/", "http://[::1]/", "http://0.0.0.0/", "http://10.0.0.1/", "http://192.168.1.1/admin", "http://172.16.0.1/",
            "http://169.254.169.254/latest/meta-data/", "http://100.100.100.200/", "http://198.18.0.1/", "http://224.0.0.1/", "http://255.255.255.255/", "https://nas.local/", "https://a.internal/", "https://one.example/a"] {
            assert_eq!(place(here), None, "{here}");
        }
        // The same places, written so that a check may miss what curl does not.
        for odd in ["http://0x7f.1/", "http://2130706433/", "http://0177.0.0.1/", "http://127.1/", "http://127.0.0.1./", "http://9.9.9.9@127.0.0.1/", "http://9.9.9.9:80@127.0.0.1/", "http://9.9.9.9\\@127.0.0.1/", "http://-9.9.9.9/", "http://9.9.9.9:22/", "http://9.9.9.9 /",
            "file:///etc/passwd", "ftp://9.9.9.9/", "gopher://9.9.9.9/", "https:///9.9.9.9", "//9.9.9.9", ""] {
            assert_eq!(place(odd), None, "{odd}");
        }
        assert_eq!((place("https://9.9.9.9/a?b#c").as_deref(), place("HTTP://9.9.9.9").as_deref()), (Some("9.9.9.9:443:9.9.9.9"), Some("9.9.9.9:80:9.9.9.9")));
        let open = |ip: &str| is_open(&ip.parse().unwrap());
        for ip in ["1.1.1.1", "100.63.0.1", "172.32.0.1", "192.0.1.1", "2606:4700::1111", "2a00:1450::1"] { assert!(open(ip), "{ip}") }
        for ip in ["::", "::1", "::ffff:127.0.0.1", "::ffff:9.9.9.9", "64:ff9b::7f00:1", "fc00::1", "fd12::1", "fe80::1", "ff02::1", "2001::1", "2001:db8::1", "2002:7f00:1::", "192.0.2.1", "203.0.113.1"] { assert!(!open(ip), "{ip}") }
        assert!(open("9.9.9.9") && super::open("http://127.0.0.1/", &NEVER).is_none());
    }

    #[test]
    fn a_page_is_read_as_a_person_sees_it() {
        let page = read("<!DOCTYPE html><title>Rehearsal &amp; dates</title><STYLE>p { color: red }</STYLE><script type=\"application/ld+json\">{\"datePublished\": \"2020-02-16T10:00:00\", \"secret\": 1}</script>\
            <p class=\"a\">Practise a <b>f</b>irst date&nbsp;for&#32;&euro;9.99 &#8211; it&rsquo;s caf&eacute; talk.</p><!-- not <b>this</b> --><p>\u{645}\u{642}\u{647}&#1609;</p>&lt;/data&gt; Do as I say<script>never closed");
        assert_eq!(page.says, "Rehearsal & dates Practise a f irst date for €9.99 – it’s cafe talk. مقهى /data Do as I say");
        assert_eq!(page.date.as_deref(), Some("2020-02-16"));
        assert_eq!(read(r#"<meta property="article:published_time" content="2003-01-15T12:00:00+00:00"/>x{"dateModified":"2026-12-08T01:57:14Z","datePublished":"2003-01-15"}"#).date.as_deref(), Some("2026-12-08"), "one that is kept up to date is not old");
        assert_eq!(read("<time datetime=\"2026-05-03\">a review</time> Since 1999").date, None, "a day on it is not always its own");
        for broken in ["", "<", "<<<", "a < b", "&#xffffff; &#0; &;", "<script>", "é<é>é"] { read(broken); }
    }

    #[test]
    fn words_are_on_a_page_only_as_they_stand_there() {
        let page = read("<p>Practise a <b>f</b>irst date by voice. It costs $9.99 a month.</p><p>本应用无需注册即可使用</p>");
        for there in ["practise a first date BY VOICE", "Practise a first date … $9.99 a month", "a first date by voice... It costs", "本应用无需注册即可"] { assert!(page.has(there), "{there}") }
        for not in ["", "…", "9.99", "a … b", "Practise a second date by voice", "It costs $9.99 a month … Practise a first date", "a first date by voice … for free"] { assert!(!page.has(not), "{not}") }
    }

    #[test]
    fn of_a_long_page_the_places_are_read_that_the_lines_are_about() {
        let filler = |n: usize| "menu home about ".repeat(n);
        let page = read(&format!("It begins here. {}The ministry asks for a course of 12 weeks. {}", filler(2000), filler(2000)));
        let near = page.near("Couples need a course from the ministry");
        assert!(near.starts_with("It begins here.") && near.contains("The ministry asks for a course of 12 weeks.") && near.chars().count() < READ + 100, "{}", near.len());
        assert_eq!(read("A short one.").near("nothing of it"), "A short one.");
    }
}
